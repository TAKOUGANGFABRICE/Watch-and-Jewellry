from rest_framework import serializers
from .models import Review, ReviewImage
from apps.orders.models import Order


class ReviewSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    customer_name = serializers.CharField(source='author_name', read_only=True)
    responded_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = [
            'id',
            'product',
            'product_name',
            'author_name',
            'customer_name',
            'rating',
            'title',
            'comment',
            'is_verified_purchase',
            'is_approved',
            'admin_response',
            'responded_by_name',
            'responded_at',
            'created_at',
        ]
        read_only_fields = [
            'id',
            'is_verified_purchase',
            'is_approved',
            'responded_by_name',
            'responded_at',
            'created_at',
        ]

    def get_responded_by_name(self, obj) -> str:
        if obj.responded_by:
            return obj.responded_by.get_full_name() or obj.responded_by.email or 'Maison FARÉL'
        return ''


class ReviewCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = [
            'product',
            'author_name',
            'rating',
            'title',
            'comment',
        ]

    def create(self, validated_data):
        user = self.context['request'].user if self.context['request'].user.is_authenticated else None
        product = validated_data['product']

        is_verified = False
        if user:
            # Check if user purchased this product in a paid order
            is_verified = Order.objects.filter(
                user=user,
                payment_status='PAID',
                items__product_name__icontains=product.name
            ).exists()

        return Review.objects.create(
            user=user,
            is_verified_purchase=is_verified,
            is_approved=True,  # Auto-approved or moderation flag
            **validated_data
        )
