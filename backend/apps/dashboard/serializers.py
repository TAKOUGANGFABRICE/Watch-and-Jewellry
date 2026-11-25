from decimal import Decimal
from rest_framework import serializers
from apps.orders.models import Order, OrderItem, OrderAddress, OrderStatusHistory
from apps.inventory.models import StockRecord, StockMovementLog
from apps.catalog.models import Product, ProductVariant, ProductImage, Category, Department
from apps.accounts.models import User
from apps.payments.models import PaymentTransaction


class AdminOrderUpdateStatusSerializer(serializers.Serializer):
    fulfillment_status = serializers.ChoiceField(choices=Order.FULFILLMENT_STATUS_CHOICES)
    comment = serializers.CharField(required=False, allow_blank=True)


class AdminInventoryAdjustSerializer(serializers.Serializer):
    quantity_change = serializers.IntegerField(required=True)
    reason = serializers.CharField(max_length=255, default="Ajustement manuel inventaire")


class AdminStockRecordSerializer(serializers.ModelSerializer):
    variant_sku = serializers.CharField(source='variant.sku', read_only=True)
    variant_title = serializers.CharField(source='variant.title', read_only=True)
    product_name = serializers.CharField(source='variant.product.name', read_only=True)
    brand = serializers.CharField(source='variant.product.brand', read_only=True)
    department = serializers.CharField(source='variant.product.department_type', read_only=True)
    is_low_stock = serializers.BooleanField(read_only=True)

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
            'low_stock_threshold',
            'is_low_stock',
            'updated_at',
        ]


class AdminProductVariantSerializer(serializers.ModelSerializer):
    quantity_available = serializers.IntegerField(source='stock_record.quantity_available', read_only=True)
    quantity_reserved = serializers.IntegerField(source='stock_record.quantity_reserved', read_only=True)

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
        ]


class AdminProductSerializer(serializers.ModelSerializer):
    variants = AdminProductVariantSerializer(many=True, read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    department_name = serializers.CharField(source='category.department.name', read_only=True)
    primary_image_url = serializers.CharField(source='primary_image', read_only=True)

    # Optional fields for auto-generating initial variant and stock on creation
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

        # Create default variant if SKU was provided
        sku = initial_sku or f"{product.brand[:3].upper()}-{product.id:04d}"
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


class AdminCustomerSerializer(serializers.ModelSerializer):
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
