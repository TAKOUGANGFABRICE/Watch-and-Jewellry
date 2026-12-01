from django.urls import path
from .views import ValidateCouponView

app_name = 'promotions'

urlpatterns = [
    path('validate/', ValidateCouponView.as_view(), name='validate_coupon'),
]
