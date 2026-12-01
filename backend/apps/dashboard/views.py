import uuid
from decimal import Decimal
from datetime import timedelta
from django.utils import timezone
from django.db import transaction
from django.db.models import Sum, Count, Q, F
from django.shortcuts import get_object_or_404
from rest_framework import status, views, viewsets
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from .permissions import (
    IsAdminOrStaffUser,
    CanManageProducts,
    CanManageCategories,
    CanManageInventory,
    CanManageOrders,
    CanManageCustomers,
    CanManagePayments,
    CanViewReports,
    CanManagePromotions,
    CanManageSettingsAndStaff,
    STAFF_ROLES,
)
from .serializers import (
    AdminOrderUpdateStatusSerializer,
    AdminOrderShipmentActionSerializer,
    AdminOrderRefundActionSerializer,
    AdminOrderInternalNoteSerializer,
    AdminOrderListSerializer,
    AdminOrderDetailSerializer,
    AdminStockRecordSerializer,
    AdminStockMovementLogSerializer,
    AdminStockActionSerializer,
    AdminProductSerializer,
    AdminCategorySerializer,
    AdminCustomerSerializer,
    AdminCustomerDetailSerializer,
    AdminPaymentSerializer,
    AdminDeliveryZoneSerializer,
    AdminShipmentSerializer,
    AdminStoreSettingsSerializer,
    AdminStaffSerializer,
)
from .analytics import build_analytics_payload, build_export_dataset
from .exports import build_csv_response, build_xlsx_response
from apps.core.models import StoreSettings
from apps.promotions.models import Coupon
from apps.promotions.serializers import CouponSerializer
from apps.orders.models import Order, OrderItem, OrderStatusHistory
from apps.orders.serializers import OrderListSerializer
from apps.inventory.models import StockRecord, StockMovementLog
from apps.catalog.models import Product, ProductVariant, Category, Department
from apps.accounts.models import User
from apps.payments.models import PaymentTransaction, Refund
from apps.shipping.models import DeliveryZone, Shipment, City


# ============================================================================
# 1. EXECUTIVE KPI & ANALYTICS OVERVIEW
# ============================================================================

