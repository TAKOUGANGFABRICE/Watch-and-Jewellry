from rest_framework import permissions

STAFF_ROLES = [
    'SUPERADMIN',
    'STORE_MANAGER',
    'INVENTORY_MANAGER',
    'ORDER_MANAGER',
    'CUSTOMER_SUPPORT',
    'FULFILLMENT_STAFF',
]


class IsAdminOrStaffUser(permissions.BasePermission):
    """
    Grants access only to authenticated staff users with an administrative role.
    """
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return (
            user.role in STAFF_ROLES or
            user.is_staff or
            user.is_superuser
        )


class CanManageProducts(permissions.BasePermission):
    """SuperAdmin, Store Manager and Inventory Manager can manage products."""
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.role == 'SUPERADMIN':
            return True
        if request.method in permissions.SAFE_METHODS:
            return user.role in STAFF_ROLES
        return user.role in ['STORE_MANAGER', 'INVENTORY_MANAGER']


class CanManageCategories(permissions.BasePermission):
    """SuperAdmin and Store Manager can manage catalog categories."""
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.role == 'SUPERADMIN':
            return True
        if request.method in permissions.SAFE_METHODS:
            return user.role in STAFF_ROLES
        return user.role == 'STORE_MANAGER'


class CanManageInventory(permissions.BasePermission):
    """SuperAdmin, Store Manager and Inventory Manager can adjust stock."""
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.role == 'SUPERADMIN':
            return True
        if request.method in permissions.SAFE_METHODS:
            return user.role in STAFF_ROLES
        return user.role in ['STORE_MANAGER', 'INVENTORY_MANAGER']


class CanManageOrders(permissions.BasePermission):
    """SuperAdmin, Store Manager, Order Manager and Logistics staff can update orders."""
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.role == 'SUPERADMIN':
            return True
        if request.method in permissions.SAFE_METHODS:
            return user.role in STAFF_ROLES
        return user.role in ['STORE_MANAGER', 'ORDER_MANAGER', 'FULFILLMENT_STAFF']


class CanManageCustomers(permissions.BasePermission):
    """SuperAdmin, Store Manager and Support staff can view customers."""
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.role == 'SUPERADMIN':
            return True
        return user.role in ['STORE_MANAGER', 'CUSTOMER_SUPPORT', 'ORDER_MANAGER']


class CanManagePayments(permissions.BasePermission):
    """SuperAdmin, Store Manager and Order Manager can manage payment transactions."""
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.role == 'SUPERADMIN':
            return True
        return user.role in ['STORE_MANAGER', 'ORDER_MANAGER']


class CanViewReports(permissions.BasePermission):
    """SuperAdmin and Store Manager can view financial analytics and reports."""
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return (
            user.is_superuser or
            user.role in ['SUPERADMIN', 'STORE_MANAGER']
        )


class CanManagePromotions(permissions.BasePermission):
    """SuperAdmin, Store Manager and Order Manager can manage coupons & promotions."""
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.role == 'SUPERADMIN':
            return True
        if request.method in permissions.SAFE_METHODS:
            return user.role in STAFF_ROLES
        return user.role in ['STORE_MANAGER', 'ORDER_MANAGER']


class CanManageSettingsAndStaff(permissions.BasePermission):
    """SuperAdmin and Store Manager can configure store settings; SuperAdmin controls staff roles."""
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser or user.role == 'SUPERADMIN':
            return True
        if request.method in permissions.SAFE_METHODS:
            return user.role in ['STORE_MANAGER']
        # Store Manager can update store settings, while staff role mutations are restricted in viewset
        return user.role == 'STORE_MANAGER'
