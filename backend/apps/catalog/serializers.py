from rest_framework import serializers
from django.db.models import Avg
from .models import Department, Category, Product, ProductVariant, ProductImage


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ['id', 'name', 'slug', 'description', 'banner_image']


class CategorySerializer(serializers.ModelSerializer):
    department_slug = serializers.CharField(source='department.slug', read_only=True)
    department_name = serializers.CharField(source='department.name', read_only=True)

    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'description', 'image', 'parent', 'department_slug', 'department_name']


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ['id', 'image', 'alt_text', 'is_primary', 'sort_order']


class PublicProductVariantSerializer(serializers.ModelSerializer):
    price = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    stock_quantity = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = ['id', 'sku', 'title', 'price', 'price_override', 'attributes', 'is_default', 'stock_quantity', 'in_stock']

    def get_stock_quantity(self, obj) -> int:
        sr = getattr(obj, 'stock_record', None)
        return sr.quantity_available if sr else 0

    def get_in_stock(self, obj) -> bool:
        sr = getattr(obj, 'stock_record', None)
        return bool(sr and sr.quantity_available > 0)


class PublicProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    category_slug = serializers.CharField(source='category.slug', read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)
    variants = PublicProductVariantSerializer(many=True, read_only=True)
    price = serializers.SerializerMethodField()
    original_price = serializers.SerializerMethodField()
    stock_quantity = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()
    default_variant_id = serializers.SerializerMethodField()
    rating = serializers.SerializerMethodField()
    review_count = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id',
            'name',
            'slug',
            'brand',
            'department_type',
            'category',
            'category_name',
            'category_slug',
            'short_description',
            'description',
            'base_price',
            'discount_price',
            'price',
            'original_price',
            'gender',
            'material',
            'colour',
            'is_featured',
            'department_specs',
            'primary_image',
            'images',
            'variants',
            'default_variant_id',
            'stock_quantity',
            'in_stock',
            'rating',
            'review_count',
            'created_at',
        ]

    def get_price(self, obj):
        return float(obj.discount_price if obj.discount_price is not None else obj.base_price)

    def get_original_price(self, obj):
        return float(obj.base_price) if obj.discount_price is not None and obj.discount_price < obj.base_price else None

    def get_default_variant_id(self, obj):
        variant = obj.variants.filter(is_default=True).first() or obj.variants.first()
        return str(variant.id) if variant else None

    def get_stock_quantity(self, obj) -> int:
        return sum(getattr(v, 'stock_record').quantity_available for v in obj.variants.all() if getattr(v, 'stock_record', None))

    def get_in_stock(self, obj) -> bool:
        return self.get_stock_quantity(obj) > 0

    def get_rating(self, obj) -> float:
        avg = obj.reviews.filter(is_approved=True).aggregate(avg=Avg('rating'))['avg']
        return round(float(avg), 1) if avg else 5.0

    def get_review_count(self, obj) -> int:
        return obj.reviews.filter(is_approved=True).count()