class AdminDashboardStatsView(views.APIView):
    """
    Consolidated Executive KPI Dashboard for FARÉL Management.
    Provides sales metrics, order pipelines, charts and low-stock alerts.
    """
    permission_classes = [IsAdminOrStaffUser]

    def get(self, request):
        now = timezone.now()

        # 1. Financial Metrics in FCFA
        paid_orders = Order.objects.filter(payment_status='PAID')
        total_revenue = paid_orders.aggregate(total=Sum('total_amount'))['total'] or Decimal('0')

        # 2. Pipeline Counts
        total_orders_count = Order.objects.count()
        pending_orders_count = Order.objects.filter(
            fulfillment_status__in=['PENDING', 'PROCESSING', 'AWAITING_PAYMENT']
        ).count()
        in_transit_count = Order.objects.filter(
            fulfillment_status__in=['DISPATCHED_TO_AGENCY', 'OUT_FOR_DELIVERY']
        ).count()
        completed_orders_count = Order.objects.filter(fulfillment_status='DELIVERED').count()
        cancelled_orders_count = Order.objects.filter(fulfillment_status='CANCELLED').count()

        # 3. Product & Customer Metrics
        total_products_count = Product.objects.count()
        low_stock_records = StockRecord.objects.filter(
            quantity_available__lte=2
        ).select_related('variant', 'variant__product')
        low_stock_count = low_stock_records.count()
        total_customers_count = User.objects.filter(role='CUSTOMER').count()

        # 4. Department Sales
        watch_orders_count = Order.objects.filter(items__product_name__icontains='Montre').distinct().count()
        jewellery_orders_count = Order.objects.filter(
            Q(items__product_name__icontains='Bague') |
            Q(items__product_name__icontains='Collier') |
            Q(items__product_name__icontains='Bracelet') |
            Q(items__product_name__icontains='Boucles')
        ).distinct().count()

        # 5. Sales Charts (Last 6 Months Trend)
        months_data = []
        month_names = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc']
        for i in range(5, -1, -1):
            target_date = now - timedelta(days=i * 30)
            m_num = target_date.month
            m_year = target_date.year
            month_orders = Order.objects.filter(
                payment_status='PAID',
                created_at__year=m_year,
                created_at__month=m_num
            )
            m_rev = month_orders.aggregate(total=Sum('total_amount'))['total'] or Decimal('0')
            months_data.append({
                'month': month_names[m_num - 1],
                'label': f"{month_names[m_num - 1]} {m_year}",
                'revenue': float(m_rev),
                'orders': month_orders.count(),
            })

        # 6. Revenue Trends (Last 7 Days)
        revenue_trends = []
        for d in range(6, -1, -1):
            day_date = (now - timedelta(days=d)).date()
            day_orders = Order.objects.filter(
                payment_status='PAID',
                created_at__date=day_date
            )
            day_rev = day_orders.aggregate(total=Sum('total_amount'))['total'] or Decimal('0')
            revenue_trends.append({
                'date': day_date.strftime('%Y-%m-%d'),
                'label': day_date.strftime('%d/%m'),
                'revenue': float(day_rev),
                'orders': day_orders.count(),
            })

        # 7. Best-Selling Products
        best_sellers = OrderItem.objects.values(
            'product_name'
        ).annotate(
            total_sold=Sum('quantity'),
            total_revenue=Sum('total_price')
        ).order_by('-total_sold')[:5]

        # 8. Recent Orders (Last 5)
        recent_orders = Order.objects.all().select_related('shipping_address').order_by('-created_at')[:5]

        return Response({
            'kpis': {
                'total_revenue_fcfa': total_revenue,
                'total_orders': total_orders_count,
                'pending_orders': pending_orders_count,
                'in_transit_orders': in_transit_count,
                'completed_orders': completed_orders_count,
                'cancelled_orders': cancelled_orders_count,
                'total_products': total_products_count,
                'low_stock_products': low_stock_count,
                'total_customers': total_customers_count,
            },
            'sales_charts': months_data,
            'revenue_trends': revenue_trends,
            'order_status_distribution': {
                'pending': pending_orders_count,
                'in_transit': in_transit_count,
                'completed': completed_orders_count,
                'cancelled': cancelled_orders_count,
            },
            'best_selling_products': [
                {
                    'product_name': item['product_name'],
                    'total_sold': item['total_sold'],
                    'total_revenue': float(item['total_revenue'] or 0),
                }
                for item in best_sellers
            ],
            'department_split': {
                'watches_orders': watch_orders_count,
                'jewellery_orders': jewellery_orders_count,
            },
            'low_stock_items': AdminStockRecordSerializer(low_stock_records[:6], many=True).data,
            'recent_orders': OrderListSerializer(recent_orders, many=True).data,
        }, status=status.HTTP_200_OK)


# ============================================================================
# 2. PRODUCT MANAGEMENT VIEWSET
# ============================================================================

