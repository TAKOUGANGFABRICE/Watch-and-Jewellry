from decimal import Decimal
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework import status

from apps.accounts.models import User
from apps.catalog.models import Department, Category, Product, ProductVariant
from apps.inventory.models import StockRecord, StockMovementLog
from apps.orders.models import Order


class Stage12CatalogCartAndEndToEndTests(TestCase):
    """
    Stage 12 End-to-End QA Test Suite:
    Tests Product APIs, Category APIs, Cart Calculations, Security Hardening,
    and the complete 11-step Customer-to-Admin-to-Customer workflow.
    """

    def setUp(self):
        self.client = APIClient()

        # Users
        self.customer = User.objects.create_user(
            email="e2e.client@farel.cm",
            phone="+237690778899",
            password="ClientPassword2026!",
            first_name="Samuel",
            last_name="Eto",
            role="CUSTOMER",
        )
        self.manager = User.objects.create_user(
            email="e2e.manager@farel.cm",
            phone="+237677998877",
            password="ManagerPassword2026!",
            first_name="Beatrice",
            last_name="Showroom",
            role="STORE_MANAGER",
            is_staff=True,
        )

        # Catalog & Inventory
        self.dept_watch = Department.objects.create(name="Watches", slug="watches")
        self.cat_chrono = Category.objects.create(
            department=self.dept_watch,
            name="Chronographes Suisses",
            slug="chronographes-suisses",
        )
        self.watch = Product.objects.create(
            category=self.cat_chrono,
            department_type="WATCH",
            brand="FARÉL Manufacture",
            name="FARÉL Royal Chrono Douala Edition",
            slug="farel-royal-chrono-douala-edition",
            short_description="Chronographe suisse acier 41mm.",
            description="Mouvement automatique certifié COSC.",
            base_price=Decimal('450000.00'),
            is_featured=True,
            is_active=True,
        )
        self.variant = ProductVariant.objects.create(
            product=self.watch,
            sku="FRL-E2E-001",
            title="Acier 41mm / Cadran Bleu",
            price_override=Decimal('450000.00'),
            is_default=True,
        )
        self.stock = StockRecord.objects.create(
            variant=self.variant,
            quantity_available=5,
            quantity_reserved=0,
            low_stock_threshold=2,
        )

    def test_catalog_categories_and_cart_calculations(self):
        # 1. Category API
        res_cats = self.client.get('/api/v1/catalog/categories/?department=watches')
        self.assertEqual(res_cats.status_code, status.HTTP_200_OK)
        self.assertTrue(any(c['slug'] == 'chronographes-suisses' for c in res_cats.data))

        # 2. Product API & Search/Filter
        res_prods = self.client.get('/api/v1/catalog/products/?search=Chrono&in_stock=true')
        self.assertEqual(res_prods.status_code, status.HTTP_200_OK)
        results = res_prods.data.get('results', res_prods.data)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]['slug'], 'farel-royal-chrono-douala-edition')

        # 3. Guest Cart API calculations
        headers = {'HTTP_X_SESSION_TOKEN': 'guest-e2e-session-01'}
        res_add = self.client.post(
            '/api/v1/cart/items/',
            {'variant_id': str(self.variant.id), 'quantity': 2},
            format='json',
            **headers,
        )
        self.assertEqual(res_add.status_code, status.HTTP_200_OK)
        self.assertEqual(res_add.data['total_items'], 2)
        self.assertEqual(Decimal(str(res_add.data['subtotal'])), Decimal('900000.00'))
        self.assertTrue(res_add.data['is_free_shipping'])

        # Prevent adding quantity exceeding stock
        res_over = self.client.post(
            '/api/v1/cart/items/',
            {'variant_id': str(self.variant.id), 'quantity': 10},
            format='json',
            **headers,
        )
        self.assertEqual(res_over.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(DEBUG=True)
    def test_complete_end_to_end_customer_to_admin_workflow(self):
        # Step 1-2: Customer searches catalog for watch
        res_search = self.client.get('/api/v1/catalog/products/?search=Royal+Chrono')
        self.assertEqual(res_search.status_code, status.HTTP_200_OK)
        items = res_search.data.get('results', res_search.data)
        self.assertGreaterEqual(len(items), 1)
        slug = items[0]['slug']

        # Step 3: Customer opens product details
        res_detail = self.client.get(f'/api/v1/catalog/products/{slug}/')
        self.assertEqual(res_detail.status_code, status.HTTP_200_OK)
        variant_id = res_detail.data['variants'][0]['id']

        # Step 4: Authenticated customer adds watch to cart
        self.client.force_authenticate(user=self.customer)
        res_cart = self.client.post(
            '/api/v1/cart/items/',
            {'variant_id': variant_id, 'quantity': 1},
            format='json',
        )
        self.assertEqual(res_cart.status_code, status.HTTP_200_OK)
        self.assertEqual(Decimal(str(res_cart.data['subtotal'])), Decimal('450000.00'))

        # Step 5-6: Customer checks out -> backend creates order & reserves stock
        res_checkout = self.client.post('/api/v1/orders/checkout/', {
            'customer_name': 'Samuel Eto',
            'customer_phone': '+237690778899',
            'customer_email': 'e2e.client@farel.cm',
            'delivery_method': 'DOORSTEP_EXPRESS',
            'shipping_address': {
                'recipient_name': 'Samuel Eto',
                'primary_phone': '+237690778899',
                'region': 'Littoral',
                'city': 'Douala',
                'neighborhood': 'Bonapriso',
                'landmark': 'Rue Tokoto',
            },
            'items': [{'variant_id': variant_id, 'quantity': 1}],
        }, format='json')
        self.assertEqual(res_checkout.status_code, status.HTTP_201_CREATED)
        order_number = res_checkout.data['order']['order_number']

        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity_available, 4)
        self.assertEqual(self.stock.quantity_reserved, 1)

        # Step 7-8: Payment initiated & verified safely in test-mode simulation -> inventory fulfilled
        res_init = self.client.post('/api/v1/payments/initiate/', {
            'order_number': order_number,
            'payment_method': 'MTN_MOMO',
            'customer_phone': '+237690778899',
            'idempotency_key': 'e2e_pay_momo_001',
        }, format='json')
        self.assertEqual(res_init.status_code, status.HTTP_201_CREATED)
        tx_ref = res_init.data['transaction']['transaction_reference']

        res_sim = self.client.post(f'/api/v1/payments/simulate-success/{tx_ref}/')
        self.assertEqual(res_sim.status_code, status.HTTP_200_OK)
        self.assertEqual(res_sim.data['payment_status'], 'PAID')

        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity_available, 4)
        self.assertEqual(self.stock.quantity_reserved, 0)
        self.assertTrue(StockMovementLog.objects.filter(variant=self.variant, movement_type='FULFILL').exists())

        # Step 9-10: Administrator sees & processes the order
        self.client.force_authenticate(user=self.manager)
        res_admin_list = self.client.get(f'/api/v1/admin-dashboard/orders/?search={order_number}')
        self.assertEqual(res_admin_list.status_code, status.HTTP_200_OK)
        admin_orders = res_admin_list.data.get('results', res_admin_list.data)
        self.assertEqual(admin_orders[0]['order_number'], order_number)

        res_ship = self.client.post(f'/api/v1/admin-dashboard/orders/{order_number}/record-shipment/', {
            'carrier': 'Coursier Privé Douala',
            'tracking_number': 'DLA-E2E-881',
            'notes': 'Livraison Bonapriso confirmée',
        }, format='json')
        self.assertEqual(res_ship.status_code, status.HTTP_200_OK)

        res_status = self.client.post(f'/api/v1/admin-dashboard/orders/{order_number}/update-status/', {
            'fulfillment_status': 'OUT_FOR_DELIVERY',
            'comment': 'En route vers Bonapriso',
        }, format='json')
        self.assertEqual(res_status.status_code, status.HTTP_200_OK)

        # Step 11: Customer views the updated order status
        self.client.force_authenticate(user=self.customer)
        res_cust_order = self.client.get(f'/api/v1/orders/my-orders/{order_number}/')
        self.assertEqual(res_cust_order.status_code, status.HTTP_200_OK)
        self.assertEqual(res_cust_order.data['payment_status'], 'PAID')
        self.assertEqual(res_cust_order.data['fulfillment_status'], 'OUT_FOR_DELIVERY')
        self.assertEqual(res_cust_order.data['order_status'], 'SHIPPED')
