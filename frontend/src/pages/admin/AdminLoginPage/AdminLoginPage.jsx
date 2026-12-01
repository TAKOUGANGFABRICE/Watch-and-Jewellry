import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import Button from '@/components/common/Button/Button';
import styles from './AdminLoginPage.module.css';

export default function AdminLoginPage() {
  const [identifier, setIdentifier] = useState('admin@farel.cm');
  const [password, setPassword] = useState('Farel@2026!');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // If already logged in as staff, redirect to admin
    if (isAuthenticated && user) {
      const isStaff = user.is_staff || user.is_superuser || [
        'SUPERADMIN', 'STORE_MANAGER', 'INVENTORY_MANAGER', 'ORDER_MANAGER', 'CUSTOMER_SUPPORT', 'FULFILLMENT_STAFF'
      ].includes(user.role);

      if (isStaff) {
        const from = location.state?.from?.pathname || '/admin';
        navigate(from, { replace: true });
      }
    }

    // Check URL query for forbidden flag
    const params = new URLSearchParams(location.search);
    if (params.get('forbidden')) {
      setError("Accès restreint : votre compte client ne dispose pas des privilèges administrateur.");
    }
  }, [isAuthenticated, user, navigate, location]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await login(identifier, password);
      const loggedUser = res.user;

      const isStaff = loggedUser.is_staff || loggedUser.is_superuser || [
        'SUPERADMIN', 'STORE_MANAGER', 'INVENTORY_MANAGER', 'ORDER_MANAGER', 'CUSTOMER_SUPPORT', 'FULFILLMENT_STAFF'
      ].includes(loggedUser.role);

      if (!isStaff) {
        setError("Ce compte est un profil client standard. Veuillez utiliser vos identifiants administrateur FARÉL.");
        return;
      }

      const from = location.state?.from?.pathname || '/admin';
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        err.response?.data?.error ||
        "Identifiants incorrects ou compte non autorisé."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.loginContainer}>
      <div className={styles.loginCard}>
        <div className={styles.brandHeader}>
          <h1 className={styles.brandTitle}>FARÉL</h1>
          <div className={styles.brandSubtitle}>Administration Centrale</div>
          <p className={styles.loginDesc}>
            Portail de gestion sécurisé pour l'horlogerie et la joaillerie
          </p>
        </div>

        {error && (
          <div className={`${styles.alertBox} ${styles.errorAlert}`}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Identifiant Professionnel</label>
            <input
              type="text"
              className={styles.formInput}
              placeholder="admin@farel.cm ou téléphone"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Mot de Passe Sécurisé</label>
            <input
              type="password"
              className={styles.formInput}
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div style={{ marginTop: '8px' }}>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={loading}
            >
              {loading ? 'Authentification en cours...' : 'Accéder au Back-Office'}
            </Button>
          </div>
        </form>

        <div className={styles.footer}>
          <Link to="/" className={styles.footerLink}>
            ← Retour à la boutique publique
          </Link>
        </div>
      </div>
    </div>
  );
}
