from decimal import Decimal
from django.db import models
from django.utils import timezone
from apps.core.models import BaseModel


class Coupon(BaseModel):
    """Promotional discount coupon persisted for checkout and admin management."""

    DISCOUNT_TYPE_CHOICES = (
        ('PERCENTAGE', 'Pourcentage (%)'),
        ('FIXED_AMOUNT', 'Montant Fixe (FCFA)'),
    )

    code = models.CharField(max_length=50, unique=True, db_index=True)
    description = models.CharField(max_length=255, blank=True)
    discount_type = models.CharField(
        max_length=20,
        choices=DISCOUNT_TYPE_CHOICES,
        default='PERCENTAGE',
    )
    discount_value = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Percentage (e.g. 10) or fixed FCFA amount (e.g. 25000)",
    )
    start_date = models.DateTimeField(default=timezone.now)
    expiration_date = models.DateTimeField(null=True, blank=True)
    minimum_order_value = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal('0.00'),
        help_text="Minimum cart subtotal in FCFA required to apply coupon",
    )
    maximum_discount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        help_text="Optional maximum FCFA discount cap (mainly for percentage coupons)",
    )
    usage_limit = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Maximum total uses across all orders (blank = unlimited)",
    )
    usage_count = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        verbose_name = 'Coupon'
        verbose_name_plural = 'Coupons'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.code} ({self.discount_value} {self.discount_type})"

    def save(self, *args, **kwargs):
        if self.code:
            self.code = self.code.strip().upper()
        super().save(*args, **kwargs)

    @property
    def is_currently_valid(self) -> bool:
        if not self.is_active:
            return False
        now = timezone.now()
        if self.start_date and now < self.start_date:
            return False
        if self.expiration_date and now > self.expiration_date:
            return False
        if self.usage_limit is not None and self.usage_count >= self.usage_limit:
            return False
        return True

    def validate_for_subtotal(self, subtotal: Decimal) -> tuple[bool, str]:
        if not self.is_active:
            return False, "Ce code promotionnel est désactivé."
        now = timezone.now()
        if self.start_date and now < self.start_date:
            return False, "Cette promotion n'a pas encore débuté."
        if self.expiration_date and now > self.expiration_date:
            return False, "Ce code promotionnel a expiré."
        if self.usage_limit is not None and self.usage_count >= self.usage_limit:
            return False, "La limite d'utilisation de ce code a été atteinte."
        if subtotal < self.minimum_order_value:
            return False, f"Montant minimum de commande requis : {int(self.minimum_order_value):,} FCFA."
        return True, "Code valide."

    def compute_discount(self, subtotal: Decimal) -> Decimal:
        valid, _ = self.validate_for_subtotal(subtotal)
        if not valid or subtotal <= Decimal('0'):
            return Decimal('0.00')

        if self.discount_type == 'PERCENTAGE':
            discount = (subtotal * self.discount_value) / Decimal('100')
            if self.maximum_discount is not None and self.maximum_discount > Decimal('0'):
                discount = min(discount, self.maximum_discount)
        else:
            discount = self.discount_value

        return min(discount, subtotal).quantize(Decimal('0.01'))
