from decimal import Decimal
from rest_framework import views, status
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from .models import Coupon


class ValidateCouponView(views.APIView):
    """Public checkout endpoint to validate a promotional code against cart subtotal."""
    permission_classes = [AllowAny]

    def post(self, request):
        code = (request.data.get('code') or '').strip().upper()
        try:
            subtotal = Decimal(str(request.data.get('subtotal', '0')))
        except Exception:
            subtotal = Decimal('0')

        if not code:
            return Response({'valid': False, 'error': "Veuillez saisir un code promo."}, status=status.HTTP_400_BAD_REQUEST)

        coupon = Coupon.objects.filter(code=code).first()
        if not coupon:
            return Response({'valid': False, 'error': "Code promotionnel introuvable."}, status=status.HTTP_404_NOT_FOUND)

        valid, msg = coupon.validate_for_subtotal(subtotal)
        if not valid:
            return Response({'valid': False, 'error': msg}, status=status.HTTP_400_BAD_REQUEST)

        discount_amount = coupon.compute_discount(subtotal)
        return Response({
            'valid': True,
            'code': coupon.code,
            'discount_type': coupon.discount_type,
            'discount_value': coupon.discount_value,
            'discount_amount_fcfa': discount_amount,
            'message': f"Remise appliquée : -{int(discount_amount):,} FCFA",
        }, status=status.HTTP_200_OK)
