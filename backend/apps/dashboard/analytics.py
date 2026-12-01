from datetime import datetime, timedelta
from decimal import Decimal
from django.utils import timezone
from django.db.models import Sum, Count, F
from django.db.models.functions import TruncDate, TruncWeek, TruncMonth

from apps.accounts.models import User
from apps.catalog.models import Product
from apps.inventory.models import StockRecord, StockMovementLog
from apps.orders.models import Order, OrderItem
from apps.payments.models import PaymentTransaction


def resolve_date_range(period: str = 'last_30_days', start_str: str = None, end_str: str = None):
    """Resolves supported dashboard filter periods into timezone-aware (start_dt, end_dt, label)."""
    now = timezone.now()
    local_now = timezone.localtime(now)
    today_start = local_now.replace(hour=0, minute=0, second=0, microsecond=0)

    period_key = (period or 'last_30_days').strip().lower()

    if period_key == 'today':
        return today_start, now, "Aujourd'hui"
    if period_key == 'last_7_days':
        return today_start - timedelta(days=6), now, '7 derniers jours'
    if period_key == 'last_30_days':
        return today_start - timedelta(days=29), now, '30 derniers jours'
    if period_key == 'this_month':
        month_start = today_start.replace(day=1)
        return month_start, now, 'Ce mois-ci'
    if period_key == 'this_year':
        year_start = today_start.replace(month=1, day=1)
        return year_start, now, 'Cette année'
    if period_key == 'custom' and start_str and end_str:
        try:
            start_parsed = datetime.strptime(start_str.strip(), '%Y-%m-%d')
            end_parsed = datetime.strptime(end_str.strip(), '%Y-%m-%d').replace(hour=23, minute=59, second=59)
            tz = timezone.get_current_timezone()
            start_dt = timezone.make_aware(start_parsed, tz)
            end_dt = timezone.make_aware(end_parsed, tz)
            return start_dt, end_dt, f"Du {start_str} au {end_str}"
        except ValueError:
            pass

    return today_start - timedelta(days=29), now, '30 derniers jours'


