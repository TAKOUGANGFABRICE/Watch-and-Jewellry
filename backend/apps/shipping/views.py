from decimal import Decimal
from rest_framework import views, status
from rest_framework.response import Response
from rest_framework.permissions import AllowAny

from .models import City, DeliveryHub, ShippingRate, DeliveryZone
from .serializers import CitySerializer, DeliveryHubSerializer, ShippingRateSerializer


def find_matching_delivery_zone(city_name: str, neighborhood: str = ''):
    """
    Matches an active DeliveryZone for the given city and optional neighborhood.
    Does not assume unconfigured neighborhoods are deliverable.
    """
    active_zones = DeliveryZone.objects.filter(
        is_active=True,
        city__name__iexact=city_name.strip(),
    ).select_related('city')

    if not active_zones.exists():
        return None

    if not neighborhood:
        return active_zones.first()

    neigh_lower = neighborhood.strip().lower()
    for zone in active_zones:
        configured = [str(n).strip().lower() for n in (zone.neighbourhoods or [])]
        if neigh_lower in configured:
            return zone
    return None


class ShippingOptionsView(views.APIView):
    """
    Returns available Cameroon delivery options, configured delivery zones, pickup hubs, and rate tiers.
    """
    permission_classes = [AllowAny]

    def get(self, request):
        cities = City.objects.all().select_related('region')
        hubs = DeliveryHub.objects.filter(is_active=True).select_related('city')
        zones = DeliveryZone.objects.filter(is_active=True).select_related('city')

        cities_data = CitySerializer(cities, many=True).data if cities.exists() else [
            {'id': 'douala', 'name': 'Douala', 'region_name': 'Littoral', 'is_major_hub': True},
            {'id': 'yaounde', 'name': 'Yaoundé', 'region_name': 'Centre', 'is_major_hub': True},
            {'id': 'buea', 'name': 'Buea', 'region_name': 'Sud-Ouest', 'is_major_hub': False},
        ]

        zones_data = [
            {
                'id': str(z.id),
                'city_name': z.city.name,
                'name': z.name,
                'neighbourhoods': z.neighbourhoods or [],
                'delivery_fee': z.delivery_fee,
                'estimated_days_min': z.estimated_days_min,
                'estimated_days_max': z.estimated_days_max,
            }
            for z in zones
        ]

        delivery_methods = [
            {
                'code': 'DOORSTEP_EXPRESS',
                'name': 'Livraison Express à Domicile',
                'description': 'Livraison sécurisée avec remise en mains propres contre signature et code SMS.',
                'estimated_delivery': '24h - 48h (Douala / Yaoundé)',
                'base_fee': 2000,
                'free_threshold': 150000,
            },
            {
                'code': 'AGENCY_PICKUP',
                'name': 'Retrait en Agence de Transport',
                'description': 'Colis scellé disponible en agence VIP (Touristique Express, Buca Voyages, Finexs).',
                'estimated_delivery': '24h - 72h selon la région',
                'base_fee': 1500,
                'free_threshold': 150000,
            },
            {
                'code': 'SHOWROOM_COLLECTION',
                'name': 'Retrait Privilège en Showroom FARÉL',
                'description': 'Accueil champagne et essayage personnalisé dans notre boutique à Douala Bonapriso.',
                'estimated_delivery': 'Disponible sous 2h',
                'base_fee': 0,
                'free_threshold': 0,
            },
        ]

        pickup_agencies = DeliveryHubSerializer(hubs, many=True).data if hubs.exists() else [
            {'agency_name': 'Touristique Express VIP', 'city_name': 'Yaoundé', 'branch_name': 'Agence Mvan', 'address_details': 'Face Total Mvan, Guichet Colis VIP', 'contact_phone': '+237 699 00 11 22'},
            {'agency_name': 'Buca Voyages VIP', 'city_name': 'Yaoundé', 'branch_name': 'Agence Mvan', 'address_details': 'Gare routière Mvan VIP', 'contact_phone': '+237 677 33 44 55'},
            {'agency_name': 'Finexs Voyages VIP', 'city_name': 'Douala', 'branch_name': 'Agence Akwa', 'address_details': 'Boulevard de la Liberté Akwa', 'contact_phone': '+237 690 55 66 77'},
            {'agency_name': 'FARÉL Showroom Boutique', 'city_name': 'Douala', 'branch_name': 'Maison FARÉL Bonapriso', 'address_details': 'Rue Tokoto, Bonapriso Douala', 'contact_phone': '+237 690 12 34 56'},
        ]

        return Response(
            {
                'cities': cities_data,
                'delivery_zones': zones_data,
                'delivery_methods': delivery_methods,
                'pickup_agencies': pickup_agencies,
                'free_shipping_threshold': 150000,
                'currency': 'FCFA',
            },
            status=status.HTTP_200_OK,
        )


class CalculateShippingFeeView(views.APIView):
    """Calculates shipping fee for given city, neighborhood, delivery method and cart subtotal."""
    permission_classes = [AllowAny]

    def post(self, request):
        city = request.data.get('city', 'Douala')
        neighborhood = request.data.get('neighborhood', '')
        method = request.data.get('delivery_method', 'DOORSTEP_EXPRESS')
        subtotal = Decimal(str(request.data.get('subtotal', 0)))

        has_configured_zones = DeliveryZone.objects.filter(is_active=True).exists()
        matched_zone = None
        if method == 'DOORSTEP_EXPRESS' and has_configured_zones and neighborhood:
            matched_zone = find_matching_delivery_zone(city, neighborhood)
            if not matched_zone:
                return Response(
                    {
                        'is_deliverable': False,
                        'error': (
                            f"La zone '{neighborhood}' à {city} n'est pas encore configurée pour la livraison à domicile. "
                            "Veuillez sélectionner un quartier desservi ou opter pour le retrait en agence/showroom."
                        ),
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        if method == 'SHOWROOM_COLLECTION':
            fee = Decimal('0')
            reason = "Retrait en boutique offert."
        elif subtotal >= Decimal('150000'):
            fee = Decimal('0')
            reason = "Livraison offerte dès 150 000 FCFA d'achats."
        elif matched_zone:
            fee = matched_zone.delivery_fee
            reason = f"Tarif configuré — {matched_zone.name}."
        else:
            city_lower = city.lower().strip()
            if 'douala' in city_lower:
                fee = Decimal('1500') if method == 'AGENCY_PICKUP' else Decimal('2000')
                reason = "Tarif standard Douala."
            elif 'yaound' in city_lower:
                fee = Decimal('2000') if method == 'AGENCY_PICKUP' else Decimal('3000')
                reason = "Tarif express Yaoundé."
            else:
                fee = Decimal('2500') if method == 'AGENCY_PICKUP' else Decimal('3500')
                reason = "Expédition interurbaine sécurisée."

        return Response({
            'is_deliverable': True,
            'city': city,
            'neighborhood': neighborhood,
            'zone_name': matched_zone.name if matched_zone else None,
            'delivery_method': method,
            'subtotal': subtotal,
            'shipping_fee': fee,
            'is_free': fee == 0,
            'reason': reason,
            'currency': 'FCFA',
        }, status=status.HTTP_200_OK)
