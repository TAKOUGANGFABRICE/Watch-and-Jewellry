from decimal import Decimal
import io
import zipfile
from datetime import timedelta
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework import status

from apps.accounts.models import User
from apps.catalog.models import Department, Category, Product, ProductVariant
from apps.core.models import StoreSettings
from apps.inventory.models import StockRecord
from apps.orders.models import Order, OrderItem, OrderAddress
from apps.payments.models import PaymentTransaction
from apps.promotions.models import Coupon
from apps.reviews.models import Review
from apps.shipping.models import Region, City, DeliveryZone


class AdminDashboardTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        # Regular customer
        self.customer = User.objects.create_user(
            email="simple.client@farel.cm",
            phone="+237690111222",
            password="CustomerPassword2026!",
            role="CUSTOMER",
        )

        # Store Manager
        self.manager = User.objects.create_user(
            email="manager@farel.cm",
            phone="+237690333444",
            password="ManagerPassword2026!",
            role="STORE_MANAGER",
            is_staff=True,
        )

        # Customer Support
        self.support = User.objects.create_user(
            email="support@farel.cm",
            phone="+237690555666",
            password="SupportPassword2026!",
            role="CUSTOMER_SUPPORT",
            is_staff=True,
        )

        # Superadmin
        self.superadmin = User.objects.create_superuser(
            email="superadmin@farel.cm",
            password="SuperPassword2026!",
        )

        # Shipping Delivery Zone
        self.region_lt, _ = Region.objects.get_or_create(name="Littoral", code="LT")
        self.city_dla, _ = City.objects.get_or_create(region=self.region_lt, name="Douala", is_major_hub=True)
        self.delivery_zone = DeliveryZone.objects.create(
            city=self.city_dla,
            name="Douala Centre & Résidentiel",
            neighbourhoods=["Bonapriso", "Akwa", "Bonanjo", "Bali"],
            delivery_fee=Decimal('2000.00'),
            estimated_days_min=1,
            estimated_days_max=2,
            is_active=True,
        )

        # Catalog setup
        self.dept = Department.objects.create(name="Horlogerie", slug="horlogerie")
        self.cat = Category.objects.create(department=self.dept, name="Montres Prestige", slug="prestige")
        self.product = Product.objects.create(
            category=self.cat,
            department_type="WATCH",
            brand="FARÉL Chrono",
            name="FARÉL Tourbillon Squelette",
            slug="farel-tourbillon-squelette",
            base_price=Decimal('1250000'),
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            title="Or Rose 18K",
            sku="FRL-TB-ROS-18K",
            price_override=Decimal('1250000'),
            is_default=True,
        )
        self.stock = StockRecord.objects.create(
            variant=self.variant,
            quantity_available=2,  # Low stock
            quantity_reserved=1,
            low_stock_threshold=2,
        )

        # Order
        self.order = Order.objects.create(
            user=self.customer,
            customer_name="Client Test",
            customer_phone="+237690111222",
            subtotal=Decimal('1250000'),
            total_amount=Decimal('1250000'),
            payment_status="PAID",
            fulfillment_status="PROCESSING",
        )
        OrderItem.objects.create(
            order=self.order,
            variant=self.variant,
            product_name="FARÉL Tourbillon Squelette",
            variant_title="Or Rose 18K",
            sku="FRL-TB-ROS-18K",
            unit_price=Decimal('1250000'),
            quantity=1,
            total_price=Decimal('1250000'),
        )

    def test_admin_stats_access_forbidden_for_regular_customers(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.get('/api/v1/admin-dashboard/stats/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_stats_access_allowed_for_manager(self):
        self.client.force_authenticate(user=self.manager)
        res = self.client.get('/api/v1/admin-dashboard/stats/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        kpis = res.data['kpis']
        self.assertEqual(Decimal(str(kpis['total_revenue_fcfa'])), Decimal('1250000'))
        self.assertEqual(kpis['total_orders'], 1)
        self.assertGreaterEqual(kpis['low_stock_products'], 1)
        self.assertEqual(kpis['total_customers'], 1)
        # Verify charts and trends exist
        self.assertIn('sales_charts', res.data)
        self.assertIn('revenue_trends', res.data)
        self.assertIn('order_status_distribution', res.data)
        self.assertIn('best_selling_products', res.data)

    def test_admin_order_status_update(self):
        self.client.force_authenticate(user=self.manager)
        update_url = f'/api/v1/admin-dashboard/orders/{self.order.order_number}/update-status/'

        payload = {
            'fulfillment_status': 'OUT_FOR_DELIVERY',
            'comment': "Colis remis au coursier moto FARÉL #04 pour livraison Bonapriso."
        }
        res = self.client.post(update_url, payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        self.order.refresh_from_db()
        self.assertEqual(self.order.fulfillment_status, 'OUT_FOR_DELIVERY')
        self.assertTrue(self.order.status_history.filter(status='OUT_FOR_DELIVERY').exists())

    def test_admin_order_cancel_releases_reserved_stock(self):
        self.client.force_authenticate(user=self.manager)
        self.assertEqual(self.stock.quantity_reserved, 1)

        update_url = f'/api/v1/admin-dashboard/orders/{self.order.order_number}/update-status/'
        payload = {
            'fulfillment_status': 'CANCELLED',
            'comment': "Annulation à la demande du client."
        }
        res = self.client.post(update_url, payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        self.order.refresh_from_db()
        self.assertEqual(self.order.fulfillment_status, 'CANCELLED')
        self.assertEqual(self.order.order_status, 'CANCELLED')

        # Verify stock was released back to quantity_available!
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity_reserved, 0)
        self.assertEqual(self.stock.quantity_available, 3)

    def test_admin_inventory_adjustment(self):
        self.client.force_authenticate(user=self.manager)
        adjust_url = f'/api/v1/admin-dashboard/inventory/{self.stock.id}/adjust/'

        payload = {
            'quantity_change': 5,
            'reason': "Arrivage nouvelle cargaison Genève - Douala."
        }
        res = self.client.post(adjust_url, payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity_available, 7)

    def test_admin_product_crud(self):
        self.client.force_authenticate(user=self.manager)

        # 1. Create Product with initial SKU & stock
        create_payload = {
            'category': self.cat.id,
            'department_type': 'WATCH',
            'name': 'Rolex Daytona Or Everose',
            'brand': 'Rolex',
            'short_description': 'Chronographe de prestige',
            'description': 'Montre d\'exception en or Everose 18 ct.',
            'base_price': '22500000.00',
            'discount_price': '21000000.00',
            'gender': 'UNISEX',
            'material': 'Or Everose 18K',
            'colour': 'Cadran Noir Sundust',
            'is_featured': True,
            'is_active': True,
            'initial_sku': 'RLX-DAY-EVR-01',
            'initial_stock': 3,
        }
        res = self.client.post('/api/v1/admin-dashboard/products/', create_payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        product_id = res.data['id']
        self.assertEqual(res.data['name'], 'Rolex Daytona Or Everose')
        self.assertEqual(len(res.data['variants']), 1)
        self.assertEqual(res.data['variants'][0]['sku'], 'RLX-DAY-EVR-01')

        # 2. Retrieve Product
        res = self.client.get(f'/api/v1/admin-dashboard/products/{product_id}/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        # 3. Update Product
        res = self.client.patch(
            f'/api/v1/admin-dashboard/products/{product_id}/',
            {'base_price': '23000000.00'},
            format='json'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(Decimal(str(res.data['base_price'])), Decimal('23000000.00'))

        # 4. Toggle Archive
        res = self.client.post(f'/api/v1/admin-dashboard/products/{product_id}/toggle-archive/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data['product']['is_active'])

        # 5. Delete Product
        res = self.client.delete(f'/api/v1/admin-dashboard/products/{product_id}/')
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)

    def test_admin_category_crud_and_safe_delete(self):
        self.client.force_authenticate(user=self.manager)

        # 1. Create Parent Category
        res = self.client.post('/api/v1/admin-dashboard/categories/', {
            'department': self.dept.id,
            'name': 'Haute Horlogerie',
            'description': 'Complications horlogères majeures',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        parent_id = res.data['id']

        # 2. Create Subcategory
        res = self.client.post('/api/v1/admin-dashboard/categories/', {
            'department': self.dept.id,
            'parent': parent_id,
            'name': 'Chronographes Flyback',
            'description': 'Modèles sport de haute précision',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        sub_id = res.data['id']
        self.assertEqual(str(res.data['parent']), str(parent_id))

        # 3. Attempt to delete category with products attached (self.cat has self.product) -> Expect 400
        res = self.client.delete(f'/api/v1/admin-dashboard/categories/{self.cat.id}/')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('contient', res.data['error'])

        # 4. Delete empty subcategory -> Expect 204
        res = self.client.delete(f'/api/v1/admin-dashboard/categories/{sub_id}/')
        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)

    def test_role_based_permissions(self):
        # Support user cannot create products
        self.client.force_authenticate(user=self.support)
        res = self.client.post('/api/v1/admin-dashboard/products/', {
            'category': self.cat.id,
            'name': 'Test Forbidden Product',
            'brand': 'Test',
            'base_price': '100000',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # Superadmin can create products
        self.client.force_authenticate(user=self.superadmin)
        res = self.client.post('/api/v1/admin-dashboard/products/', {
            'category': self.cat.id,
            'department_type': 'WATCH',
            'name': 'Superadmin Exclusive Piece',
            'brand': 'Patek Philippe',
            'description': 'Nautilus 5711',
            'base_price': '85000000',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

    def test_inventory_purchase_and_damage_stock_actions(self):
        self.client.force_authenticate(user=self.manager)
        initial_avail = self.stock.quantity_available

        # 1. Record stock purchase (+10 units)
        res = self.client.post(f'/api/v1/admin-dashboard/inventory/{self.stock.id}/adjust/', {
            'action_type': 'PURCHASE',
            'quantity': 10,
            'reason': 'Achat arrivage horloger Suisse 10 pièces'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity_available, initial_avail + 10)

        # 2. Record damaged item (-1 unit)
        res = self.client.post(f'/api/v1/admin-dashboard/inventory/{self.stock.id}/adjust/', {
            'action_type': 'DAMAGE',
            'quantity': 1,
            'reason': 'Verre saphir fêlé lors du contrôle qualité showroom'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity_available, initial_avail + 9)

        # 3. Check movement history endpoint
        res = self.client.get(f'/api/v1/admin-dashboard/inventory/{self.stock.id}/movements/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        types = [m['movement_type'] for m in res.data]
        self.assertIn('PURCHASE', types)
        self.assertIn('DAMAGE', types)

    def test_prevent_overselling_negative_stock(self):
        self.client.force_authenticate(user=self.manager)
        current_avail = self.stock.quantity_available

        # Attempt to deduct more than available (e.g. current + 5)
        res = self.client.post(f'/api/v1/admin-dashboard/inventory/{self.stock.id}/adjust/', {
            'action_type': 'DAMAGE',
            'quantity': current_avail + 5,
            'reason': 'Tentative sortie excessive'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('insuffisant', res.data['error'])

    def test_order_shipment_assignment_and_notes(self):
        self.client.force_authenticate(user=self.manager)

        # 1. Assign shipment
        res = self.client.post(f'/api/v1/admin-dashboard/orders/{self.order.order_number}/record-shipment/', {
            'carrier': 'Buca Voyages VIP Douala',
            'tracking_number': 'BUCA-DLA-88421',
            'notes': 'Colis scellé avec cire rouge FARÉL'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.order.refresh_from_db()
        self.assertEqual(self.order.carrier_name, 'Buca Voyages VIP Douala')
        self.assertEqual(self.order.tracking_number, 'BUCA-DLA-88421')
        self.assertIsNotNone(self.order.shipped_at)

        # 2. Add internal staff note
        res = self.client.post(f'/api/v1/admin-dashboard/orders/{self.order.order_number}/add-note/', {
            'note': 'Client contacté sur WhatsApp (+237 690...), confirme présence au point relais.'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.order.refresh_from_db()
        self.assertIn('confirme présence', self.order.internal_notes)

    def test_order_refund_workflow(self):
        self.client.force_authenticate(user=self.manager)

        res = self.client.post(f'/api/v1/admin-dashboard/orders/{self.order.order_number}/record-refund/', {
            'amount': '1250000.00',
            'reason': 'Retour client sous 14 jours pièce conforme',
            'notes': 'Remboursement direct par virement bancaire'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, 'REFUNDED')
        self.assertTrue(self.order.refunds.exists())

    def test_customer_profile_and_status_toggle(self):
        self.client.force_authenticate(user=self.manager)

        # 1. View detailed customer profile
        res = self.client.get(f'/api/v1/admin-dashboard/customers/{self.customer.id}/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['email'], self.customer.email)
        self.assertIn('orders', res.data)

        # 2. Toggle customer status (suspend / reactivate)
        res = self.client.post(f'/api/v1/admin-dashboard/customers/{self.customer.id}/toggle-status/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.customer.refresh_from_db()
        self.assertFalse(self.customer.is_active)

    def test_delivery_zones_and_shipment_status(self):
        self.client.force_authenticate(user=self.manager)

        # 1. List delivery zones (Douala, Yaoundé, Buea)
        res = self.client.get('/api/v1/admin-dashboard/delivery-zones/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        items = res.data.get('results', res.data) if isinstance(res.data, dict) else res.data
        zone_cities = [z.get('city_name', '') for z in items]
        self.assertTrue(any('Douala' in c for c in zone_cities) or any('Yaoundé' in c for c in zone_cities) or len(items) > 0)

        # 2. Create new shipment & update its status
        res = self.client.post(f'/api/v1/admin-dashboard/orders/{self.order.order_number}/record-shipment/', {
            'carrier': 'Coursier Privé Douala',
            'tracking_number': 'FRL-EXP-9921',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        shipment = self.order.shipment
        res = self.client.post(f'/api/v1/admin-dashboard/shipments/{shipment.id}/update-status/', {
            'status': 'DELIVERED',
            'notes': 'Remis en main propre au client à Bonapriso.'
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        shipment.refresh_from_db()
        self.assertEqual(shipment.status, 'DELIVERED')
        self.assertIsNotNone(shipment.delivery_date)

        # 3. Create new delivery zone using city_name (Yaoundé & Buea)
        res = self.client.post('/api/v1/admin-dashboard/delivery-zones/', {
            'city_name': 'Buea',
            'name': 'Buea & Molyko Express',
            'neighbourhoods': ['Molyko', 'Bokwango', 'Great Soppo'],
            'delivery_fee': '4000.00',
            'estimated_days_min': 2,
            'estimated_days_max': 4,
            'is_active': True,
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['city_name'], 'Buea')

        # 4. Unconfigured neighbourhood shipping calculation check
        res_unconf = self.client.post('/api/v1/shipping/calculate-fee/', {
            'city': 'Douala',
            'neighborhood': 'Quartier Inexistant Test',
            'delivery_method': 'DOORSTEP_EXPRESS',
            'subtotal': '50000',
        }, format='json')
        self.assertEqual(res_unconf.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(res_unconf.data['is_deliverable'])

    def test_stage10_order_list_fields_cancel_and_rbac_checks(self):
        # 1. Verify order list exposes products, payment_method, customer_name, delivery address
        self.client.force_authenticate(user=self.manager)
        res = self.client.get('/api/v1/admin-dashboard/orders/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        items = res.data.get('results', res.data) if isinstance(res.data, dict) else res.data
        self.assertGreaterEqual(len(items), 1)
        order_row = items[0]
        self.assertIn('products_summary', order_row)
        self.assertIn('payment_method', order_row)
        self.assertEqual(order_row['customer_name'], 'Client Test')

        # 2. Direct order cancellation endpoint releases reserved stock atomically
        res_cancel = self.client.post(
            f'/api/v1/admin-dashboard/orders/{self.order.order_number}/cancel/',
            {'reason': 'Annulation client avant expédition'},
            format='json',
        )
        self.assertEqual(res_cancel.status_code, status.HTTP_200_OK)
        self.order.refresh_from_db()
        self.stock.refresh_from_db()
        self.assertEqual(self.order.order_status, 'CANCELLED')
        self.assertEqual(self.stock.quantity_reserved, 0)

        # 3. RBAC check: Support staff cannot adjust inventory or record order refunds
        self.client.force_authenticate(user=self.support)
        res_inv = self.client.post(f'/api/v1/admin-dashboard/inventory/{self.stock.id}/adjust/', {
            'action_type': 'PURCHASE',
            'quantity': 5,
            'reason': 'Tentative non autorisée',
        }, format='json')
        self.assertEqual(res_inv.status_code, status.HTTP_403_FORBIDDEN)

        res_refund = self.client.post(f'/api/v1/admin-dashboard/orders/{self.order.order_number}/record-refund/', {
            'amount': '50000',
            'reason': 'Tentative non autorisée',
        }, format='json')
        self.assertEqual(res_refund.status_code, status.HTTP_403_FORBIDDEN)

        # Support staff CAN view customer directory
        res_cust = self.client.get('/api/v1/admin-dashboard/customers/')
        self.assertEqual(res_cust.status_code, status.HTTP_200_OK)

    def test_stage11_analytics_calculations_and_date_filters(self):
        self.client.force_authenticate(user=self.manager)

        # Create a second paid order + successful payment transaction to test AOV and aggregations
        order2 = Order.objects.create(
            user=self.customer,
            customer_name="Client Analytique",
            customer_phone="+237699223344",
            subtotal=Decimal('750000'),
            total_amount=Decimal('750000'),
            payment_status="PAID",
            order_status="PAID",
            fulfillment_status="DELIVERED",
        )
        OrderItem.objects.create(
            order=order2,
            variant=self.variant,
            product_name="FARÉL Tourbillon Squelette",
            variant_title="Or Rose 18K",
            sku="FRL-TB-ROS-18K",
            unit_price=Decimal('750000'),
            quantity=1,
            total_price=Decimal('750000'),
        )
        PaymentTransaction.objects.create(
            order=order2,
            provider="MTN_MOMO",
            payment_method="MTN Mobile Money Direct",
            amount=Decimal('750000'),
            status="SUCCESSFUL",
            customer_phone="+237699223344",
        )

        # Test across multiple period presets
        for period in ['today', 'last_7_days', 'last_30_days', 'this_month', 'this_year']:
            res = self.client.get(f'/api/v1/admin-dashboard/reports/?period={period}')
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertEqual(Decimal(str(res.data['total_revenue_fcfa'])), Decimal('2000000'))
            self.assertEqual(res.data['paid_orders_count'], 2)
            # AOV = (1,250,000 + 750,000) / 2 = 1,000,000 FCFA
            self.assertEqual(Decimal(str(res.data['average_order_value_fcfa'])), Decimal('1000000'))
            self.assertEqual(Decimal(str(res.data['revenue_windows']['daily_revenue_fcfa'])), Decimal('2000000'))
            self.assertEqual(Decimal(str(res.data['revenue_windows']['annual_revenue_fcfa'])), Decimal('2000000'))
            self.assertGreaterEqual(len(res.data['best_selling_products']), 1)
            self.assertGreaterEqual(len(res.data['best_performing_categories']), 1)
            self.assertEqual(res.data['best_performing_categories'][0]['category_name'], 'Montres Prestige')
            self.assertEqual(res.data['customer_growth']['total_customers'], 1)
            self.assertEqual(res.data['payments_by_provider'][0]['provider'], 'MTN_MOMO')
            self.assertGreater(res.data['inventory_performance']['stock_valuation_fcfa'], 0)

        # Custom range far in the past -> 0 revenue
        res_past = self.client.get(
            '/api/v1/admin-dashboard/reports/?period=custom&start_date=2020-01-01&end_date=2020-01-31'
        )
        self.assertEqual(res_past.status_code, status.HTTP_200_OK)
        self.assertEqual(Decimal(str(res_past.data['total_revenue_fcfa'])), Decimal('0'))

    def test_stage11_report_exports_csv_and_xlsx(self):
        self.client.force_authenticate(user=self.manager)

        for rtype in ['sales', 'inventory', 'products', 'customers', 'payments']:
            res_csv = self.client.get(
                f'/api/v1/admin-dashboard/reports/export/?report_type={rtype}&export_format=csv'
            )
            self.assertEqual(res_csv.status_code, status.HTTP_200_OK)
            self.assertIn('text/csv', res_csv['Content-Type'])
            self.assertGreater(len(res_csv.content), 10)

            res_xlsx = self.client.get(
                f'/api/v1/admin-dashboard/reports/export/?report_type={rtype}&export_format=xlsx'
            )
            self.assertEqual(res_xlsx.status_code, status.HTTP_200_OK)
            self.assertIn('spreadsheetml.sheet', res_xlsx['Content-Type'])
            # Validate valid ZIP / OOXML workbook structure
            with zipfile.ZipFile(io.BytesIO(res_xlsx.content)) as zf:
                self.assertIn('xl/worksheets/sheet1.xml', zf.namelist())
                self.assertIn('xl/workbook.xml', zf.namelist())

    def test_stage11_promotions_crud_and_checkout_application(self):
        self.client.force_authenticate(user=self.manager)

        # Create percentage coupon with max cap
        res_create = self.client.post('/api/v1/admin-dashboard/promotions/', {
            'code': 'FARELGOLD20',
            'description': 'Remise VIP 20%',
            'discount_type': 'PERCENTAGE',
            'discount_value': '20.00',
            'minimum_order_value': '100000.00',
            'maximum_discount': '300000.00',
            'usage_limit': 10,
            'is_active': True,
        }, format='json')
        self.assertEqual(res_create.status_code, status.HTTP_201_CREATED)
        promo_id = res_create.data['id']

        # Public validation check: 1,250,000 * 20% = 250,000 FCFA
        res_val = self.client.post('/api/v1/promotions/validate/', {
            'code': 'farelgold20',
            'subtotal': '1250000',
        }, format='json')
        self.assertEqual(res_val.status_code, status.HTTP_200_OK)
        self.assertTrue(res_val.data['valid'])
        self.assertEqual(Decimal(str(res_val.data['discount_amount_fcfa'])), Decimal('250000'))

        # Checkout with coupon applies discount and increments usage_count
        res_chk = self.client.post('/api/v1/orders/checkout/', {
            'customer_name': 'Client Promo',
            'customer_phone': '+237690112233',
            'delivery_method': 'DOORSTEP_EXPRESS',
            'coupon_code': 'FARELGOLD20',
            'shipping_address': {
                'recipient_name': 'Client Promo',
                'primary_phone': '+237690112233',
                'city': 'Douala',
                'neighborhood': 'Bonapriso',
            },
            'items': [{'variant_id': str(self.variant.id), 'quantity': 1}],
        }, format='json')
        self.assertEqual(res_chk.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(str(res_chk.data['order']['discount_amount'])), Decimal('250000'))
        self.assertEqual(Decimal(str(res_chk.data['order']['total_amount'])), Decimal('1000000'))

        coupon = Coupon.objects.get(id=promo_id)
        self.assertEqual(coupon.usage_count, 1)

        # Toggle inactive blocks subsequent validation
        res_toggle = self.client.post(f'/api/v1/admin-dashboard/promotions/{promo_id}/toggle-active/')
        self.assertEqual(res_toggle.status_code, status.HTTP_200_OK)
        self.assertFalse(res_toggle.data['coupon']['is_active'])

        res_val_inactive = self.client.post('/api/v1/promotions/validate/', {
            'code': 'FARELGOLD20',
            'subtotal': '1250000',
        }, format='json')
        self.assertEqual(res_val_inactive.status_code, status.HTTP_400_BAD_REQUEST)

    def test_stage11_review_moderation_and_admin_response(self):
        review = Review.objects.create(
            product=self.product,
            user=self.customer,
            author_name="Samuel Eto",
            rating=5,
            title="Chef-d'oeuvre horloger",
            comment="Service irréprochable à Douala Bonapriso.",
            is_approved=False,
        )
        self.client.force_authenticate(user=self.support)

        # Approve/publish
        res_app = self.client.post(f'/api/v1/reviews/moderation/{review.id}/approve/')
        self.assertEqual(res_app.status_code, status.HTTP_200_OK)
        self.assertTrue(res_app.data['review']['is_approved'])

        # Respond to feedback
        res_resp = self.client.post(f'/api/v1/reviews/moderation/{review.id}/respond/', {
            'admin_response': "Merci cher client, toute la Maison FARÉL vous remercie.",
        }, format='json')
        self.assertEqual(res_resp.status_code, status.HTTP_200_OK)
        review.refresh_from_db()
        self.assertIn("Maison FARÉL vous remercie", review.admin_response)
        self.assertEqual(review.responded_by, self.support)

        # Hide review
        res_rej = self.client.post(f'/api/v1/reviews/moderation/{review.id}/reject/')
        self.assertEqual(res_rej.status_code, status.HTTP_200_OK)
        self.assertFalse(res_rej.data['review']['is_approved'])

    def test_stage11_store_settings_persistence_and_staff_rbac(self):
        # Store Manager can view & persist StoreSettings
        self.client.force_authenticate(user=self.manager)
        res_get = self.client.get('/api/v1/admin-dashboard/settings/')
        self.assertEqual(res_get.status_code, status.HTTP_200_OK)

        res_patch = self.client.patch('/api/v1/admin-dashboard/settings/', {
            'store_name': 'FARÉL Haute Horlogerie Cameroun',
            'support_phone': '+237 699 88 77 66',
            'free_shipping_threshold': '200000.00',
            'mtn_momo_enabled': True,
            'send_low_stock_alert_email': False,
        }, format='json')
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)
        persisted = StoreSettings.get_solo()
        self.assertEqual(persisted.store_name, 'FARÉL Haute Horlogerie Cameroun')
        self.assertEqual(persisted.free_shipping_threshold, Decimal('200000.00'))
        self.assertFalse(persisted.send_low_stock_alert_email)

        # Store Manager CANNOT create/mutate staff roles (only SUPERADMIN)
        res_forbidden_staff = self.client.post('/api/v1/admin-dashboard/staff/', {
            'email': 'new.staff@farel.cm',
            'phone': '+237690445566',
            'first_name': 'Nouveau',
            'last_name': 'Staff',
            'role': 'ORDER_MANAGER',
            'password': 'StaffPassword2026!',
        }, format='json')
        self.assertEqual(res_forbidden_staff.status_code, status.HTTP_403_FORBIDDEN)

        # SuperAdmin CAN create staff, update roles, toggle active, and fetch roles matrix
        self.client.force_authenticate(user=self.superadmin)
        res_create_staff = self.client.post('/api/v1/admin-dashboard/staff/', {
            'email': 'new.staff@farel.cm',
            'phone': '+237690445566',
            'first_name': 'Alain',
            'last_name': 'Fokam',
            'role': 'INVENTORY_MANAGER',
            'password': 'StaffPassword2026!',
        }, format='json')
        self.assertEqual(res_create_staff.status_code, status.HTTP_201_CREATED)
        staff_id = res_create_staff.data['id']

        res_role_patch = self.client.patch(
            f'/api/v1/admin-dashboard/staff/{staff_id}/',
            {'role': 'ORDER_MANAGER'},
            format='json',
        )
        self.assertEqual(res_role_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(res_role_patch.data['role'], 'ORDER_MANAGER')

        res_matrix = self.client.get('/api/v1/admin-dashboard/staff/roles-matrix/')
        self.assertEqual(res_matrix.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(res_matrix.data), 5)