def build_analytics_payload(period: str = 'last_30_days', start_str: str = None, end_str: str = None) -> dict:
    """Computes full real-database analytics across orders, products, categories, customers, payments and inventory."""
    start_dt, end_dt, period_label = resolve_date_range(period, start_str, end_str)
    now = timezone.now()
    local_now = timezone.localtime(now)
    today_start = local_now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today_start - timedelta(days=6)
    month_start = today_start.replace(day=1)
    year_start = today_start.replace(month=1, day=1)

    all_paid = Order.objects.filter(payment_status='PAID')
    period_orders = Order.objects.filter(created_at__gte=start_dt, created_at__lte=end_dt)
    period_paid_orders = period_orders.filter(payment_status='PAID')

    # Reference Revenue Buckets (Daily / Weekly / Monthly / Annual)
    daily_revenue = all_paid.filter(created_at__gte=today_start).aggregate(total=Sum('total_amount'))['total'] or Decimal('0')
    weekly_revenue = all_paid.filter(created_at__gte=week_start).aggregate(total=Sum('total_amount'))['total'] or Decimal('0')
    monthly_revenue = all_paid.filter(created_at__gte=month_start).aggregate(total=Sum('total_amount'))['total'] or Decimal('0')
    annual_revenue = all_paid.filter(created_at__gte=year_start).aggregate(total=Sum('total_amount'))['total'] or Decimal('0')

    # Filtered Period KPIs
    period_revenue = period_paid_orders.aggregate(total=Sum('total_amount'))['total'] or Decimal('0')
    total_orders_period = period_orders.count()
    paid_orders_period = period_paid_orders.count()
    aov = (period_revenue / paid_orders_period) if paid_orders_period > 0 else Decimal('0')

    # Daily / Weekly / Monthly Revenue Time Series inside period
    daily_series_qs = (
        period_paid_orders.annotate(day=TruncDate('created_at'))
        .values('day')
        .annotate(revenue=Sum('total_amount'), orders=Count('id'))
        .order_by('day')
    )
    daily_series = [
        {
            'label': item['day'].strftime('%d/%m') if item['day'] else '—',
            'date': item['day'].isoformat() if item['day'] else None,
            'revenue': float(item['revenue'] or 0),
            'orders': item['orders'],
        }
        for item in daily_series_qs
    ]

    weekly_series_qs = (
        all_paid.filter(created_at__gte=today_start - timedelta(weeks=8))
        .annotate(week=TruncWeek('created_at'))
        .values('week')
        .annotate(revenue=Sum('total_amount'), orders=Count('id'))
        .order_by('week')
    )
    weekly_series = [
        {
            'label': f"Sem {item['week'].strftime('%d/%m')}" if item['week'] else '—',
            'revenue': float(item['revenue'] or 0),
            'orders': item['orders'],
        }
        for item in weekly_series_qs
    ]

    monthly_series_qs = (
        all_paid.filter(created_at__gte=year_start)
        .annotate(month=TruncMonth('created_at'))
        .values('month')
        .annotate(revenue=Sum('total_amount'), orders=Count('id'))
        .order_by('month')
    )
    monthly_series = [
        {
            'label': item['month'].strftime('%b %Y') if item['month'] else '—',
            'revenue': float(item['revenue'] or 0),
            'orders': item['orders'],
        }
        for item in monthly_series_qs
    ]

    # Best-selling products in period
    best_products_qs = (
        OrderItem.objects.filter(order__in=period_paid_orders)
        .values('product_name', 'sku')
        .annotate(units_sold=Sum('quantity'), revenue=Sum('total_price'))
        .order_by('-revenue', '-units_sold')[:10]
    )
    best_selling_products = [
        {
            'product_name': item['product_name'],
            'sku': item['sku'],
            'units_sold': item['units_sold'] or 0,
            'revenue_fcfa': float(item['revenue'] or 0),
        }
        for item in best_products_qs
    ]

    # Best-performing categories in period
    best_categories_qs = (
        OrderItem.objects.filter(
            order__in=period_paid_orders,
            variant__product__category__isnull=False,
        )
        .values('variant__product__category__name')
        .annotate(units_sold=Sum('quantity'), revenue=Sum('total_price'))
        .order_by('-revenue')[:10]
    )
    best_performing_categories = [
        {
            'category_name': item['variant__product__category__name'] or 'Non classé',
            'units_sold': item['units_sold'] or 0,
            'revenue_fcfa': float(item['revenue'] or 0),
        }
        for item in best_categories_qs
    ]

    # Customer growth metrics
    new_customers_period = User.objects.filter(
        role='CUSTOMER', created_at__gte=start_dt, created_at__lte=end_dt
    ).count()
    total_customers = User.objects.filter(role='CUSTOMER').count()
    customer_growth_qs = (
        User.objects.filter(role='CUSTOMER', created_at__gte=start_dt, created_at__lte=end_dt)
        .annotate(day=TruncDate('created_at'))
        .values('day')
        .annotate(count=Count('id'))
        .order_by('day')
    )
    customer_growth_series = [
        {
            'label': item['day'].strftime('%d/%m') if item['day'] else '—',
            'new_customers': item['count'],
        }
        for item in customer_growth_qs
    ]

    # Payment methods breakdown
    txns_qs = (
        PaymentTransaction.objects.filter(
            status='SUCCESSFUL',
            created_at__gte=start_dt,
            created_at__lte=end_dt,
        )
        .values('provider')
        .annotate(total=Sum('amount'), count=Count('id'))
        .order_by('-total')
    )
    payments_by_provider = [
        {
            'provider': item['provider'],
            'total': float(item['total'] or 0),
            'count': item['count'],
        }
        for item in txns_qs
    ]

    # Sales by city
    sales_by_city_qs = (
        period_paid_orders.values('shipping_address__city')
        .annotate(total=Sum('total_amount'), count=Count('id'))
        .order_by('-total')[:10]
    )
    sales_by_city = [
        {
            'city': item['shipping_address__city'] or 'Douala (Showroom)',
            'total_fcfa': float(item['total'] or 0),
            'orders_count': item['count'],
        }
        for item in sales_by_city_qs
    ]

    # Inventory performance
    stock_qs = StockRecord.objects.select_related('variant', 'variant__product').all()
    total_skus = stock_qs.count()
    total_available = 0
    total_reserved = 0
    low_stock_skus = 0
    out_of_stock_skus = 0
    stock_valuation_fcfa = Decimal('0')

    for rec in stock_qs:
        total_available += rec.quantity_available
        total_reserved += rec.quantity_reserved
        if rec.quantity_available <= 0:
            out_of_stock_skus += 1
        elif rec.quantity_available <= rec.low_stock_threshold:
            low_stock_skus += 1
        unit_price = rec.variant.price or Decimal('0')
        stock_valuation_fcfa += unit_price * (rec.quantity_available + rec.quantity_reserved)

    movements_summary_qs = (
        StockMovementLog.objects.filter(created_at__gte=start_dt, created_at__lte=end_dt)
        .values('movement_type')
        .annotate(count=Count('id'), total_units=Sum('quantity_changed'))
    )

    return {
        'period': period or 'last_30_days',
        'period_label': period_label,
        'start_date': start_dt.date().isoformat(),
        'end_date': end_dt.date().isoformat(),
        # Backward-compatible keys + comprehensive Stage 11 KPIs
        'total_revenue_fcfa': float(period_revenue),
        'paid_orders_count': paid_orders_period,
        'total_orders_count': total_orders_period,
        'average_order_value_fcfa': float(round(aov, 2)),
        'revenue_windows': {
            'daily_revenue_fcfa': float(daily_revenue),
            'weekly_revenue_fcfa': float(weekly_revenue),
            'monthly_revenue_fcfa': float(monthly_revenue),
            'annual_revenue_fcfa': float(annual_revenue),
        },
        'daily_series': daily_series,
        'weekly_series': weekly_series,
        'monthly_series': monthly_series,
        'best_selling_products': best_selling_products,
        'best_performing_categories': best_performing_categories,
        'customer_growth': {
            'new_customers_in_period': new_customers_period,
            'total_customers': total_customers,
            'series': customer_growth_series,
        },
        'payments_by_provider': payments_by_provider,
        'sales_by_city': sales_by_city,
        'inventory_performance': {
            'total_skus': total_skus,
            'total_available_units': total_available,
            'total_reserved_units': total_reserved,
            'low_stock_skus': low_stock_skus,
            'out_of_stock_skus': out_of_stock_skus,
            'stock_valuation_fcfa': float(stock_valuation_fcfa),
            'movements_in_period': list(movements_summary_qs),
        },
    }


