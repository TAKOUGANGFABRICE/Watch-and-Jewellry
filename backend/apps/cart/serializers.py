from decimal import Decimal
from rest_framework import serializers
from .models import Cart, CartItem


class CartItemSerializer(serializers.ModelSerializer):
    variant_id = serializers.UUIDField(source='variant.id', read_only=True)
    sku = serializers.CharField(source='variant.sku', read_only=True)
    variant_title = serializers.CharField(source='variant.title', read_only=True)
    product_id = serializers.UUIDField(source='variant.product.id', read_only=True)
    product_name = serializers.CharField(source='variant.product.name', read_only=True)
    product_slug = serializers.CharField(source='variant.product.slug', read_only=True)
    brand = serializers.CharField(source='variant.product.brand', read_only=True)
    unit_price = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    total_price = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = CartItem
        fields = [
            'id',
            'variant_id',
            'sku',
            'variant_title',
            'product_id',
            'product_name',
            'product_slug',
            'brand',
            'quantity',
            'unit_price',
            'total_price',
        ]


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total_items = serializers.IntegerField(read_only=True)
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    free_shipping_threshold = serializers.SerializerMethodField()
    is_free_shipping = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = [
            'id',
            'session_token',
            'items',
            'total_items',
            'subtotal',
            'free_shipping_threshold',
            'is_free_shipping',
        ]

    def get_free_shipping_threshold(self, obj) -> Decimal:
        return Decimal('150000.00')

    def get_is_free_shipping(self, obj) -> bool:
        return Decimal(str(obj.subtotal or 0)) >= Decimal('150000.00')
