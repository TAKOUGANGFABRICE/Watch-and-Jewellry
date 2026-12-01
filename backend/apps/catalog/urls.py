from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import DepartmentViewSet, CategoryViewSet, ProductViewSet

app_name = 'catalog'

router = DefaultRouter()
router.register('departments', DepartmentViewSet, basename='departments')
router.register('categories', CategoryViewSet, basename='categories')
router.register('products', ProductViewSet, basename='products')

urlpatterns = [
    path('', include(router.urls)),
]
