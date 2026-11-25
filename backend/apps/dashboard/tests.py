from decimal import Decimal
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status

from apps.accounts.models import User
from apps.catalog.models import Department, Category, Product, ProductVariant
from apps.inventory.models import StockRecord
from apps.orders.models import Order, OrderItem, OrderAddress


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
        self.assertEqual(res.data['parent'], parent_id)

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
