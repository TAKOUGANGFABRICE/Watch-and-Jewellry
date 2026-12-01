from decimal import Decimal
from rest_framework import serializers
from apps.core.models import StoreSettings
from apps.orders.models import Order, OrderItem, OrderAddress, OrderStatusHistory
from apps.inventory.models import StockRecord, StockMovementLog
from apps.catalog.models import Product, ProductVariant, ProductImage, Category, Department
from apps.accounts.models import User, Address
from apps.payments.models import PaymentTransaction, Refund
from apps.shipping.models import City, DeliveryZone, Shipment


# ============================================================================
# 1. INVENTORY & STOCK SERIALIZERS
# ============================================================================

class AdminStockMovementLogSerializer(serializers.ModelSerializer):
    variant_sku = serializers.CharField(source='variant.sku', read_only=True)
    variant_title = serializers.CharField(source='variant.title', read_only=True)
    product_name = serializers.CharField(source='variant.product.name', read_only=True)
    actor_name = serializers.SerializerMethodField()
    movement_type_display = serializers.CharField(source='get_movement_type_display', read_only=True)

    class Meta:
        model = StockMovementLog
        fields = [
            'id',
            'variant_sku',
            'variant_title',
            'product_name',
            'movement_type',
            'movement_type_display',
            'quantity_changed',
            'previous_quantity',
            'new_quantity',
            'reason',
            'actor_name',
            'created_at',
        ]
        read_only_fields = fields

    def get_actor_name(self, obj) -> str:
        if obj.actor:
            return obj.actor.get_full_name() or obj.actor.email or obj.actor.phone or 'Système'
        return 'Système Automatisé'


class AdminStockRecordSerializer(serializers.ModelSerializer):
    variant_sku = serializers.CharField(source='variant.sku', read_only=True)
    variant_title = serializers.CharField(source='variant.title', read_only=True)
    product_name = serializers.CharField(source='variant.product.name', read_only=True)
    brand = serializers.CharField(source='variant.product.brand', read_only=True)
    department = serializers.CharField(source='variant.product.department_type', read_only=True)
    is_low_stock = serializers.BooleanField(read_only=True)
    total_stock = serializers.IntegerField(read_only=True)
    stock_status = serializers.CharField(read_only=True)

    class Meta:
        model = StockRecord
        fields = [
            'id',
            'variant_sku',
            'variant_title',
            'product_name',
            'brand',
            'department',
            'quantity_available',
            'quantity_reserved',
            'total_stock',
            'low_stock_threshold',
            'is_low_stock',
            'stock_status',
            'updated_at',
        ]


class AdminStockActionSerializer(serializers.Serializer):
    """Handles stock purchase, manual restock, adjustments, damaged losses and returns."""
    ACTION_CHOICES = (
        ('PURCHASE', 'Achat Stock Fournisseur (+ Entrée)'),
        ('RESTOCK', 'Réapprovisionnement Manuel (+ Entrée)'),
        ('RETURN', 'Retour Client Conforme (+ Réintégration)'),
        ('DAMAGE', 'Article Avarié / Cassé (- Sortie Définitive)'),
        ('ADJUSTMENT', 'Correction Inventaire Physique (+/- Écart)'),
    )

    action_type = serializers.ChoiceField(choices=ACTION_CHOICES)
    quantity = serializers.IntegerField(min_value=1, help_text="Quantité absolue d'unités à modifier")
    reason = serializers.CharField(max_length=255, required=True, help_text="Justificatif obligatoire pour l'audit")


# ============================================================================
# 2. CATALOG & PRODUCT SERIALIZERS
# ============================================================================

