import uuid
from django.shortcuts import get_object_or_404
from rest_framework import views, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Cart, CartItem
from .serializers import CartSerializer
from apps.catalog.models import ProductVariant


def _get_or_create_cart(request) -> Cart:
    if request.user and request.user.is_authenticated:
        cart, _ = Cart.objects.get_or_create(user=request.user)
        session_token = request.headers.get('X-Session-Token')
        if session_token:
            guest_cart = Cart.objects.filter(session_token=session_token, user__isnull=True).first()
            if guest_cart:
                cart.merge_with_guest_cart(guest_cart)
        return cart

    session_token = request.headers.get('X-Session-Token') or str(uuid.uuid4())
    cart, _ = Cart.objects.get_or_create(session_token=session_token, user__isnull=True)
    return cart


class CartDetailView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        cart = _get_or_create_cart(request)
        return Response(CartSerializer(cart).data, status=status.HTTP_200_OK)


class CartItemAddView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        variant_id = request.data.get('variant_id')
        try:
            quantity = int(request.data.get('quantity', 1))
        except (TypeError, ValueError):
            quantity = 0

        if not variant_id or quantity < 1:
            return Response(
                {'error': "Variante invalide ou quantité inférieure à 1."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        variant = get_object_or_404(ProductVariant.objects.select_related('product', 'stock_record'), id=variant_id)
        cart = _get_or_create_cart(request)

        existing = cart.items.filter(variant=variant).first()
        requested_total = (existing.quantity if existing else 0) + quantity

        stock_record = getattr(variant, 'stock_record', None)
        avail = stock_record.quantity_available if stock_record else 0
        if avail < requested_total:
            return Response(
                {'error': f"Stock insuffisant pour {variant.product.name} ({avail} disponible(s))."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if existing:
            existing.quantity = requested_total
            existing.save(update_fields=['quantity', 'updated_at'])
        else:
            CartItem.objects.create(cart=cart, variant=variant, quantity=quantity)

        return Response(CartSerializer(cart).data, status=status.HTTP_200_OK)


class CartItemModifyView(views.APIView):
    permission_classes = [AllowAny]

    def patch(self, request, item_id):
        cart = _get_or_create_cart(request)
        item = get_object_or_404(CartItem, id=item_id, cart=cart)
        try:
            quantity = int(request.data.get('quantity', 1))
        except (TypeError, ValueError):
            quantity = 0

        if quantity <= 0:
            item.delete()
            return Response(CartSerializer(cart).data, status=status.HTTP_200_OK)

        stock_record = getattr(item.variant, 'stock_record', None)
        avail = stock_record.quantity_available if stock_record else 0
        if avail < quantity:
            return Response(
                {'error': f"Stock insuffisant ({avail} disponible(s))."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        item.quantity = quantity
        item.save(update_fields=['quantity', 'updated_at'])
        return Response(CartSerializer(cart).data, status=status.HTTP_200_OK)

    def delete(self, request, item_id):
        cart = _get_or_create_cart(request)
        item = get_object_or_404(CartItem, id=item_id, cart=cart)
        item.delete()
        return Response(CartSerializer(cart).data, status=status.HTTP_200_OK)


class CartClearView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        cart = _get_or_create_cart(request)
        cart.items.all().delete()
        return Response(CartSerializer(cart).data, status=status.HTTP_200_OK)
