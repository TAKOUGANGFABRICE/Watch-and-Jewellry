import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import Spinner from '@/components/common/Loading/Spinner';

export default function ProtectedRoute({ children, staffOnly = false, allowedRoles = null }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div style={{ padding: '80px 20px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <Spinner size="lg" />
      </div>
    );
  }

  // Not logged in
  if (!isAuthenticated) {
    const loginTarget = staffOnly ? '/admin/login' : '/login';
    return <Navigate to={loginTarget} state={{ from: location }} replace />;
  }

  // Staff-only check
  if (staffOnly) {
    const isStaff = (
      user?.is_staff ||
      user?.is_superuser ||
      ['SUPERADMIN', 'STORE_MANAGER', 'INVENTORY_MANAGER', 'ORDER_MANAGER', 'CUSTOMER_SUPPORT', 'FULFILLMENT_STAFF'].includes(user?.role)
    );

    if (!isStaff) {
      return <Navigate to="/admin/login?forbidden=1" replace />;
    }
  }

  // Specific role-based check
  if (allowedRoles && Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const hasRole = (
      user?.is_superuser ||
      user?.role === 'SUPERADMIN' ||
      allowedRoles.includes(user?.role)
    );

    if (!hasRole) {
      return (
        <div style={{ padding: '60px 20px', textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', color: 'var(--color-charcoal)', marginBottom: '12px' }}>
            Accès Non Autorisé
          </h2>
          <p style={{ color: 'var(--color-muted-grey)', fontSize: '0.92rem', marginBottom: '24px' }}>
            Votre rôle ({user?.role}) ne dispose pas des privilèges nécessaires pour accéder à ce module administratif.
          </p>
        </div>
      );
    }
  }

  return children;
}
