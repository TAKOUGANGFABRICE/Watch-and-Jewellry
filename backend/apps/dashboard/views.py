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
)
from .serializers import (
    AdminOrderUpdateStatusSerializer,
    AdminInventoryAdjustSerializer,
    AdminStockRecordSerializer,
    AdminProductSerializer,
    AdminCategorySerializer,
    AdminCustomerSerializer,
    AdminPaymentSerializer,
)
from apps.orders.models import Order, OrderItem, OrderStatusHistory
from apps.orders.serializers import OrderDetailSerializer, OrderListSerializer
from apps.inventory.models import StockRecord, StockMovementLog
from apps.catalog.models import Product, ProductVariant, Category, Department
from apps.accounts.models import User
from apps.payments.models import PaymentTransaction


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
            total_revenue=Sum('subtotal')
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


class AdminInventoryViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Real-time inventory ledger and stock level adjustments.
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
        serializer = AdminInventoryAdjustSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        change = serializer.validated_data['quantity_change']
        reason = serializer.validated_data['reason']

        with transaction.atomic():
            old_qty = stock_record.quantity_available
            new_qty = max(0, old_qty + change)
            stock_record.quantity_available = new_qty
            stock_record.save(update_fields=['quantity_available', 'updated_at'])

            StockMovementLog.objects.create(
                variant=stock_record.variant,
                movement_type='ADJUSTMENT' if change >= 0 else 'CORRECTION',
                quantity_changed=change,
                previous_quantity=old_qty,
                new_quantity=new_qty,
                reason=reason,
                actor=request.user,
            )

        return Response({
            'message': f"Stock ajusté pour {stock_record.variant.sku}. Nouveau disponible: {new_qty}",
            'stock_record': AdminStockRecordSerializer(stock_record).data,
        }, status=status.HTTP_200_OK)


class AdminOrderViewSet(viewsets.ModelViewSet):
    """
    Comprehensive staff management for customer orders.
    Supports status updates, dispatch tracking, and cancellations with stock release.
    """
    permission_classes = [CanManageOrders]
    lookup_field = 'order_number'

    def get_queryset(self):
        qs = Order.objects.all().prefetch_related('items', 'status_history').select_related('shipping_address')

        status_param = self.request.query_params.get('fulfillment_status')
        if status_param:
            qs = qs.filter(fulfillment_status=status_param)

        city_param = self.request.query_params.get('city')
        if city_param:
            qs = qs.filter(shipping_address__city__icontains=city_param)

        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(order_number__icontains=search) |
                Q(customer_name__icontains=search) |
                Q(customer_phone__icontains=search)
            )

        return qs.order_by('-created_at')

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return OrderDetailSerializer
        return OrderListSerializer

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

            # If order is cancelled, release reserved stock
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

            order.save(update_fields=['fulfillment_status', 'order_status', 'updated_at'])

            # Log audit trail
            OrderStatusHistory.objects.create(
                order=order,
                status=new_fulfillment,
                comment=comment,
                changed_by=request.user,
            )

        return Response({
            'message': f"Statut de la commande {order.order_number} mis à jour.",
            'order': OrderDetailSerializer(order).data,
        }, status=status.HTTP_200_OK)


class AdminCustomerViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Staff customer directory and profile history.
    """
    permission_classes = [CanManageCustomers]
    serializer_class = AdminCustomerSerializer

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
    Financial reports, sales by region and fulfillment metrics in FCFA.
    """
    permission_classes = [CanViewReports]

    def get(self, request):
        # 1. Total sales and average order value
        paid_orders = Order.objects.filter(payment_status='PAID')
        total_revenue = paid_orders.aggregate(total=Sum('total_amount'))['total'] or Decimal('0')
        order_count = paid_orders.count()
        aov = (total_revenue / order_count) if order_count > 0 else Decimal('0')

        # 2. Sales by Payment Method
        payments_by_method = PaymentTransaction.objects.filter(
            status='SUCCESSFUL'
        ).values('provider').annotate(
            total=Sum('amount'),
            count=Count('id')
        ).order_by('-total')

        # 3. Top Destinations in Cameroon
        sales_by_city = Order.objects.filter(payment_status='PAID').values(
            'shipping_address__city'
        ).annotate(
            total=Sum('total_amount'),
            count=Count('id')
        ).order_by('-total')[:6]

        return Response({
            'total_revenue_fcfa': total_revenue,
            'paid_orders_count': order_count,
            'average_order_value_fcfa': round(aov, 2),
            'payments_by_provider': list(payments_by_method),
            'sales_by_city': [
                {
                    'city': item['shipping_address__city'] or 'Douala (Showroom)',
                    'total_fcfa': float(item['total'] or 0),
                    'orders_count': item['count'],
                }
                for item in sales_by_city
            ],
        }, status=status.HTTP_200_OK)