def build_export_dataset(report_type: str, period: str = 'last_30_days', start_str: str = None, end_str: str = None):
    """Returns (sheet_title, headers, rows) for CSV/XLSX report exports."""
    start_dt, end_dt, _ = resolve_date_range(period, start_str, end_str)
    rtype = (report_type or 'sales').strip().lower()

    if rtype == 'sales':
        headers = [
            'Référence Commande',
            'Date',
            'Client',
            'Téléphone',
            'Ville',
            'Statut Paiement',
            'Statut Commande',
            'Sous-total (FCFA)',
            'Livraison (FCFA)',
            'Remise (FCFA)',
            'Total (FCFA)',
        ]
        orders = (
            Order.objects.filter(created_at__gte=start_dt, created_at__lte=end_dt)
            .select_related('shipping_address')
            .order_by('-created_at')
        )
        rows = [
            [
                o.order_number,
                o.created_at.strftime('%Y-%m-%d %H:%M'),
                o.customer_name,
                o.customer_phone,
                o.shipping_address.city if hasattr(o, 'shipping_address') and o.shipping_address else '—',
                o.payment_status,
                o.order_status,
                float(o.subtotal),
                float(o.shipping_fee),
                float(o.discount_amount),
                float(o.total_amount),
            ]
            for o in orders
        ]
        return 'Ventes FAREL', headers, rows

    if rtype == 'inventory':
        headers = [
            'SKU',
            'Produit',
            'Marque',
            'Catégorie',
            'Stock Disponible',
            'Stock Réservé',
            'Stock Total',
            'Seuil Alerte',
            'Statut',
        ]
        records = StockRecord.objects.select_related(
            'variant', 'variant__product', 'variant__product__category'
        ).order_by('variant__sku')
        rows = [
            [
                r.variant.sku,
                r.variant.product.name,
                r.variant.product.brand,
                r.variant.product.category.name if r.variant.product.category else '—',
                r.quantity_available,
                r.quantity_reserved,
                r.total_stock,
                r.low_stock_threshold,
                r.stock_status,
            ]
            for r in records
        ]
        return 'Inventaire FAREL', headers, rows

    if rtype == 'products':
        headers = [
            'Produit',
            'Marque',
            'Département',
            'Catégorie',
            'Prix Catalogue (FCFA)',
            'Prix Promo (FCFA)',
            'Actif',
            'Vedette',
            'Unités Vendues',
            'Chiffre Affaires (FCFA)',
        ]
        products = Product.objects.select_related('category').order_by('name')
        rows = []
        for p in products:
            sold_agg = OrderItem.objects.filter(
                variant__product=p,
                order__payment_status='PAID',
                order__created_at__gte=start_dt,
                order__created_at__lte=end_dt,
            ).aggregate(units=Sum('quantity'), rev=Sum('total_price'))
            rows.append([
                p.name,
                p.brand,
                p.department_type,
                p.category.name if p.category else '—',
                float(p.base_price),
                float(p.discount_price) if p.discount_price else '',
                'Oui' if p.is_active else 'Non',
                'Oui' if p.is_featured else 'Non',
                sold_agg['units'] or 0,
                float(sold_agg['rev'] or 0),
            ])
        return 'Produits FAREL', headers, rows

    if rtype == 'customers':
        headers = [
            'Nom Complet',
            'Email',
            'Téléphone',
            'Date Inscription',
            'Total Commandes',
            'Dépenses Payées (FCFA)',
            'Statut Compte',
        ]
        customers = User.objects.filter(role='CUSTOMER').order_by('-created_at')
        rows = []
        for c in customers:
            paid_sum = c.orders.filter(payment_status='PAID').aggregate(total=Sum('total_amount'))['total'] or 0
            rows.append([
                c.get_full_name(),
                c.email or '',
                c.phone or '',
                c.created_at.strftime('%Y-%m-%d'),
                c.orders.count(),
                float(paid_sum),
                'Actif' if c.is_active else 'Suspendu',
            ])
        return 'Clients FAREL', headers, rows

    if rtype == 'payments':
        headers = [
            'Référence Transaction',
            'Commande',
            'Fournisseur',
            'Méthode',
            'Téléphone Client',
            'Montant (FCFA)',
            'Devise',
            'Statut',
            'Date',
        ]
        txns = (
            PaymentTransaction.objects.filter(created_at__gte=start_dt, created_at__lte=end_dt)
            .select_related('order')
            .order_by('-created_at')
        )
        rows = [
            [
                t.transaction_reference,
                t.order.order_number if t.order else '—',
                t.provider,
                t.payment_method or t.get_provider_display(),
                t.customer_phone or '',
                float(t.amount),
                t.currency,
                t.status,
                t.created_at.strftime('%Y-%m-%d %H:%M'),
            ]
            for t in txns
        ]
        return 'Paiements FAREL', headers, rows

    raise ValueError(f"Type de rapport inconnu : '{report_type}'.")
