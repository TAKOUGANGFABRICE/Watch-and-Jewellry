import React from 'react';
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Watch,
  FolderTree,
  Boxes,
  ShoppingCart,
  Users,
  CreditCard,
  Truck,
  Percent,
  Star,
  BarChart3,
  Settings,
  ArrowLeft,
  LogOut,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import styles from './AdminLayout.module.css';

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const getPageTitle = () => {
    const p = location.pathname;
    if (p.includes('/admin/products')) return 'Catalogue & Fiches Produits';
    if (p.includes('/admin/categories')) return 'Catégories & Départements de Luxe';
    if (p.includes('/admin/inventory')) return 'Grand Livre des Stocks & Alertes';
    if (p.includes('/admin/orders')) return 'Gestion des Commandes & Expéditions';
    if (p.includes('/admin/customers')) return 'Répertoire des Acheteurs & Profils';
    if (p.includes('/admin/payments')) return 'Registre des Paiements & Rapprochements';
    if (p.includes('/admin/delivery')) return 'Logistique & Agences Cameroun (Buca/Touristique)';
    if (p.includes('/admin/promotions')) return 'Codes Promo & Offres Privilèges';
    if (p.includes('/admin/reviews')) return 'Modération des Avis & Témoignages';
    if (p.includes('/admin/reports')) return 'Rapports Financiers & Performances (FCFA)';
    if (p.includes('/admin/settings')) return 'Configuration & Paramètres de la Boutique';
    return 'Vue d\'Ensemble & Pilotage Opérationnel';
  };

  const formatRole = (role) => {
    switch (role) {
      case 'SUPERADMIN': return 'Super Administrateur';
      case 'STORE_MANAGER': return 'Directeur de Boutique';
      case 'INVENTORY_MANAGER': return 'Gestionnaire des Stocks';
      case 'ORDER_MANAGER': return 'Responsable Commandes';
      case 'CUSTOMER_SUPPORT': return 'Service Clientèle';
      case 'FULFILLMENT_STAFF': return 'Équipe Logistique';
      default: return 'Membre de l\'Équipe';
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  const displayName = user?.full_name || user?.first_name || user?.email?.split('@')[0] || 'Administrateur';
  const displayRole = formatRole(user?.role);
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <div className={styles.adminLayout}>
      {/* 1. Left Charcoal Administration Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <Link to="/admin" style={{ textDecoration: 'none' }}>
            <span className={styles.brand}>FARÉL</span>
          </Link>
          <span className={styles.badgeAdmin}>Back-Office Pro</span>
        </div>

        <nav className={styles.nav}>
          <span className={styles.navHeading}>Pilotage Général</span>
          <NavLink
            to="/admin"
            end
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <LayoutDashboard size={18} />
            <span>1. Vue d'Ensemble</span>
          </NavLink>

          <span className={styles.navHeading}>Catalogue & Stocks</span>
          <NavLink
            to="/admin/products"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <Watch size={18} />
            <span>2. Produits</span>
          </NavLink>

          <NavLink
            to="/admin/categories"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <FolderTree size={18} />
            <span>3. Catégories</span>
          </NavLink>

          <NavLink
            to="/admin/inventory"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <Boxes size={18} />
            <span>4. Inventaire</span>
          </NavLink>

          <span className={styles.navHeading}>Ventes & Clients</span>
          <NavLink
            to="/admin/orders"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <ShoppingCart size={18} />
            <span>5. Commandes</span>
          </NavLink>

          <NavLink
            to="/admin/customers"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <Users size={18} />
            <span>6. Clients</span>
          </NavLink>

          <NavLink
            to="/admin/payments"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <CreditCard size={18} />
            <span>7. Paiements</span>
          </NavLink>

          <NavLink
            to="/admin/delivery"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <Truck size={18} />
            <span>8. Livraison</span>
          </NavLink>

          <span className={styles.navHeading}>Marketing & Qualité</span>
          <NavLink
            to="/admin/promotions"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <Percent size={18} />
            <span>9. Promotions</span>
          </NavLink>

          <NavLink
            to="/admin/reviews"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <Star size={18} />
            <span>10. Avis Clients</span>
          </NavLink>

          <span className={styles.navHeading}>Analyses & Réglages</span>
          <NavLink
            to="/admin/reports"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <BarChart3 size={18} />
            <span>11. Rapports</span>
          </NavLink>

          <NavLink
            to="/admin/settings"
            className={({ isActive }) =>
              `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
            }
          >
            <Settings size={18} />
            <span>12. Paramètres</span>
          </NavLink>
        </nav>

        {/* Sidebar Footer */}
        <div className={styles.sidebarFooter}>
          <Link to="/" className={styles.backToStore}>
            <ArrowLeft size={16} />
            <span>Boutique Publique</span>
          </Link>
          <button onClick={handleLogout} className={styles.logoutBtn} title="Se déconnecter">
            <LogOut size={16} />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* 2. Main Admin Content Area */}
      <div className={styles.mainArea}>
        <header className={styles.topBar}>
          <h1 className={styles.pageTitle}>{getPageTitle()}</h1>

          <div className={styles.staffProfile}>
            <div className={styles.staffAvatar}>{initials}</div>
            <div className={styles.staffDetails}>
              <span className={styles.staffName}>{displayName}</span>
              <span className={styles.staffRole}>{displayRole} • Cameroun</span>
            </div>
          </div>
        </header>

        <main className={styles.contentWrapper}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