class AdminProductVariantSerializer(serializers.ModelSerializer):
    quantity_available = serializers.IntegerField(source='stock_record.quantity_available', read_only=True)
    quantity_reserved = serializers.IntegerField(source='stock_record.quantity_reserved', read_only=True)
    total_stock = serializers.IntegerField(source='stock_record.total_stock', read_only=True)
    stock_status = serializers.CharField(source='stock_record.stock_status', read_only=True)

    class Meta:
        model = ProductVariant
        fields = [
            'id',
            'sku',
            'title',
            'price_override',
            'attributes',
            'is_default',
            'quantity_available',
            'quantity_reserved',
            'total_stock',
            'stock_status',
        ]


class AdminProductSerializer(serializers.ModelSerializer):
    variants = AdminProductVariantSerializer(many=True, read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    department_name = serializers.CharField(source='category.department.name', read_only=True)
    primary_image_url = serializers.CharField(source='primary_image', read_only=True)

    initial_sku = serializers.CharField(write_only=True, required=False, allow_blank=True)
    initial_stock = serializers.IntegerField(write_only=True, required=False, default=5)
    image_url = serializers.URLField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = Product
        fields = [
            'id',
            'category',
            'category_name',
            'department_type',
            'department_name',
            'name',
            'slug',
            'brand',
            'short_description',
            'description',
            'base_price',
            'discount_price',
            'gender',
            'material',
            'colour',
            'is_featured',
            'is_active',
            'department_specs',
            'variants',
            'primary_image_url',
            'initial_sku',
            'initial_stock',
            'image_url',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'slug', 'created_at', 'updated_at']

    def create(self, validated_data):
        initial_sku = validated_data.pop('initial_sku', None)
        initial_stock = validated_data.pop('initial_stock', 5)
        image_url = validated_data.pop('image_url', None)

        product = Product.objects.create(**validated_data)

        sku = initial_sku or f"{product.brand[:3].upper()}-{str(product.id)[:8].upper()}"
        variant = ProductVariant.objects.create(
            product=product,
            sku=sku,
            title="Standard / Pièce Unique",
            is_default=True,
        )
        StockRecord.objects.create(
            variant=variant,
            quantity_available=initial_stock or 5,
            quantity_reserved=0,
            low_stock_threshold=2,
        )

        return product


class AdminCategorySerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    parent_name = serializers.CharField(source='parent.name', read_only=True)
    products_count = serializers.IntegerField(source='products.count', read_only=True)
    subcategories_count = serializers.IntegerField(source='subcategories.count', read_only=True)

    class Meta:
        model = Category
        fields = [
            'id',
            'department',
            'department_name',
            'parent',
            'parent_name',
            'name',
            'slug',
            'description',
            'image',
            'is_active',
            'products_count',
            'subcategories_count',
            'created_at',
        ]
        read_only_fields = ['id', 'slug', 'created_at']


# ============================================================================
# 3. ORDER, SHIPMENT & REFUND SERIALIZERS
# ============================================================================

class AdminOrderItemSerializer(serializers.ModelSerializer):
    variant_sku = serializers.CharField(source='variant.sku', read_only=True)

    class Meta:
        model = OrderItem
        fields = [
            'id',
            'product_name',
            'variant_title',
            'sku',
            'variant_sku',
            'unit_price',
            'quantity',
            'total_price',
        ]


class AdminOrderAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderAddress
        fields = [
            'recipient_name',
            'primary_phone',
            'backup_phone',
            'region',
            'city',
            'neighborhood',
            'landmark',
        ]


class AdminOrderStatusHistorySerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = OrderStatusHistory
        fields = [
            'id',
            'status',
            'comment',
            'actor_name',
            'created_at',
        ]

    def get_actor_name(self, obj) -> str:
        if obj.changed_by:
            return obj.changed_by.get_full_name() or obj.changed_by.email or 'Staff'
        return 'Système'


class AdminRefundSerializer(serializers.ModelSerializer):
    processed_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Refund
        fields = [
            'id',
            'refund_reference',
            'amount',
            'currency',
            'reason',
            'status',
            'processed_by_name',
            'notes',
            'created_at',
        ]
        read_only_fields = fields

    def get_processed_by_name(self, obj) -> str:
        if obj.processed_by:
            return obj.processed_by.get_full_name() or obj.processed_by.email or 'Staff'
        return 'Comptabilité'


class AdminShipmentSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source='order.order_number', read_only=True)
    customer_name = serializers.CharField(source='order.customer_name', read_only=True)
    customer_phone = serializers.CharField(source='order.customer_phone', read_only=True)

    class Meta:
        model = Shipment
        fields = [
            'id',
            'order_number',
            'customer_name',
            'customer_phone',
            'tracking_number',
            'carrier',
            'destination_city',
            'destination_quarter',
            'destination_address',
            'status',
            'dispatch_date',
            'delivery_date',
            'notes',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class AdminOrderListSerializer(serializers.ModelSerializer):
    shipping_address = AdminOrderAddressSerializer(read_only=True)
    products_summary = serializers.SerializerMethodField()
    payment_method = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            'id',
            'order_number',
            'customer_name',
            'customer_phone',
            'created_at',
            'products_summary',
            'total_amount',
            'currency',
            'payment_method',
            'payment_status',
            'order_status',
            'fulfillment_status',
            'delivery_method',
            'shipping_address',
            'carrier_name',
            'tracking_number',
        ]
        read_only_fields = fields

    def get_products_summary(self, obj):
        return [
            {
                'product_name': item.product_name,
                'variant_title': item.variant_title,
                'sku': item.sku,
                'quantity': item.quantity,
            }
            for item in obj.items.all()
        ]

    def get_payment_method(self, obj) -> str:
        latest_txn = obj.payments.order_by('-created_at').first()
        if latest_txn:
            return latest_txn.payment_method or latest_txn.get_provider_display()
        if obj.delivery_method == 'SHOWROOM_COLLECTION':
            return 'Paiement Showroom'
        return 'À définir'


