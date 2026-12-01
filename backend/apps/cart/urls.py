from django.urls import path
from .views import CartDetailView, CartItemAddView, CartItemModifyView, CartClearView

app_name = 'cart'

urlpatterns = [
    path('', CartDetailView.as_view(), name='cart_detail'),
    path('items/', CartItemAddView.as_view(), name='cart_add_item'),
    path('items/<uuid:item_id>/', CartItemModifyView.as_view(), name='cart_modify_item'),
    path('clear/', CartClearView.as_view(), name='cart_clear'),
]
