from decimal import Decimal
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status

from apps.accounts.models import User
from apps.catalog.models import Department, Category, Product
from apps.reviews.models import Review


class ReviewsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.customer = User.objects.create_user(
            email="marie.claire@farel.cm",
            phone="+237691234567",
            password="MariePassword2026!",
            first_name="Marie-Claire",
        )
        self.manager = User.objects.create_user(
            email="admin.review@farel.cm",
            phone="+237692234567",
            password="AdminPassword2026!",
            role="STORE_MANAGER",
            is_staff=True,
        )

        self.dept = Department.objects.create(name="Joaillerie", slug="joaillerie")
        self.cat = Category.objects.create(department=self.dept, name="Bagues", slug="bagues")
        self.product = Product.objects.create(
            category=self.cat,
            department_type="JEWELLERY",
            brand="FARÉL Privilège",
            name="Solitaire Diamant 1 Carat",
            slug="solitaire-diamant-1ct",
            base_price=Decimal('850000'),
        )

    def test_submit_and_list_reviews(self):
        self.client.force_authenticate(user=self.customer)
        payload = {
            'product': str(self.product.id),
            'author_name': "Marie-Claire",
            'rating': 5,
            'title': "Splendide création",
            'comment': "L'éclat du diamant et la finition de l'écrin FARÉL sont absolument remarquables.",
        }
        create_res = self.client.post('/api/v1/reviews/', payload, format='json')
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)

        # Public list
        list_res = self.client.get(f'/api/v1/reviews/?product_id={self.product.id}')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data), 1)
        self.assertEqual(list_res.data[0]['rating'], 5)

    def test_review_moderation(self):
        review = Review.objects.create(
            product=self.product,
            author_name="Visiteur Anonyme",
            rating=1,
            title="Spam",
            comment="Contenu inapproprié",
            is_approved=True,
        )

        # Regular customer cannot moderate
        self.client.force_authenticate(user=self.customer)
        reject_res = self.client.post(f'/api/v1/reviews/moderation/{review.id}/reject/')
        self.assertEqual(reject_res.status_code, status.HTTP_403_FORBIDDEN)

        # Store manager moderates
        self.client.force_authenticate(user=self.manager)
        reject_res = self.client.post(f'/api/v1/reviews/moderation/{review.id}/reject/')
        self.assertEqual(reject_res.status_code, status.HTTP_200_OK)

        review.refresh_from_db()
        self.assertFalse(review.is_approved)