class AdminOrderDetailSerializer(serializers.ModelSerializer):
    items = AdminOrderItemSerializer(many=True, read_only=True)
    shipping_address = AdminOrderAddressSerializer(read_only=True)
    status_history = AdminOrderStatusHistorySerializer(many=True, read_only=True)
    refunds = AdminRefundSerializer(many=True, read_only=True)
    shipment = AdminShipmentSerializer(read_only=True)
    payment_method = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            'id',
            'order_number',
            'customer_name',
            'customer_email',
            'customer_phone',
            'subtotal',
            'discount_amount',
            'shipping_fee',
            'total_amount',
            'currency',
            'payment_method',
            'order_status',
            'payment_status',
            'fulfillment_status',
            'delivery_method',
            'customer_notes',
            'internal_notes',
            'carrier_name',
            'tracking_number',
            'shipped_at',
            'delivered_at',
            'items',
            'shipping_address',
            'status_history',
            'refunds',
            'shipment',
            'created_at',
            'updated_at',
        ]
        read_only_fields = fields

    def get_payment_method(self, obj) -> str:
        latest_txn = obj.payments.order_by('-created_at').first()
        if latest_txn:
            return latest_txn.payment_method or latest_txn.get_provider_display()
        return 'Non renseigné'


class AdminOrderUpdateStatusSerializer(serializers.Serializer):
    fulfillment_status = serializers.ChoiceField(choices=Order.FULFILLMENT_STATUS_CHOICES)
    comment = serializers.CharField(required=False, allow_blank=True)


class AdminOrderShipmentActionSerializer(serializers.Serializer):
    carrier = serializers.CharField(max_length=100, required=True)
    tracking_number = serializers.CharField(max_length=100, required=False, allow_blank=True)
    notes = serializers.CharField(max_length=255, required=False, allow_blank=True)


class AdminOrderRefundActionSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, required=True)
    reason = serializers.CharField(max_length=255, required=True)
    notes = serializers.CharField(required=False, allow_blank=True)


