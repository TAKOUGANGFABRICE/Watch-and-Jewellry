from rest_framework import views, viewsets, status
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.decorators import action

from .models import Review
from .serializers import ReviewSerializer, ReviewCreateSerializer
from apps.dashboard.permissions import IsAdminOrStaffUser


class ProductReviewListCreateView(views.APIView):
    """
    Public API: List approved reviews for a product or submit a new customer testimonial.
    """
    permission_classes = [AllowAny]

    def get(self, request):
        product_id = request.query_params.get('product_id')
        qs = Review.objects.filter(is_approved=True)
        if product_id:
            qs = qs.filter(product_id=product_id)
        return Response(ReviewSerializer(qs[:20], many=True).data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = ReviewCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        review = serializer.save()
        return Response(
            {
                'message': "Votre avis a été enregistré avec succès.",
                'review': ReviewSerializer(review).data,
            },
            status=status.HTTP_201_CREATED,
        )


class AdminReviewModerationViewSet(viewsets.ModelViewSet):
    """
    Staff review moderation queue.
    """
    permission_classes = [IsAdminOrStaffUser]
    serializer_class = ReviewSerializer
    queryset = Review.objects.all().select_related('product', 'user').order_by('-created_at')

    @action(detail=True, methods=['post'], url_path='approve')
    def approve(self, request, pk=None):
        review = self.get_object()
        review.is_approved = True
        review.save(update_fields=['is_approved', 'updated_at'])
        return Response({'message': "Avis approuvé et publié.", 'review': ReviewSerializer(review).data})

    @action(detail=True, methods=['post'], url_path='reject')
    def reject(self, request, pk=None):
        review = self.get_object()
        review.is_approved = False
        review.save(update_fields=['is_approved', 'updated_at'])
        return Response({'message': "Avis rejeté / masqué.", 'review': ReviewSerializer(review).data})
