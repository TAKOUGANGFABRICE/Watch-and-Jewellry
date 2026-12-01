from rest_framework import serializers
from .models import Coupon


class CouponSerializer(serializers.ModelSerializer):
    is_currently_valid = serializers.BooleanField(read_only=True)

    class Meta:
        model = Coupon
        fields = [
            'id',
            'code',
            'description',
            'discount_type',
            'discount_value',
            'start_date',
            'expiration_date',
            'minimum_order_value',
            'maximum_discount',
            'usage_limit',
            'usage_count',
            'is_active',
            'is_currently_valid',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'usage_count', 'is_currently_valid', 'created_at', 'updated_at']
