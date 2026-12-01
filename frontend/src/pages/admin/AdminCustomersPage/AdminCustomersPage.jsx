import React, { useState, useEffect } from 'react';
import { formatFCFA } from '@/utils/currency';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Customer Detail Modal
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const data = await adminService.getCustomers({ search: searchTerm || undefined });
      const list = Array.isArray(data) ? data : (data.results || []);
      setCustomers(list);
    } catch (err) {
      console.warn("Could not fetch customers from backend:", err);
      setCustomers([
        {
          id: 1,
          full_name: 'Christian Mbida',
          email: 'customer@farel.cm',
          phone: '+237 677 33 44 55',
          city: 'Yaoundé',
          orders_count: 3,
          total_spent_fcfa: 2450000,
          created_at: '2026-10-14T10:00:00Z',
          is_active: true,
        },
        {
          id: 2,
          full_name: 'Samuel Eto',
          email: 'samuel.eto@farel.cm',
          phone: '+237 690 12 34 56',
          city: 'Douala',
          orders_count: 5,
          total_spent_fcfa: 4980000,
          created_at: '2026-09-02T15:30:00Z',
          is_active: true,
        },
        {
          id: 3,
          full_name: 'Nadine Fotso',
          email: 'nadine.fotso@farel.cm',
          phone: '+237 699 88 77 66',
          city: 'Bafoussam',
          orders_count: 2,
          total_spent_fcfa: 1850000,
          created_at: '2026-11-01T12:00:00Z',
          is_active: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchCustomers();
  };

  const showToast = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 4500);
  };

  const openCustomerModal = async (customerId) => {
    setLoadingDetail(true);
    try {
      const data = await adminService.getCustomerDetail(customerId);
      setSelectedCustomer(data);
    } catch (err) {
      console.warn("Could not load customer detail:", err);
      const found = customers.find(c => c.id === customerId);
      setSelectedCustomer(found || { id: customerId });
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeCustomerModal = () => {
    setSelectedCustomer(null);
  };

  const handleToggleStatus = async (customer) => {
    if (!customer) return;
    const actionLabel = customer.is_active ? "suspendre" : "réactiver";
    if (!window.confirm(`Confirmez-vous vouloir ${actionLabel} le compte de ${customer.full_name || customer.email} ?`)) {
      return;
    }

    setIsTogglingStatus(true);
    try {
      const res = await adminService.toggleCustomerStatus(customer.id);
      showToast(res.message || `Statut du compte mis à jour avec succès.`);
      
      // Update local state
      const updatedIsActive = res.is_active !== undefined ? res.is_active : !customer.is_active;
      setCustomers(prev => prev.map(c => c.id === customer.id ? { ...c, is_active: updatedIsActive } : c));
      if (selectedCustomer && selectedCustomer.id === customer.id) {
        setSelectedCustomer(prev => ({ ...prev, is_active: updatedIsActive }));
      }
    } catch (err) {
      alert("Erreur lors de la mise à jour du statut: " + (err.response?.data?.error || err.message));
    } finally {
      setIsTogglingStatus(false);
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Répertoire des Acheteurs & Profils Clients</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Gestion des comptes clients, adresses enregistrées au Cameroun, historique des achats et statut d'accès.
          </p>
        </div>
      </div>

      {feedbackMsg && (
        <div style={{ padding: '12px 16px', background: 'rgba(46, 125, 50, 0.1)', color: 'var(--color-success)', marginBottom: '16px', borderRadius: '4px', fontWeight: 600 }}>
          ✓ {feedbackMsg}
        </div>
      )}

      <div className={styles.toolbar}>
        <form onSubmit={handleSearchSubmit} className={styles.searchBox}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Rechercher nom, email, téléphone WhatsApp..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Button type="submit" variant="ghost" size="sm">Filtrer</Button>
        </form>
      </div>

      {loading ? (
        <div style={{ padding: '60px 0', display: 'flex', justifyContent: 'center' }}>
          <Spinner size="lg" />
        </div>
      ) : customers.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
          Aucun profil client trouvé.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Client</th>
              <th>Téléphone WhatsApp</th>
              <th>Email</th>
              <th>Ville</th>
              <th>Commandes Passées</th>
              <th>Cumul Dépensé (FCFA)</th>
              <th>Date d'Inscription</th>
              <th>Statut</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td style={{ fontWeight: 600 }}>
                  {c.full_name || 'Client FARÉL'}
                  {c.role && c.role !== 'CUSTOMER' && (
                    <span style={{ marginLeft: '6px', fontSize: '0.7rem', padding: '2px 6px', background: '#E3F2FD', color: '#1565C0', borderRadius: '3px' }}>
                      Staff ({c.role})
                    </span>
                  )}
                </td>
                <td>{c.phone || '—'}</td>
                <td style={{ color: 'var(--color-muted-grey)' }}>{c.email || '—'}</td>
                <td>{c.city || 'Douala'}</td>
                <td>
                  <span className={`${styles.statusBadge} ${styles.paidBadge}`}>
                    {c.orders_count || 0} commande(s)
                  </span>
                </td>
                <td style={{ fontWeight: 700, color: 'var(--color-charcoal)' }}>
                  {formatFCFA(c.total_spent_fcfa || 0)}
                </td>
                <td style={{ fontSize: '0.82rem' }}>
                  {c.created_at ? new Date(c.created_at).toLocaleDateString('fr-FR') : '—'}
                </td>
                <td>
                  <span className={`${styles.statusBadge} ${c.is_active ? styles.paidBadge : styles.dangerBadge}`}>
                    {c.is_active ? 'Actif' : 'Suspendu'}
                  </span>
                </td>
                <td style={{ textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openCustomerModal(c.id)}
                      title="Consulter le dossier client complet"
                    >
                      Dossier
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleToggleStatus(c)}
                      style={{ color: c.is_active ? '#C62828' : '#2E7D32' }}
                      title={c.is_active ? "Bloquer l'accès au compte" : "Réactiver l'accès"}
                    >
                      {c.is_active ? 'Suspendre' : 'Réactiver'}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Customer Detail Dossier Modal */}
      {selectedCustomer && (
        <div className={styles.modalOverlay} onClick={closeCustomerModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '780px' }}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalTitle}>Dossier Client — {selectedCustomer.full_name}</h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-muted-grey)' }}>
                  Membre depuis le {new Date(selectedCustomer.created_at).toLocaleDateString('fr-FR')} • ID: #{selectedCustomer.id}
                </span>
              </div>
              <button className={styles.closeBtn} onClick={closeCustomerModal}>×</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '16px' }}>
              {/* Account summary */}
              <div style={{ background: '#F9F9F9', padding: '14px', borderRadius: '4px' }}>
                <h4 style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: '8px', color: 'var(--color-charcoal)' }}>
                  👤 Informations Personnelles
                </h4>
                <div style={{ fontSize: '0.85rem' }}><strong>Email :</strong> {selectedCustomer.email || 'Non renseigné'}</div>
                <div style={{ fontSize: '0.85rem', marginTop: '4px' }}><strong>Téléphone WhatsApp :</strong> {selectedCustomer.phone || 'Non renseigné'}</div>
                <div style={{ fontSize: '0.85rem', marginTop: '4px' }}><strong>Ville de prédilection :</strong> {selectedCustomer.city || 'Douala'}</div>
                <div style={{ fontSize: '0.85rem', marginTop: '4px' }}>
                  <strong>Statut du Compte :</strong>{' '}
                  <span className={`${styles.statusBadge} ${selectedCustomer.is_active ? styles.paidBadge : styles.dangerBadge}`}>
                    {selectedCustomer.is_active ? 'Actif' : 'Suspendu / Bloqué'}
                  </span>
                </div>
              </div>

              {/* Purchasing KPIs */}
              <div style={{ background: '#F9F9F9', padding: '14px', borderRadius: '4px' }}>
                <h4 style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: '8px', color: 'var(--color-charcoal)' }}>
                  💎 Données Commerciales & Fidélité
                </h4>
                <div style={{ fontSize: '0.85rem' }}>
                  <strong>Volume de Commandes :</strong> {selectedCustomer.orders_count || 0} commande(s)
                </div>
                <div style={{ fontSize: '0.85rem', marginTop: '4px' }}>
                  <strong>Cumul d'Achats Payés :</strong>{' '}
                  <strong style={{ color: 'var(--color-gold)', fontSize: '1rem' }}>
                    {formatFCFA(selectedCustomer.total_spent_fcfa || 0)}
                  </strong>
                </div>
                <div style={{ marginTop: '12px' }}>
                  <Button
                    variant={selectedCustomer.is_active ? "outline" : "primary"}
                    size="sm"
                    onClick={() => handleToggleStatus(selectedCustomer)}
                    disabled={isTogglingStatus}
                    style={{ color: selectedCustomer.is_active ? '#C62828' : '#FFF', borderColor: selectedCustomer.is_active ? '#C62828' : undefined }}
                  >
                    {selectedCustomer.is_active ? '⚠️ Suspendre ce Compte Client' : '✓ Réactiver le Compte Client'}
                  </Button>
                </div>
              </div>
            </div>

            {/* Saved Addresses */}
            <div style={{ marginTop: '16px' }}>
              <h4 style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: '8px' }}>
                📍 Carnet d'Adresses Enregistrées ({selectedCustomer.addresses?.length || 0})
              </h4>
              {!selectedCustomer.addresses || selectedCustomer.addresses.length === 0 ? (
                <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)' }}>
                  Aucune adresse de livraison enregistrée pour le moment.
                </p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '8px' }}>
                  {selectedCustomer.addresses.map((addr) => (
                    <div key={addr.id} style={{ background: '#FFF', border: '1px solid #EEE', padding: '10px', borderRadius: '4px', fontSize: '0.82rem' }}>
                      <div style={{ fontWeight: 700 }}>{addr.label || 'Adresse'} {addr.is_default && <span style={{ color: 'var(--color-gold)' }}>★ Défaut</span>}</div>
                      <div>{addr.recipient_name} ({addr.phone})</div>
                      <div style={{ color: 'var(--color-muted-grey)', marginTop: '2px' }}>
                        {addr.city} — {addr.quarter || addr.street_address}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Order History */}
            <div style={{ marginTop: '18px' }}>
              <h4 style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: '8px' }}>
                📜 Historique des Commandes Récentes
              </h4>
              {!selectedCustomer.orders || selectedCustomer.orders.length === 0 ? (
                <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)' }}>
                  Ce client n'a pas encore passé de commande.
                </p>
              ) : (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Référence</th>
                      <th>Date</th>
                      <th>Montant Total</th>
                      <th>Paiement</th>
                      <th>Expédition</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedCustomer.orders.map((ord) => (
                      <tr key={ord.id || ord.order_number}>
                        <td style={{ fontWeight: 600 }}>{ord.order_number}</td>
                        <td style={{ fontSize: '0.8rem' }}>{new Date(ord.created_at).toLocaleDateString('fr-FR')}</td>
                        <td style={{ fontWeight: 700 }}>{formatFCFA(ord.total_amount)}</td>
                        <td>
                          <span className={`${styles.statusBadge} ${ord.payment_status === 'PAID' ? styles.paidBadge : styles.warningBadge}`}>
                            {ord.payment_status}
                          </span>
                        </td>
                        <td>
                          <span className={styles.statusBadge}>{ord.fulfillment_status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
              <Button variant="outline" size="sm" onClick={closeCustomerModal}>
                Fermer
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