class AdminProductViewSet(viewsets.ModelViewSet):
    """
    Catalog administration: list, create, edit, activate, archive and delete products.
    """
    permission_classes = [CanManageProducts]
    serializer_class = AdminProductSerializer

    def get_queryset(self):
        qs = Product.objects.all().prefetch_related(
            'variants',
            'variants__stock_record'
        ).select_related('category', 'category__department')

        category = self.request.query_params.get('category')
        if category:
            qs = qs.filter(category_id=category)

        department = self.request.query_params.get('department_type')
        if department:
            qs = qs.filter(department_type=department)

        brand = self.request.query_params.get('brand')
        if brand:
            qs = qs.filter(brand__icontains=brand)

        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            qs = qs.filter(is_active=is_active.lower() == 'true')

        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(name__icontains=search) |
                Q(brand__icontains=search) |
                Q(slug__icontains=search) |
                Q(variants__sku__icontains=search)
            ).distinct()

        return qs.order_by('-created_at')

    @action(detail=True, methods=['post'], url_path='toggle-archive')
    def toggle_archive(self, request, pk=None):
        product = self.get_object()
        product.is_active = not product.is_active
        product.save(update_fields=['is_active', 'updated_at'])
        state = "activé" if product.is_active else "archivé"
        return Response({
            'message': f"Le produit {product.name} a été {state}.",
            'product': AdminProductSerializer(product).data
        })

    @action(detail=True, methods=['post'], url_path='add-variant')
    def add_variant(self, request, pk=None):
        product = self.get_object()
        sku = request.data.get('sku')
        title = request.data.get('title')
        price_override = request.data.get('price_override')
        initial_stock = int(request.data.get('initial_stock', 5))

        if not sku or not title:
            return Response({'error': "SKU et Titre de variante requis."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            variant = ProductVariant.objects.create(
                product=product,
                sku=sku,
                title=title,
                price_override=Decimal(str(price_override)) if price_override else None,
            )
            StockRecord.objects.create(
                variant=variant,
                quantity_available=initial_stock,
                quantity_reserved=0,
                low_stock_threshold=2,
            )

        return Response(AdminProductSerializer(product).data, status=status.HTTP_201_CREATED)


# ============================================================================
# 3. CATEGORY MANAGEMENT VIEWSET
# ============================================================================

class AdminCategoryViewSet(viewsets.ModelViewSet):
    """
    Catalog category management: create, edit, create subcategories and safe delete.
    """
    permission_classes = [CanManageCategories]
    serializer_class = AdminCategorySerializer

    def get_queryset(self):
        qs = Category.objects.all().select_related('department', 'parent').prefetch_related('products', 'subcategories')
        department = self.request.query_params.get('department')
        if department:
            qs = qs.filter(department_id=department)
        parent = self.request.query_params.get('parent')
        if parent:
            qs = qs.filter(parent_id=parent)
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(name__icontains=search)
        return qs.order_by('department__name', 'name')

    def destroy(self, request, *args, **kwargs):
        category = self.get_object()
        if category.products.exists():
            return Response(
                {
                    'error': (
                        f"Suppression refusée : la catégorie '{category.name}' contient {category.products.count()} "
                        f"produit(s) actif(s). Veuillez d'abord réaffecter ces articles avant de supprimer la catégorie."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        return super().destroy(request, *args, **kwargs)


# ============================================================================
# 4. INVENTORY MANAGEMENT VIEWSET & MOVEMENTS AUDIT
# ============================================================================

class AdminInventoryViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Real-time inventory ledger, movement logs, and concurrency-safe adjustments.
    Supports stock purchases, manual restocks, damaged write-offs and returns.
    """
    permission_classes = [CanManageInventory]
    serializer_class = AdminStockRecordSerializer

    def get_queryset(self):
        qs = StockRecord.objects.all().select_related('variant', 'variant__product')
        low_stock_only = self.request.query_params.get('low_stock')
        if low_stock_only == 'true':
            qs = qs.filter(quantity_available__lte=2)
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(variant__sku__icontains=search) |
                Q(variant__product__name__icontains=search) |
                Q(variant__product__brand__icontains=search)
            )
        return qs.order_by('quantity_available')

    @action(detail=True, methods=['post'], url_path='adjust')
    def adjust_stock(self, request, pk=None):
        stock_record = self.get_object()

        # 1. Check for typed action payload (PURCHASE, RESTOCK, RETURN, DAMAGE, ADJUSTMENT)
        if 'action_type' in request.data:
            serializer = AdminStockActionSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            action_type = serializer.validated_data['action_type']
            qty = serializer.validated_data['quantity']
            reason = serializer.validated_data['reason']

            if action_type in ['PURCHASE', 'RESTOCK', 'RETURN']:
                change = qty
            elif action_type == 'DAMAGE':
                change = -qty
            else:  # ADJUSTMENT
                change = qty if request.data.get('is_addition', True) else -qty
        else:
            # Fallback legacy format
            change = int(request.data.get('quantity_change', 0))
            reason = request.data.get('reason', 'Ajustement manuel inventaire')
            action_type = 'RESTOCK' if change > 0 else 'DAMAGE'

        try:
            updated_record = stock_record.apply_adjustment(
                quantity_change=change,
                movement_type=action_type,
                reason=reason,
                actor=request.user
            )
        except ValueError as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

        return Response({
            'message': f"Mouvement '{action_type}' ({change:+d}) enregistré avec succès pour {stock_record.variant.sku}.",
            'stock_record': AdminStockRecordSerializer(updated_record).data,
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'], url_path='movements')
    def movements(self, request, pk=None):
        stock_record = self.get_object()
        logs = StockMovementLog.objects.filter(variant=stock_record.variant).order_by('-created_at')[:50]
        return Response(AdminStockMovementLogSerializer(logs, many=True).data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='all-movements')
    def all_movements(self, request):
        logs = StockMovementLog.objects.all().select_related('variant', 'variant__product', 'actor').order_by('-created_at')
        movement_type = request.query_params.get('type')
        if movement_type:
            logs = logs.filter(movement_type=movement_type)
        search = request.query_params.get('search')
        if search:
            logs = logs.filter(
                Q(variant__sku__icontains=search) |
                Q(variant__product__name__icontains=search) |
                Q(reason__icontains=search)
            )
        return Response(AdminStockMovementLogSerializer(logs[:100], many=True).data, status=status.HTTP_200_OK)


# ============================================================================
# 5. ORDER MANAGEMENT VIEWSET (DETAILS, SHIPMENTS, REFUNDS & NOTES)
# ============================================================================

class AdminOrderViewSet(viewsets.ModelViewSet):
    """
    Comprehensive staff management for customer orders.
    Supports full order details, dispatch tracking, shipment assignments, internal notes, and refunds.
    """
    permission_classes = [CanManageOrders]
    lookup_field = 'order_number'

    def get_queryset(self):
        qs = Order.objects.all().prefetch_related(
            'items',
            'items__variant',
            'payments',
            'status_history',
            'status_history__changed_by',
            'refunds',
            'refunds__processed_by',
        ).select_related('shipping_address', 'shipment')

        status_param = self.request.query_params.get('fulfillment_status')
        if status_param:
            qs = qs.filter(fulfillment_status=status_param)

        payment_param = self.request.query_params.get('payment_status')
        if payment_param:
            qs = qs.filter(payment_status=payment_param)

        city_param = self.request.query_params.get('city')
        if city_param:
            qs = qs.filter(shipping_address__city__icontains=city_param)

        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(order_number__icontains=search) |
                Q(customer_name__icontains=search) |
                Q(customer_phone__icontains=search) |
                Q(tracking_number__icontains=search)
            )

        return qs.order_by('-created_at')

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return AdminOrderDetailSerializer
        return AdminOrderListSerializer

    @action(detail=True, methods=['post'], url_path='update-status')
    def update_status(self, request, order_number=None):
        order = self.get_object()
        serializer = AdminOrderUpdateStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_fulfillment = serializer.validated_data['fulfillment_status']
        comment = serializer.validated_data.get('comment') or f"Statut mis à jour vers {new_fulfillment} par le staff."

        with transaction.atomic():
            old_status = order.fulfillment_status
            order.fulfillment_status = new_fulfillment

            if new_fulfillment == 'CANCELLED' and old_status != 'CANCELLED':
                order.order_status = 'CANCELLED'
                for item in order.items.all():
                    if item.variant and hasattr(item.variant, 'stock_record'):
                        item.variant.stock_record.release(
                            qty=item.quantity,
                            reason=f"Commande {order.order_number} annulée par le gestionnaire",
                            actor=request.user,
                        )
            elif new_fulfillment == 'DELIVERED':
                order.order_status = 'DELIVERED'
                order.delivered_at = timezone.now()
            elif new_fulfillment in ['DISPATCHED_TO_AGENCY', 'OUT_FOR_DELIVERY']:
                order.order_status = 'SHIPPED'
            elif new_fulfillment == 'PROCESSING' and order.order_status not in ['PAID', 'CANCELLED', 'REFUNDED']:
                order.order_status = 'PROCESSING'

            order.save(update_fields=['fulfillment_status', 'order_status', 'delivered_at', 'updated_at'])

            OrderStatusHistory.objects.create(
                order=order,
                status=new_fulfillment,
                comment=comment,
                changed_by=request.user,
            )

        return Response({
            'message': f"Statut de la commande {order.order_number} mis à jour.",
            'order': AdminOrderDetailSerializer(order).data,
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], url_path='cancel')
    def cancel_order(self, request, order_number=None):
        """Explicitly cancels an order and atomically releases any reserved stock."""
        order = self.get_object()
        if order.order_status == 'CANCELLED' or order.fulfillment_status == 'CANCELLED':
            return Response(
                {'error': "Cette commande est déjà annulée."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reason = request.data.get('reason') or "Annulation de commande par le staff."
        with transaction.atomic():
            order.order_status = 'CANCELLED'
            order.fulfillment_status = 'CANCELLED'
            order.save(update_fields=['order_status', 'fulfillment_status', 'updated_at'])

            for item in order.items.all():
                if item.variant and hasattr(item.variant, 'stock_record'):
                    item.variant.stock_record.release(
                        qty=item.quantity,
                        reason=f"Annulation commande {order.order_number} : {reason}",
                        actor=request.user,
                    )

            OrderStatusHistory.objects.create(
                order=order,
                status='CANCELLED',
                comment=reason,
                changed_by=request.user,
            )

        return Response({
            'message': f"Commande {order.order_number} annulée et stock libéré.",
            'order': AdminOrderDetailSerializer(order).data,
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], url_path='record-shipment')
    def record_shipment(self, request, order_number=None):
        """Assigns carrier and tracking information to the order."""
        order = self.get_object()
        serializer = AdminOrderShipmentActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        carrier = serializer.validated_data['carrier']
        tracking = serializer.validated_data.get('tracking_number') or f"FRL-TRK-{order.order_number}-{uuid.uuid4().hex[:6].upper()}"
        notes = serializer.validated_data.get('notes', '')

        with transaction.atomic():
            order.carrier_name = carrier
            order.tracking_number = tracking
            order.shipped_at = timezone.now()

            # Advance fulfillment status if currently unfulfilled/processing
            if order.fulfillment_status in ['UNFULFILLED', 'PROCESSING']:
                order.fulfillment_status = 'OUT_FOR_DELIVERY' if 'coursier' in carrier.lower() else 'DISPATCHED_TO_AGENCY'

            order.save(update_fields=['carrier_name', 'tracking_number', 'shipped_at', 'fulfillment_status', 'updated_at'])

            # Create or update Shipment model
            Shipment.objects.update_or_create(
                order=order,
                defaults={
                    'tracking_number': tracking,
                    'carrier': carrier,
                    'destination_city': order.shipping_address.city if hasattr(order, 'shipping_address') else 'Douala',
                    'destination_quarter': order.shipping_address.neighborhood if hasattr(order, 'shipping_address') else '',
                    'destination_address': order.shipping_address.landmark if hasattr(order, 'shipping_address') else '',
                    'status': 'DISPATCHED',
                    'dispatch_date': timezone.now(),
                    'notes': notes,
                }
            )

            OrderStatusHistory.objects.create(
                order=order,
                status=order.fulfillment_status,
                comment=f"Colis expédié via {carrier} (Numéro de suivi: {tracking}). {notes}".strip(),
                changed_by=request.user,
            )

        return Response({
            'message': f"Expédition enregistrée pour la commande {order.order_number}.",
            'order': AdminOrderDetailSerializer(order).data,
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], url_path='record-refund')
    def record_refund(self, request, order_number=None):
        """Processes and records a financial refund for an order."""
        order = self.get_object()
        serializer = AdminOrderRefundActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        amount = serializer.validated_data['amount']
        reason = serializer.validated_data['reason']
        notes = serializer.validated_data.get('notes', '')

        # Locate latest payment transaction or create fallback
        payment_txn = order.payments.filter(status='SUCCESSFUL').first() or order.payments.first()
        if not payment_txn:
            payment_txn = PaymentTransaction.objects.create(
                order=order,
                transaction_reference=f"TXN-SETTLE-{order.order_number}",
                amount=amount,
                status='SUCCESSFUL',
                provider='CASH_ON_DELIVERY',
            )

        with transaction.atomic():
            refund_ref = f"RFD-{order.order_number}-{uuid.uuid4().hex[:6].upper()}"
            Refund.objects.create(
                order=order,
                payment_transaction=payment_txn,
                refund_reference=refund_ref,
                amount=amount,
                currency=order.currency,
                reason=reason,
                status='COMPLETED',
                processed_by=request.user,
                notes=notes,
            )

            order.payment_status = 'REFUNDED'
            order.order_status = 'REFUNDED'
            order.save(update_fields=['payment_status', 'order_status', 'updated_at'])

            OrderStatusHistory.objects.create(
                order=order,
                status='REFUNDED',
                comment=f"Remboursement de {amount} FCFA effectué ({refund_ref}). Motif : {reason}",
                changed_by=request.user,
            )

        return Response({
            'message': f"Remboursement de {amount} FCFA validé pour la commande {order.order_number}.",
            'order': AdminOrderDetailSerializer(order).data,
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], url_path='add-note')
    def add_note(self, request, order_number=None):
        """Appends internal staff notes to the order."""
        order = self.get_object()
        serializer = AdminOrderInternalNoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        author = request.user.get_full_name() or request.user.email or 'Staff'
        timestamp = timezone.now().strftime('%d/%m/%Y %H:%M')
        new_entry = f"[{timestamp} • {author}] : {serializer.validated_data['note']}"

        existing = order.internal_notes.strip()
        order.internal_notes = f"{existing}\n{new_entry}" if existing else new_entry
        order.save(update_fields=['internal_notes', 'updated_at'])

        return Response({
            'message': "Note interne ajoutée au dossier client.",
            'internal_notes': order.internal_notes,
            'order': AdminOrderDetailSerializer(order).data,
        }, status=status.HTTP_200_OK)


# ============================================================================
# 6. CUSTOMER MANAGEMENT VIEWSET
# ============================================================================

class AdminCustomerViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Staff customer directory, detailed profiles, order histories and account toggling.
    """
    permission_classes = [CanManageCustomers]

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return AdminCustomerDetailSerializer
        return AdminCustomerSerializer

    def get_queryset(self):
        qs = User.objects.filter(role='CUSTOMER').prefetch_related('orders', 'addresses').order_by('-created_at')
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(email__icontains=search) |
                Q(phone__icontains=search) |
                Q(first_name__icontains=search) |
                Q(last_name__icontains=search)
            )
        return qs

    @action(detail=True, methods=['post'], url_path='toggle-status')
    def toggle_status(self, request, pk=None):
        customer = self.get_object()
        customer.is_active = not customer.is_active
        customer.save(update_fields=['is_active', 'updated_at'])
        state = "activé" if customer.is_active else "suspendu"
        return Response({
            'message': f"Le compte client de {customer.get_full_name() or customer.email} a été {state}.",
            'is_active': customer.is_active,
        }, status=status.HTTP_200_OK)


# ============================================================================
# 7. DELIVERY ZONES & SHIPMENTS VIEWSETS
# ============================================================================

class AdminDeliveryZoneViewSet(viewsets.ModelViewSet):
    """
    Delivery zones management (Douala, Yaoundé, Buea, etc.) with neighbourhood configuration.
    """
    permission_classes = [CanManageOrders]
    serializer_class = AdminDeliveryZoneSerializer
    pagination_class = None
    queryset = DeliveryZone.objects.all().select_related('city').order_by('city__name', 'name')

    def get_queryset(self):
        qs = super().get_queryset()
        city_param = self.request.query_params.get('city')
        if city_param:
            qs = qs.filter(Q(city__name__icontains=city_param) | Q(city__id=city_param))
        return qs


class AdminShipmentViewSet(viewsets.ModelViewSet):
    """
    Shipment tracker and courier assignments.
    """
    permission_classes = [CanManageOrders]
    serializer_class = AdminShipmentSerializer
    pagination_class = None
    queryset = Shipment.objects.all().select_related('order').order_by('-created_at')

    def get_queryset(self):
        qs = super().get_queryset()
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(tracking_number__icontains=search) |
                Q(carrier__icontains=search) |
                Q(order__order_number__icontains=search) |
                Q(destination_city__icontains=search)
            )
        return qs

    @action(detail=True, methods=['post'], url_path='update-status')
    def update_status(self, request, pk=None):
        shipment = self.get_object()
        new_status = request.data.get('status')
        notes = request.data.get('notes', '')

        valid_statuses = [c[0] for c in Shipment.STATUS_CHOICES]
        if not new_status or new_status not in valid_statuses:
            return Response(
                {'error': f"Statut invalide. Choix autorisés : {', '.join(valid_statuses)}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            shipment.status = new_status
            if notes:
                shipment.notes = f"{shipment.notes}\n[{timezone.now().strftime('%d/%m %H:%M')}] {notes}".strip()
            if new_status == 'DELIVERED':
                shipment.delivery_date = timezone.now()
                shipment.order.fulfillment_status = 'DELIVERED'
                shipment.order.order_status = 'DELIVERED'
                shipment.order.delivered_at = timezone.now()
                shipment.order.save(update_fields=['fulfillment_status', 'order_status', 'delivered_at', 'updated_at'])
            elif new_status in ['DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY']:
                shipment.order.order_status = 'SHIPPED'
                shipment.order.save(update_fields=['order_status', 'updated_at'])

            shipment.save()

            OrderStatusHistory.objects.create(
                order=shipment.order,
                status=new_status,
                comment=notes or f"Suivi colis ({shipment.tracking_number}) : {new_status}",
                changed_by=request.user,
            )

        return Response({
            'message': f"Statut du colis {shipment.tracking_number} actualisé vers '{new_status}'.",
            'shipment': AdminShipmentSerializer(shipment).data,
        }, status=status.HTTP_200_OK)


# ============================================================================
# 8. PAYMENT RECONCILIATION & REPORTS
# ============================================================================

class AdminPaymentViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Staff payment transaction ledger and reconciliation.
    """
    permission_classes = [CanManagePayments]
    serializer_class = AdminPaymentSerializer

    def get_queryset(self):
        qs = PaymentTransaction.objects.all().select_related('order').order_by('-created_at')
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        provider = self.request.query_params.get('provider')
        if provider:
            qs = qs.filter(provider=provider)
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(transaction_reference__icontains=search) |
                Q(order__order_number__icontains=search) |
                Q(customer_phone__icontains=search)
            )
        return qs


class AdminImageUploadView(views.APIView):
    """
    Handles image uploads for products and categories.
    """
    permission_classes = [CanManageProducts]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        uploaded_file = request.FILES.get('image') or request.FILES.get('file')
        if uploaded_file:
            from django.core.files.storage import default_storage
            file_path = default_storage.save(f"uploads/{uploaded_file.name}", uploaded_file)
            file_url = default_storage.url(file_path)
            return Response({'url': file_url, 'filename': uploaded_file.name}, status=status.HTTP_201_CREATED)

        image_url = request.data.get('url')
        if image_url:
            return Response({'url': image_url}, status=status.HTTP_200_OK)

        return Response({'error': "Aucun fichier image ou URL fourni."}, status=status.HTTP_400_BAD_REQUEST)


class AdminReportsView(views.APIView):
    """
    Comprehensive database-backed analytics: daily/weekly/monthly/annual revenue,
    best-selling products, categories, customer growth, payment methods, and inventory performance.
    """
    permission_classes = [CanViewReports]

    def get(self, request):
        period = request.query_params.get('period', 'last_30_days')
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')
        payload = build_analytics_payload(period=period, start_str=start_date, end_str=end_date)
        return Response(payload, status=status.HTTP_200_OK)


class AdminReportExportView(views.APIView):
    """
    Generates downloadable CSV or Excel (.xlsx) reports for sales, inventory,
    products, customers, and payment transactions.
    """
    permission_classes = [CanViewReports]

    def get(self, request):
        report_type = request.query_params.get('report_type', 'sales')
        export_format = (request.query_params.get('export_format') or request.query_params.get('file_format') or 'csv').strip().lower()
        period = request.query_params.get('period', 'last_30_days')
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')

        try:
            sheet_title, headers, rows = build_export_dataset(
                report_type=report_type,
                period=period,
                start_str=start_date,
                end_str=end_date,
            )
        except ValueError as err:
            return Response({'error': str(err)}, status=status.HTTP_400_BAD_REQUEST)

        filename = f"farel_rapport_{report_type}_{timezone.now().strftime('%Y%m%d')}"
        if export_format in ['xlsx', 'excel']:
            return build_xlsx_response(filename=filename, sheet_title=sheet_title, headers=headers, rows=rows)
        return build_csv_response(filename=filename, headers=headers, rows=rows)


# ============================================================================
# 9. PROMOTIONS & COUPONS MANAGEMENT
# ============================================================================

class AdminCouponViewSet(viewsets.ModelViewSet):
    """
    Full CRUD management for percentage and fixed FCFA coupon codes.
    """
    permission_classes = [CanManagePromotions]
    serializer_class = CouponSerializer
    pagination_class = None

    def get_queryset(self):
        qs = Coupon.objects.all().order_by('-created_at')
        is_active = self.request.query_params.get('is_active')
        if is_active is not None and is_active != '':
            qs = qs.filter(is_active=(is_active.lower() == 'true'))
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(Q(code__icontains=search) | Q(description__icontains=search))
        return qs

    @action(detail=True, methods=['post'], url_path='toggle-active')
    def toggle_active(self, request, pk=None):
        coupon = self.get_object()
        coupon.is_active = not coupon.is_active
        coupon.save(update_fields=['is_active', 'updated_at'])
        state = 'activé' if coupon.is_active else 'désactivé'
        return Response({
            'message': f"Le code promo {coupon.code} a été {state}.",
            'coupon': CouponSerializer(coupon).data,
        }, status=status.HTTP_200_OK)


# ============================================================================
# 10. STORE SETTINGS, STAFF & ROLES MANAGEMENT
# ============================================================================

class AdminStoreSettingsView(views.APIView):
    """
    Retrieves and persists database-backed global store configuration.
    """
    permission_classes = [CanManageSettingsAndStaff]

    def get(self, request):
        settings_obj = StoreSettings.get_solo()
        return Response(AdminStoreSettingsSerializer(settings_obj).data, status=status.HTTP_200_OK)

    def put(self, request):
        return self._update(request, partial=False)

    def patch(self, request):
        return self._update(request, partial=True)

    def _update(self, request, partial=True):
        settings_obj = StoreSettings.get_solo()
        serializer = AdminStoreSettingsSerializer(settings_obj, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({
            'message': "Paramètres de la Maison FARÉL enregistrés avec succès.",
            'settings': serializer.data,
        }, status=status.HTTP_200_OK)


class AdminStaffViewSet(viewsets.ModelViewSet):
    """
    Staff user accounts and RBAC role assignment management.
    """
    permission_classes = [CanManageSettingsAndStaff]
    serializer_class = AdminStaffSerializer
    pagination_class = None

    def get_queryset(self):
        return User.objects.filter(
            Q(role__in=STAFF_ROLES) | Q(is_staff=True) | Q(is_superuser=True)
        ).order_by('role', '-created_at')

    def _require_superadmin_for_mutation(self, request):
        if not (request.user.is_superuser or request.user.role == 'SUPERADMIN'):
            return Response(
                {'error': "Seul le Super Administrateur peut créer ou modifier les rôles du personnel."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return None

    def create(self, request, *args, **kwargs):
        denied = self._require_superadmin_for_mutation(request)
        if denied:
            return denied
        return super().create(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        denied = self._require_superadmin_for_mutation(request)
        if denied:
            return denied
        return super().partial_update(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        denied = self._require_superadmin_for_mutation(request)
        if denied:
            return denied
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        denied = self._require_superadmin_for_mutation(request)
        if denied:
            return denied
        staff_user = self.get_object()
        if staff_user.id == request.user.id:
            return Response(
                {'error': "Vous ne pouvez pas supprimer votre propre compte administrateur."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=['post'], url_path='toggle-active')
    def toggle_active(self, request, pk=None):
        denied = self._require_superadmin_for_mutation(request)
        if denied:
            return denied
        staff_user = self.get_object()
        if staff_user.id == request.user.id:
            return Response(
                {'error': "Vous ne pouvez pas désactiver votre propre session active."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        staff_user.is_active = not staff_user.is_active
        staff_user.save(update_fields=['is_active', 'updated_at'])
        return Response({
            'message': f"Statut du collaborateur mis à jour ({'Actif' if staff_user.is_active else 'Désactivé'}).",
            'staff': AdminStaffSerializer(staff_user).data,
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='roles-matrix')
    def roles_matrix(self, request):
        matrix = [
            {
                'role': 'SUPERADMIN',
                'label': 'Super Administrateur',
                'permissions': ['Catalogue & Catégories', 'Inventaire', 'Commandes & Livraison', 'Clients', 'Paiements & Remboursements', 'Promotions', 'Rapports & Exports', 'Paramètres & Équipe Staff'],
            },
            {
                'role': 'STORE_MANAGER',
                'label': 'Directeur de Boutique',
                'permissions': ['Catalogue & Catégories', 'Inventaire', 'Commandes & Livraison', 'Clients', 'Paiements & Remboursements', 'Promotions', 'Rapports & Exports', 'Paramètres Boutique'],
            },
            {
                'role': 'INVENTORY_MANAGER',
                'label': 'Gestionnaire de Stock',
                'permissions': ['Produits (Création/Édition)', 'Inventaire (Achats, Avaries, Retours, Audit)'],
            },
            {
                'role': 'ORDER_MANAGER',
                'label': 'Responsable Commandes',
                'permissions': ['Commandes & Expéditions', 'Zones de Livraison', 'Clients', 'Paiements & Remboursements', 'Promotions'],
            },
            {
                'role': 'CUSTOMER_SUPPORT',
                'label': 'Service Client & Conciergerie',
                'permissions': ['Consultation Catalogue & Commandes', 'Dossiers Clients & Statut', 'Modération & Réponse Avis'],
            },
            {
                'role': 'FULFILLMENT_STAFF',
                'label': 'Logistique & Expéditions',
                'permissions': ['Commandes (Suivi & Expédition)', 'Zones & Suivi Colis'],
            },
        ]
        return Response(matrix, status=status.HTTP_200_OK)
