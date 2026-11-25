from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    AdminDashboardStatsView,
    AdminOrderViewSet,
    AdminProductViewSet,
    AdminCategoryViewSet,
    AdminInventoryViewSet,
    AdminCustomerViewSet,
    AdminPaymentViewSet,
    AdminImageUploadView,
    AdminReportsView,
)

app_name = 'dashboard'

router = DefaultRouter()
router.register('orders', AdminOrderViewSet, basename='admin-orders')
router.register('products', AdminProductViewSet, basename='admin-products')
router.register('categories', AdminCategoryViewSet, basename='admin-categories')
router.register('inventory', AdminInventoryViewSet, basename='admin-inventory')
router.register('customers', AdminCustomerViewSet, basename='admin-customers')
router.register('payments', AdminPaymentViewSet, basename='admin-payments')

urlpatterns = [
    path('stats/', AdminDashboardStatsView.as_view(), name='admin_stats'),
    path('upload-image/', AdminImageUploadView.as_view(), name='admin_upload_image'),
    path('reports/', AdminReportsView.as_view(), name='admin_reports'),
    path('', include(router.urls)),
]
