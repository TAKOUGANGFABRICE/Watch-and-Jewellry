import uuid
from django.db import models

class UUIDModel(models.Model):
    """Abstract model that uses UUID4 as its primary key."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    class Meta:
        abstract = True

class TimeStampedModel(models.Model):
    """Abstract model providing self-updating created_at and updated_at fields."""
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True

class BaseModel(UUIDModel, TimeStampedModel):
    """Abstract base model combining UUID primary key and timestamps."""
    class Meta:
        abstract = True


class StoreSettings(BaseModel):
    """Database-persisted singleton configuration for the Maison FARÉL storefront and operations."""
    singleton_key = models.CharField(max_length=32, unique=True, default='FAREL_DEFAULT')

    # Identity & Contact
    store_name = models.CharField(max_length=150, default='FARÉL Joaillerie & Horlogerie')
    logo_url = models.CharField(max_length=500, blank=True, default='')
    contact_details = models.TextField(
        blank=True,
        default='Showroom Privé Bonapriso — Horlogerie Suisse & Haute Joaillerie au Cameroun.',
    )
    support_phone = models.CharField(max_length=40, default='+237 690 00 00 00')
    support_email = models.EmailField(default='contact@farel.cm')
    showroom_city = models.CharField(max_length=100, default='Douala')
    showroom_address = models.CharField(
        max_length=255,
        default='Rue Tokoto, Quartier Bonapriso, Douala, Cameroun',
    )

    # Social Media Links
    social_instagram = models.URLField(max_length=300, blank=True, default='https://instagram.com/farel.maison')
    social_facebook = models.URLField(max_length=300, blank=True, default='https://facebook.com/farel.maison')
    social_whatsapp = models.CharField(max_length=100, blank=True, default='+237690000000')
    social_tiktok = models.URLField(max_length=300, blank=True, default='')

    # Currency Settings
    currency_code = models.CharField(max_length=10, default='XAF')
    currency_symbol = models.CharField(max_length=16, default='FCFA')
    currency_display_label = models.CharField(max_length=40, default='FCFA (XAF)')

    # Delivery Configuration
    free_shipping_threshold = models.DecimalField(max_digits=12, decimal_places=2, default=150000)
    default_douala_fee = models.DecimalField(max_digits=10, decimal_places=2, default=2000)
    default_yaounde_fee = models.DecimalField(max_digits=10, decimal_places=2, default=3500)
    agency_pickup_enabled = models.BooleanField(default=True)
    showroom_pickup_enabled = models.BooleanField(default=True)

    # Payment Configuration
    mtn_momo_enabled = models.BooleanField(default=True)
    orange_money_enabled = models.BooleanField(default=True)
    card_payments_enabled = models.BooleanField(default=True)
    bank_transfer_enabled = models.BooleanField(default=True)
    bank_transfer_instructions = models.TextField(
        blank=True,
        default='Virement bancaire UBA / Afriland First Bank Cameroun — Référence commande obligatoire.',
    )
    cash_on_delivery_enabled = models.BooleanField(default=True)

    # Email Notification Settings
    notification_sender_email = models.EmailField(default='concierge@farel.cm')
    admin_alert_email = models.EmailField(default='direction@farel.cm')
    send_order_confirmation_email = models.BooleanField(default=True)
    send_shipping_update_email = models.BooleanField(default=True)
    send_low_stock_alert_email = models.BooleanField(default=True)

    class Meta:
        verbose_name = 'Store Settings'
        verbose_name_plural = 'Store Settings'

    def __str__(self):
        return f"{self.store_name} Settings"

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(singleton_key='FAREL_DEFAULT')
        return obj


