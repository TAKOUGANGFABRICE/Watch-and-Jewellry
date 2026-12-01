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
    AdminDeliveryZoneViewSet,
    AdminShipmentViewSet,
    AdminCouponViewSet,
    AdminStaffViewSet,
    AdminImageUploadView,
    AdminReportsView,
    AdminReportExportView,
    AdminStoreSettingsView,
)

app_name = 'dashboard'

router = DefaultRouter()
router.register('orders', AdminOrderViewSet, basename='admin-orders')
router.register('products', AdminProductViewSet, basename='admin-products')
router.register('categories', AdminCategoryViewSet, basename='admin-categories')
router.register('inventory', AdminInventoryViewSet, basename='admin-inventory')
router.register('customers', AdminCustomerViewSet, basename='admin-customers')
router.register('payments', AdminPaymentViewSet, basename='admin-payments')
router.register('delivery-zones', AdminDeliveryZoneViewSet, basename='admin-delivery-zones')
router.register('shipments', AdminShipmentViewSet, basename='admin-shipments')
router.register('promotions', AdminCouponViewSet, basename='admin-promotions')
router.register('staff', AdminStaffViewSet, basename='admin-staff')

urlpatterns = [
    path('stats/', AdminDashboardStatsView.as_view(), name='admin_stats'),
    path('upload-image/', AdminImageUploadView.as_view(), name='admin_upload_image'),
    path('reports/', AdminReportsView.as_view(), name='admin_reports'),
    path('reports/export/', AdminReportExportView.as_view(), name='admin_reports_export'),
    path('settings/', AdminStoreSettingsView.as_view(), name='admin_settings'),
    path('', include(router.urls)),
]
