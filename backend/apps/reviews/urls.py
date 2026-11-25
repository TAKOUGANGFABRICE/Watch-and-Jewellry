from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ProductReviewListCreateView, AdminReviewModerationViewSet

app_name = 'reviews'

router = DefaultRouter()
router.register('moderation', AdminReviewModerationViewSet, basename='review-moderation')

urlpatterns = [
    path('', ProductReviewListCreateView.as_view(), name='product_reviews'),
    path('', include(router.urls)),
]
