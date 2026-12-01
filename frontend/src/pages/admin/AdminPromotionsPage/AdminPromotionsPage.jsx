import React, { useState, useEffect } from 'react';
import { formatFCFA } from '@/utils/currency';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

const toLocalDatetimeInput = (isoStr) => {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function AdminPromotionsPage() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Modal Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [formData, setFormData] = useState({
    code: '',
    description: '',
    discount_type: 'PERCENTAGE',
    discount_value: '10',
    start_date: '',
    expiration_date: '',
    minimum_order_value: '0',
    maximum_discount: '',
    usage_limit: '',
    is_active: true,
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchCoupons();
  }, [statusFilter]);

  const showToast = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 4000);
  };

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter !== '') params.is_active = statusFilter;
      if (searchTerm) params.search = searchTerm;
      const data = await adminService.getPromotions(params);
      setCoupons(Array.isArray(data) ? data : (data.results || []));
    } catch (err) {
      console.warn('Could not load promotions:', err);
    } finally {
      setLoading(false);
    }
  };

  const openModal = (coupon = null) => {
    setEditingCoupon(coupon);
    if (coupon) {
      setFormData({
        code: coupon.code || '',
        description: coupon.description || '',
        discount_type: coupon.discount_type || 'PERCENTAGE',
        discount_value: String(coupon.discount_value || ''),
        start_date: toLocalDatetimeInput(coupon.start_date),
        expiration_date: toLocalDatetimeInput(coupon.expiration_date),
        minimum_order_value: String(coupon.minimum_order_value ?? '0'),
        maximum_discount: coupon.maximum_discount ? String(coupon.maximum_discount) : '',
        usage_limit: coupon.usage_limit ? String(coupon.usage_limit) : '',
        is_active: coupon.is_active ?? true,
      });
    } else {
      setFormData({
        code: '',
        description: '',
        discount_type: 'PERCENTAGE',
        discount_value: '10',
        start_date: toLocalDatetimeInput(new Date().toISOString()),
        expiration_date: '',
        minimum_order_value: '0',
        maximum_discount: '',
        usage_limit: '',
        is_active: true,
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        code: formData.code.trim().toUpperCase(),
        description: formData.description.trim(),
        discount_type: formData.discount_type,
        discount_value: parseFloat(formData.discount_value),
        start_date: formData.start_date ? new Date(formData.start_date).toISOString() : new Date().toISOString(),
        expiration_date: formData.expiration_date ? new Date(formData.expiration_date).toISOString() : null,
        minimum_order_value: parseFloat(formData.minimum_order_value || 0),
        maximum_discount: formData.maximum_discount ? parseFloat(formData.maximum_discount) : null,
        usage_limit: formData.usage_limit ? parseInt(formData.usage_limit, 10) : null,
        is_active: formData.is_active,
      };

      if (editingCoupon) {
        await adminService.updatePromotion(editingCoupon.id, payload);
        showToast(`Code promo ${payload.code} mis à jour.`);
      } else {
        await adminService.createPromotion(payload);
        showToast(`Code promo ${payload.code} créé avec succès.`);
      }
      setModalOpen(false);
      fetchCoupons();
    } catch (err) {
      alert('Erreur lors de la sauvegarde : ' + (err.response?.data?.code?.[0] || err.response?.data?.error || err.message));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (coupon) => {
    try {
      const res = await adminService.togglePromotionActive(coupon.id);
      showToast(res.message || `Statut du code ${coupon.code} modifié.`);
      fetchCoupons();
    } catch (err) {
      alert('Erreur : ' + (err.response?.data?.error || err.message));
    }
  };

  const handleDelete = async (coupon) => {
    if (!window.confirm(`Supprimer définitivement le code promotionnel ${coupon.code} ?`)) return;
    try {
      await adminService.deletePromotion(coupon.id);
      showToast(`Code promo ${coupon.code} supprimé.`);
      fetchCoupons();
    } catch (err) {
      alert('Erreur suppression : ' + (err.response?.data?.error || err.message));
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Gestion des Promotions & Codes Privilèges</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Coupons en pourcentage ou montant fixe FCFA, plafonds, dates de validité et quotas d'utilisation.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => openModal(null)}>
          + Créer un Code Promo
        </Button>
      </div>

      {feedbackMsg && (
        <div style={{ padding: '12px 16px', background: 'rgba(46, 125, 50, 0.1)', color: 'var(--color-success)', marginBottom: '16px', borderRadius: '4px', fontWeight: 600 }}>
          ✓ {feedbackMsg}
        </div>
      )}

      <div className={styles.toolbar}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchCoupons();
          }}
          className={styles.searchBox}
        >
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Rechercher code ou description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Button type="submit" variant="ghost" size="sm">Filtrer</Button>
        </form>

        <div className={styles.filterGroup}>
          <select
            className={styles.selectInput}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Tous les statuts</option>
            <option value="true">Actifs uniquement</option>
            <option value="false">Inactifs uniquement</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: '60px 0', display: 'flex', justifyContent: 'center' }}>
          <Spinner size="lg" />
        </div>
      ) : coupons.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
          Aucun code promotionnel configuré pour le moment.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Code Promo</th>
              <th>Description</th>
              <th>Remise & Plafond</th>
              <th>Seuil Minimum</th>
              <th>Utilisations</th>
              <th>Période de Validité</th>
              <th>Statut</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c.id}>
                <td>
                  <strong style={{ letterSpacing: '0.08em', color: 'var(--color-champagne-gold)' }}>
                    {c.code}
                  </strong>
                </td>
                <td style={{ maxWidth: '220px', fontSize: '0.82rem' }}>{c.description || '—'}</td>
                <td style={{ fontWeight: 700 }}>
                  {c.discount_type === 'PERCENTAGE'
                    ? `${c.discount_value}%`
                    : formatFCFA(c.discount_value)}
                  {c.maximum_discount && (
                    <div style={{ fontSize: '0.73rem', color: 'var(--color-muted-grey)', fontWeight: 400 }}>
                      Plafond : {formatFCFA(c.maximum_discount)}
                    </div>
                  )}
                </td>
                <td>{formatFCFA(c.minimum_order_value || 0)}</td>
                <td>
                  <strong>{c.usage_count || 0}</strong> / {c.usage_limit ? c.usage_limit : '∞'}
                </td>
                <td style={{ fontSize: '0.78rem' }}>
                  <div>Du {c.start_date ? new Date(c.start_date).toLocaleDateString('fr-FR') : '—'}</div>
                  <div style={{ color: 'var(--color-muted-grey)' }}>
                    {c.expiration_date ? `Au ${new Date(c.expiration_date).toLocaleDateString('fr-FR')}` : 'Sans date de fin'}
                  </div>
                </td>
                <td>
                  <span className={`${styles.statusBadge} ${c.is_active ? styles.paidBadge : styles.dangerBadge}`}>
                    {c.is_active ? 'Actif' : 'Inactif'}
                  </span>
                </td>
                <td style={{ textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                    <Button variant="outline" size="sm" onClick={() => openModal(c)}>Modifier</Button>
                    <Button variant="ghost" size="sm" onClick={() => handleToggleActive(c)}>
                      {c.is_active ? 'Désactiver' : 'Activer'}
                    </Button>
                    <Button variant="ghost" size="sm" style={{ color: '#C62828' }} onClick={() => handleDelete(c)}>
                      Suppr.
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Coupon Create/Edit Modal */}
      {modalOpen && (
        <div className={styles.modalOverlay} onClick={() => setModalOpen(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '580px' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingCoupon ? `Modifier Code Promo — ${editingCoupon.code}` : 'Créer un Nouveau Code Promo'}
              </h3>
              <button className={styles.closeBtn} onClick={() => setModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className={styles.formLabel}>Code Promotionnel *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="Ex : FARELVIP15"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    required
                  />
                </div>
                <div>
                  <label className={styles.formLabel}>Type de Remise *</label>
                  <select
                    className={styles.selectInput}
                    value={formData.discount_type}
                    onChange={(e) => setFormData({ ...formData, discount_type: e.target.value })}
                  >
                    <option value="PERCENTAGE">Pourcentage (%)</option>
                    <option value="FIXED_AMOUNT">Montant Fixe (FCFA)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className={styles.formLabel}>Description Commerciale</label>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder="Ex : Remise exclusive membres VIP Douala & Yaoundé"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label className={styles.formLabel}>
                    Valeur ({formData.discount_type === 'PERCENTAGE' ? '%' : 'FCFA'}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    className={styles.formInput}
                    value={formData.discount_value}
                    onChange={(e) => setFormData({ ...formData, discount_value: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className={styles.formLabel}>Min. Commande (FCFA)</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    className={styles.formInput}
                    value={formData.minimum_order_value}
                    onChange={(e) => setFormData({ ...formData, minimum_order_value: e.target.value })}
                  />
                </div>
                <div>
                  <label className={styles.formLabel}>Plafond Remise (FCFA)</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    className={styles.formInput}
                    placeholder="Optionnel"
                    value={formData.maximum_discount}
                    onChange={(e) => setFormData({ ...formData, maximum_discount: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label className={styles.formLabel}>Date de Début *</label>
                  <input
                    type="datetime-local"
                    className={styles.formInput}
                    value={formData.start_date}
                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className={styles.formLabel}>Date d'Expiration</label>
                  <input
                    type="datetime-local"
                    className={styles.formInput}
                    value={formData.expiration_date}
                    onChange={(e) => setFormData({ ...formData, expiration_date: e.target.value })}
                  />
                </div>
                <div>
                  <label className={styles.formLabel}>Limite d'Utilisations</label>
                  <input
                    type="number"
                    min="1"
                    className={styles.formInput}
                    placeholder="Illimité"
                    value={formData.usage_limit}
                    onChange={(e) => setFormData({ ...formData, usage_limit: e.target.value })}
                  />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                />
                <span>Promotion active et utilisable à la caisse</span>
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' }}>
                <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
                  {isSaving ? 'Enregistrement...' : 'Enregistrer'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