class AdminOrderInternalNoteSerializer(serializers.Serializer):
    note = serializers.CharField(required=True)


# ============================================================================
# 4. CUSTOMER SERIALIZERS
# ============================================================================

class AdminCustomerAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = [
            'id',
            'label',
            'recipient_name',
            'phone',
            'city',
            'quarter',
            'street_address',
            'is_default',
        ]


class AdminCustomerSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source='get_full_name', read_only=True)
    orders_count = serializers.SerializerMethodField()
    total_spent_fcfa = serializers.SerializerMethodField()
    city = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'email',
            'phone',
            'first_name',
            'last_name',
            'full_name',
            'role',
            'is_active',
            'is_verified',
            'city',
            'orders_count',
            'total_spent_fcfa',
            'created_at',
        ]
        read_only_fields = fields

    def get_orders_count(self, obj) -> int:
        return obj.orders.count()

    def get_total_spent_fcfa(self, obj) -> float:
        paid_orders = obj.orders.filter(payment_status='PAID')
        from django.db.models import Sum
        total = paid_orders.aggregate(total=Sum('total_amount'))['total']
        return float(total) if total else 0.0

    def get_city(self, obj) -> str:
        addr = obj.addresses.first()
        if addr:
            return addr.city
        return getattr(getattr(obj, 'customer_profile', None), 'preferred_city', 'Douala')


class AdminCustomerDetailSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source='get_full_name', read_only=True)
    addresses = AdminCustomerAddressSerializer(many=True, read_only=True)
    orders = serializers.SerializerMethodField()
    orders_count = serializers.SerializerMethodField()
    total_spent_fcfa = serializers.SerializerMethodField()
    city = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'email',
            'phone',
            'first_name',
            'last_name',
            'full_name',
            'role',
            'is_active',
            'is_verified',
            'city',
            'orders_count',
            'total_spent_fcfa',
            'addresses',
            'orders',
            'created_at',
            'updated_at',
        ]
        read_only_fields = fields

    def get_orders(self, obj):
        from apps.orders.serializers import OrderListSerializer
        return OrderListSerializer(obj.orders.all().order_by('-created_at')[:10], many=True).data

    def get_orders_count(self, obj) -> int:
        return obj.orders.count()

    def get_total_spent_fcfa(self, obj) -> float:
        paid_orders = obj.orders.filter(payment_status='PAID')
        from django.db.models import Sum
        total = paid_orders.aggregate(total=Sum('total_amount'))['total']
        return float(total) if total else 0.0

    def get_city(self, obj) -> str:
        addr = obj.addresses.first()
        if addr:
            return addr.city
        return getattr(getattr(obj, 'customer_profile', None), 'preferred_city', 'Douala')


# ============================================================================
# 5. DELIVERY ZONES & PAYMENTS SERIALIZERS
# ============================================================================

