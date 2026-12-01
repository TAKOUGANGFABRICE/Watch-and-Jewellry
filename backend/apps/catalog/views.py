from decimal import Decimal
from django.db.models import Q, Sum
from rest_framework import viewsets, views, status
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Department, Category, Product
from .serializers import DepartmentSerializer, CategorySerializer, PublicProductSerializer


class DepartmentViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = DepartmentSerializer
    queryset = Department.objects.filter(is_active=True).order_by('name')
    lookup_field = 'slug'
    pagination_class = None


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = CategorySerializer
    lookup_field = 'slug'
    pagination_class = None

    def get_queryset(self):
        qs = Category.objects.filter(is_active=True).select_related('department').order_by('name')
        department = self.request.query_params.get('department')
        if department:
            qs = qs.filter(Q(department__slug__iexact=department) | Q(department__name__icontains=department))
        return qs


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = PublicProductSerializer
    lookup_field = 'slug'

    def get_queryset(self):
        qs = (
            Product.objects.filter(is_active=True)
            .select_related('category', 'category__department')
            .prefetch_related('images', 'variants', 'variants__stock_record', 'reviews')
        )

        params = self.request.query_params
        department = params.get('department') or params.get('department_type')
        if department and department.upper() != 'ALL':
            qs = qs.filter(department_type=department.upper())

        category = params.get('category')
        if category and category.upper() != 'ALL':
            qs = qs.filter(Q(category__slug__iexact=category) | Q(category__name__iexact=category))

        brand = params.get('brand')
        if brand and brand.upper() != 'ALL':
            qs = qs.filter(brand__iexact=brand)

        gender = params.get('gender')
        if gender and gender.upper() != 'ALL':
            qs = qs.filter(gender__iexact=gender)

        min_price = params.get('min_price')
        if min_price:
            try:
                qs = qs.filter(base_price__gte=Decimal(min_price))
            except Exception:
                pass

        max_price = params.get('max_price')
        if max_price:
            try:
                qs = qs.filter(base_price__lte=Decimal(max_price))
            except Exception:
                pass

        colour = params.get('colour') or params.get('color')
        if colour and colour.upper() != 'ALL':
            qs = qs.filter(colour__icontains=colour)

        material = params.get('material')
        if material and material.upper() != 'ALL':
            qs = qs.filter(material__icontains=material)

        in_stock = params.get('in_stock')
        if in_stock and in_stock.lower() == 'true':
            qs = qs.filter(variants__stock_record__quantity_available__gt=0).distinct()

        is_featured = params.get('is_featured')
        if is_featured and is_featured.lower() == 'true':
            qs = qs.filter(is_featured=True)

        search = params.get('search') or params.get('q')
        if search:
            qs = qs.filter(
                Q(name__icontains=search) |
                Q(brand__icontains=search) |
                Q(description__icontains=search) |
                Q(short_description__icontains=search) |
                Q(category__name__icontains=search) |
                Q(variants__sku__icontains=search)
            ).distinct()

        sort = params.get('sort', 'newest')
        if sort == 'price_asc':
            return qs.order_by('base_price', '-created_at')
        if sort == 'price_desc':
            return qs.order_by('-base_price', '-created_at')
        return qs.order_by('-is_featured', '-created_at')

    @action(detail=True, methods=['get'], url_path='related')
    def related(self, request, slug=None):
        product = self.get_object()
        qs = (
            Product.objects.filter(is_active=True, department_type=product.department_type)
            .exclude(pk=product.pk)
            .select_related('category', 'category__department')
            .prefetch_related('images', 'variants', 'variants__stock_record', 'reviews')
            .order_by('-is_featured', '-created_at')[:4]
        )
        return Response(PublicProductSerializer(qs, many=True).data, status=status.HTTP_200_OK)