class AdminDeliveryZoneSerializer(serializers.ModelSerializer):
    city_name = serializers.CharField(required=False, allow_blank=False)

    class Meta:
        model = DeliveryZone
        fields = [
            'id',
            'city',
            'city_name',
            'name',
            'neighbourhoods',
            'delivery_fee',
            'estimated_days_min',
            'estimated_days_max',
            'is_active',
            'created_at',
        ]
        extra_kwargs = {
            'city': {'required': False},
        }

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        ret['city_name'] = instance.city.name if instance.city else ''
        return ret

    def _resolve_city(self, city_obj, city_name):
        if city_obj:
            return city_obj
        if not city_name:
            raise serializers.ValidationError({'city': "La ville ou 'city_name' est requis."})
        from apps.shipping.models import City, Region
        existing = City.objects.filter(name__iexact=city_name.strip()).first()
        if existing:
            return existing
        region_defaults = {
            'douala': ('Littoral', 'LT', True),
            'yaoundé': ('Centre', 'CE', True),
            'yaounde': ('Centre', 'CE', True),
            'buea': ('Sud-Ouest', 'SW', False),
            'limbe': ('Sud-Ouest', 'SW', False),
            'limbé': ('Sud-Ouest', 'SW', False),
            'bafoussam': ('Ouest', 'OU', False),
            'kribi': ('Sud', 'SU', False),
            'garoua': ('Nord', 'NO', False),
        }
        reg_name, reg_code, is_hub = region_defaults.get(
            city_name.strip().lower(), ('Littoral', 'LT', False)
        )
        region, _ = Region.objects.get_or_create(name=reg_name, defaults={'code': reg_code})
        city, _ = City.objects.get_or_create(
            region=region,
            name=city_name.strip(),
            defaults={'is_major_hub': is_hub},
        )
        return city

    def validate_neighbourhoods(self, value):
        if not isinstance(value, list) or len([v for v in value if str(v).strip()]) == 0:
            raise serializers.ValidationError("Veuillez configurer au moins un quartier desservi.")
        return [str(v).strip() for v in value if str(v).strip()]

    def create(self, validated_data):
        city_obj = validated_data.pop('city', None)
        city_name = validated_data.pop('city_name', None)
        validated_data['city'] = self._resolve_city(city_obj, city_name)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        city_obj = validated_data.pop('city', None)
        city_name = validated_data.pop('city_name', None)
        if city_obj or city_name:
            validated_data['city'] = self._resolve_city(city_obj, city_name)
        return super().update(instance, validated_data)


class AdminPaymentSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source='order.order_number', read_only=True)
    customer_name = serializers.CharField(source='order.customer_name', read_only=True)

    class Meta:
        model = PaymentTransaction
        fields = [
            'id',
            'transaction_reference',
            'order_number',
            'customer_name',
            'provider',
            'payment_method',
            'amount',
            'currency',
            'status',
            'customer_phone',
            'idempotency_key',
            'created_at',
        ]
        read_only_fields = fields


# ============================================================================
# 6. STORE SETTINGS & STAFF SERIALIZERS
# ============================================================================

class AdminStoreSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = StoreSettings
        exclude = ['singleton_key']
        read_only_fields = ['id', 'created_at', 'updated_at']


STAFF_ROLE_CHOICES = [
    'SUPERADMIN',
    'STORE_MANAGER',
    'INVENTORY_MANAGER',
    'ORDER_MANAGER',
    'CUSTOMER_SUPPORT',
    'FULFILLMENT_STAFF',
]


class AdminStaffSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source='get_full_name', read_only=True)
    role_display = serializers.CharField(source='get_role_display', read_only=True)
    password = serializers.CharField(write_only=True, required=False, min_length=8)

    class Meta:
        model = User
        fields = [
            'id',
            'email',
            'phone',
            'first_name',
            'last_name',
            'full_name',
            'role',
            'role_display',
            'is_active',
            'is_staff',
            'is_verified',
            'password',
            'created_at',
        ]
        read_only_fields = ['id', 'full_name', 'role_display', 'created_at']

    def validate_role(self, value):
        if value not in STAFF_ROLE_CHOICES:
            raise serializers.ValidationError("Rôle administratif invalide.")
        return value

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        if not password:
            raise serializers.ValidationError({'password': "Un mot de passe initial (min. 8 caractères) est requis."})
        role = validated_data.get('role', 'CUSTOMER_SUPPORT')
        validated_data['is_staff'] = True
        validated_data['is_verified'] = True
        if role == 'SUPERADMIN':
            validated_data['is_superuser'] = True
        user = User.objects.create_user(**validated_data, password=password)
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        role = validated_data.get('role', instance.role)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        if role == 'SUPERADMIN':
            instance.is_superuser = True
        else:
            instance.is_superuser = False
        instance.is_staff = True
        if password:
            instance.set_password(password)
        instance.save()
        return instance
