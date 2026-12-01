import React, { useState, useEffect } from 'react';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

const ROLE_OPTIONS = [
  { value: 'SUPERADMIN', label: 'Super Administrateur' },
  { value: 'STORE_MANAGER', label: 'Directeur de Boutique' },
  { value: 'INVENTORY_MANAGER', label: 'Gestionnaire de Stock' },
  { value: 'ORDER_MANAGER', label: 'Responsable Commandes' },
  { value: 'CUSTOMER_SUPPORT', label: 'Service Client' },
  { value: 'FULFILLMENT_STAFF', label: 'Logistique & Expéditions' },
];

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState('general'); // 'general' | 'delivery_payment' | 'notifications' | 'staff'
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  // Staff & Roles State
  const [staffList, setStaffList] = useState([]);
  const [rolesMatrix, setRolesMatrix] = useState([]);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [newStaff, setNewStaff] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '+237',
    role: 'ORDER_MANAGER',
    password: '',
  });
  const [creatingStaff, setCreatingStaff] = useState(false);

  useEffect(() => {
    loadAll();
  }, []);

  const showToast = (msg) => {
    setSavedMsg(msg);
    setTimeout(() => setSavedMsg(''), 4000);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [settingsData, staffData, matrixData] = await Promise.all([
        adminService.getStoreSettings(),
        adminService.getStaff().catch(() => []),
        adminService.getRolesMatrix().catch(() => []),
      ]);
      setSettings(settingsData);
      setStaffList(Array.isArray(staffData) ? staffData : (staffData.results || []));
      setRolesMatrix(Array.isArray(matrixData) ? matrixData : []);
    } catch (err) {
      console.warn('Could not load store settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await adminService.updateStoreSettings(settings);
      setSettings(res.settings || settings);
      showToast(res.message || 'Paramètres enregistrés en base de données.');
    } catch (err) {
      alert('Erreur sauvegarde : ' + (err.response?.data?.error || err.message));
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await adminService.uploadImage(fd);
      setSettings((prev) => ({ ...prev, logo_url: res.url }));
      showToast('Logo téléversé — cliquez sur Enregistrer pour confirmer.');
    } catch (err) {
      alert('Erreur upload logo : ' + (err.response?.data?.error || err.message));
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setCreatingStaff(true);
    try {
      await adminService.createStaff(newStaff);
      showToast(`Collaborateur ${newStaff.email} ajouté à l'équipe FARÉL.`);
      setStaffModalOpen(false);
      setNewStaff({ first_name: '', last_name: '', email: '', phone: '+237', role: 'ORDER_MANAGER', password: '' });
      const updated = await adminService.getStaff();
      setStaffList(Array.isArray(updated) ? updated : (updated.results || []));
    } catch (err) {
      alert('Erreur création collaborateur : ' + (err.response?.data?.email?.[0] || err.response?.data?.error || err.message));
    } finally {
      setCreatingStaff(false);
    }
  };

  const handleChangeRole = async (member, role) => {
    try {
      await adminService.updateStaff(member.id, { role });
      showToast(`Rôle de ${member.full_name || member.email} mis à jour vers ${role}.`);
      setStaffList((prev) => prev.map((s) => (s.id === member.id ? { ...s, role } : s)));
    } catch (err) {
      alert('Action non autorisée : ' + (err.response?.data?.error || err.message));
    }
  };

  const handleToggleStaffActive = async (member) => {
    try {
      const res = await adminService.toggleStaffActive(member.id);
      showToast(res.message || 'Statut collaborateur actualisé.');
      setStaffList((prev) => prev.map((s) => (s.id === member.id ? { ...s, is_active: !s.is_active } : s)));
    } catch (err) {
      alert('Erreur : ' + (err.response?.data?.error || err.message));
    }
  };

  if (loading || !settings) {
    return (
      <div style={{ padding: '80px 20px', display: 'flex', justifyContent: 'center' }}>
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Paramètres de la Maison FARÉL, Staff & Permissions</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Configuration persistée en base de données : identité, devises, livraison, paiements, notifications et équipe.
          </p>
        </div>
      </div>

      {savedMsg && (
        <div style={{ padding: '12px 16px', background: 'rgba(46, 125, 50, 0.1)', color: 'var(--color-success)', marginBottom: '16px', borderRadius: '4px', fontWeight: 600 }}>
          ✓ {savedMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderBottom: '1px solid #EEE', paddingBottom: '10px', marginBottom: '20px' }}>
        {[
          { id: 'general', label: '🏛️ Boutique, Contact & Devises' },
          { id: 'delivery_payment', label: '🚚 Livraison & Paiements' },
          { id: 'notifications', label: '✉️ Notifications Email' },
          { id: 'staff', label: `👥 Équipe Staff & Rôles (${staffList.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '8px 16px',
              background: activeTab === tab.id ? 'var(--color-charcoal)' : 'transparent',
              color: activeTab === tab.id ? '#FFF' : 'var(--color-charcoal)',
              border: 'none',
              borderRadius: '4px',
              fontWeight: 700,
              cursor: 'pointer',
              fontSize: '0.84rem',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: GENERAL / IDENTITY / SOCIAL / CURRENCY */}
      {activeTab === 'general' && (
        <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '820px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label className={styles.formLabel}>Nom de la Boutique *</label>
              <input
                type="text"
                className={styles.formInput}
                value={settings.store_name || ''}
                onChange={(e) => setSettings({ ...settings, store_name: e.target.value })}
                required
              />
            </div>

            <div>
              <label className={styles.formLabel}>Logo Officiel (URL ou Fichier)</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder="https://... ou téléverser"
                  value={settings.logo_url || ''}
                  onChange={(e) => setSettings({ ...settings, logo_url: e.target.value })}
                />
                <label style={{ cursor: 'pointer', whiteSpace: 'nowrap', fontSize: '0.8rem', padding: '8px 12px', border: '1px solid #CCC', borderRadius: '4px' }}>
                  {uploadingLogo ? '...' : 'Importer'}
                  <input type="file" accept="image/*" hidden onChange={handleLogoUpload} />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className={styles.formLabel}>Présentation & Coordonnées de Contact</label>
            <textarea
              className={styles.formInput}
              rows="2"
              value={settings.contact_details || ''}
              onChange={(e) => setSettings({ ...settings, contact_details: e.target.value })}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div>
              <label className={styles.formLabel}>Téléphone Support *</label>
              <input
                type="text"
                className={styles.formInput}
                value={settings.support_phone || ''}
                onChange={(e) => setSettings({ ...settings, support_phone: e.target.value })}
              />
            </div>
            <div>
              <label className={styles.formLabel}>Email Officiel *</label>
              <input
                type="email"
                className={styles.formInput}
                value={settings.support_email || ''}
                onChange={(e) => setSettings({ ...settings, support_email: e.target.value })}
              />
            </div>
            <div>
              <label className={styles.formLabel}>Ville Showroom</label>
              <input
                type="text"
                className={styles.formInput}
                value={settings.showroom_city || ''}
                onChange={(e) => setSettings({ ...settings, showroom_city: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className={styles.formLabel}>Adresse Physique Showroom</label>
            <input
              type="text"
              className={styles.formInput}
              value={settings.showroom_address || ''}
              onChange={(e) => setSettings({ ...settings, showroom_address: e.target.value })}
            />
          </div>

          <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginTop: '6px' }}>Réseaux Sociaux</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label className={styles.formLabel}>Instagram</label>
              <input
                type="url"
                className={styles.formInput}
                value={settings.social_instagram || ''}
                onChange={(e) => setSettings({ ...settings, social_instagram: e.target.value })}
              />
            </div>
            <div>
              <label className={styles.formLabel}>Facebook</label>
              <input
                type="url"
                className={styles.formInput}
                value={settings.social_facebook || ''}
                onChange={(e) => setSettings({ ...settings, social_facebook: e.target.value })}
              />
            </div>
            <div>
              <label className={styles.formLabel}>Numéro WhatsApp Conciergerie</label>
              <input
                type="text"
                className={styles.formInput}
                value={settings.social_whatsapp || ''}
                onChange={(e) => setSettings({ ...settings, social_whatsapp: e.target.value })}
              />
            </div>
            <div>
              <label className={styles.formLabel}>TikTok</label>
              <input
                type="url"
                className={styles.formInput}
                value={settings.social_tiktok || ''}
                onChange={(e) => setSettings({ ...settings, social_tiktok: e.target.value })}
              />
            </div>
          </div>

          <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginTop: '6px' }}>Paramètres de Devise</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div>
              <label className={styles.formLabel}>Code ISO</label>
              <input
                type="text"
                className={styles.formInput}
                value={settings.currency_code || 'XAF'}
                onChange={(e) => setSettings({ ...settings, currency_code: e.target.value })}
              />
            </div>
            <div>
              <label className={styles.formLabel}>Symbole Affiché</label>
              <input
                type="text"
                className={styles.formInput}
                value={settings.currency_symbol || 'FCFA'}
                onChange={(e) => setSettings({ ...settings, currency_symbol: e.target.value })}
              />
            </div>
            <div>
              <label className={styles.formLabel}>Libellé Complet</label>
              <input
                type="text"
                className={styles.formInput}
                value={settings.currency_display_label || 'FCFA (XAF)'}
                onChange={(e) => setSettings({ ...settings, currency_display_label: e.target.value })}
              />
            </div>
          </div>

          <div>
            <Button type="submit" variant="primary" size="md" disabled={saving}>
              {saving ? 'Enregistrement...' : 'Enregistrer les Paramètres'}
            </Button>
          </div>
        </form>
      )}

      {/* TAB 2: DELIVERY & PAYMENTS CONFIGURATION */}
      {activeTab === 'delivery_payment' && (
        <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '820px' }}>
          <h4 style={{ fontSize: '0.92rem', fontWeight: 700 }}>Configuration Livraison</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div>
              <label className={styles.formLabel}>Seuil Livraison Gratuite (FCFA)</label>
              <input
                type="number"
                min="0"
                className={styles.formInput}
                value={settings.free_shipping_threshold ?? 150000}
                onChange={(e) => setSettings({ ...settings, free_shipping_threshold: e.target.value })}
              />
            </div>
            <div>
              <label className={styles.formLabel}>Tarif Défaut Douala (FCFA)</label>
              <input
                type="number"
                min="0"
                className={styles.formInput}
                value={settings.default_douala_fee ?? 2000}
                onChange={(e) => setSettings({ ...settings, default_douala_fee: e.target.value })}
              />
            </div>
            <div>
              <label className={styles.formLabel}>Tarif Défaut Yaoundé (FCFA)</label>
              <input
                type="number"
                min="0"
                className={styles.formInput}
                value={settings.default_yaounde_fee ?? 3500}
                onChange={(e) => setSettings({ ...settings, default_yaounde_fee: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={!!settings.agency_pickup_enabled}
                onChange={(e) => setSettings({ ...settings, agency_pickup_enabled: e.target.checked })}
              />
              <span>Retrait en Agences Régionales activé (Buca / Touristique)</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={!!settings.showroom_pickup_enabled}
                onChange={(e) => setSettings({ ...settings, showroom_pickup_enabled: e.target.checked })}
              />
              <span>Retrait Showroom Bonapriso activé</span>
            </label>
          </div>

          <h4 style={{ fontSize: '0.92rem', fontWeight: 700, marginTop: '8px', borderTop: '1px solid #EEE', paddingTop: '14px' }}>
            Passerelles & Modes de Paiement
          </h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {[
              { key: 'mtn_momo_enabled', label: 'MTN Mobile Money Direct (USSD Push)' },
              { key: 'orange_money_enabled', label: 'Orange Money Direct' },
              { key: 'card_payments_enabled', label: 'Cartes Bancaires (Visa / Mastercard via Notch Pay)' },
              { key: 'bank_transfer_enabled', label: 'Virement Bancaire' },
              { key: 'cash_on_delivery_enabled', label: 'Paiement à la Livraison / Showroom' },
            ].map((item) => (
              <label key={item.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={!!settings[item.key]}
                  onChange={(e) => setSettings({ ...settings, [item.key]: e.target.checked })}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div>
            <label className={styles.formLabel}>Instructions pour Virement Bancaire</label>
            <textarea
              className={styles.formInput}
              rows="2"
              value={settings.bank_transfer_instructions || ''}
              onChange={(e) => setSettings({ ...settings, bank_transfer_instructions: e.target.value })}
            />
          </div>

          <div>
            <Button type="submit" variant="primary" size="md" disabled={saving}>
              {saving ? 'Enregistrement...' : 'Sauvegarder Livraison & Paiements'}
            </Button>
          </div>
        </form>
      )}

      {/* TAB 3: EMAIL NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '720px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label className={styles.formLabel}>Email Expéditeur (Clients)</label>
              <input
                type="email"
                className={styles.formInput}
                value={settings.notification_sender_email || ''}
                onChange={(e) => setSettings({ ...settings, notification_sender_email: e.target.value })}
                required
              />
            </div>
            <div>
              <label className={styles.formLabel}>Email Destinataire Alertes Internes</label>
              <input
                type="email"
                className={styles.formInput}
                value={settings.admin_alert_email || ''}
                onChange={(e) => setSettings({ ...settings, admin_alert_email: e.target.value })}
                required
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '6px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={!!settings.send_order_confirmation_email}
                onChange={(e) => setSettings({ ...settings, send_order_confirmation_email: e.target.checked })}
              />
              <span>Envoyer un email de confirmation dès création de commande</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={!!settings.send_shipping_update_email}
                onChange={(e) => setSettings({ ...settings, send_shipping_update_email: e.target.checked })}
              />
              <span>Notifier le client par email lors de l'expédition et livraison</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={!!settings.send_low_stock_alert_email}
                onChange={(e) => setSettings({ ...settings, send_low_stock_alert_email: e.target.checked })}
              />
              <span>Envoyer une alerte email automatique à l'équipe en cas de stock critique</span>
            </label>
          </div>

          <div>
            <Button type="submit" variant="primary" size="md" disabled={saving}>
              {saving ? 'Enregistrement...' : 'Sauvegarder les Notifications'}
            </Button>
          </div>
        </form>
      )}

      {/* TAB 4: STAFF MANAGEMENT & RBAC PERMISSIONS */}
      {activeTab === 'staff' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ fontSize: '0.98rem', fontWeight: 700 }}>Collaborateurs & Administrateurs</h3>
            <Button variant="primary" size="sm" onClick={() => setStaffModalOpen(true)}>
              + Ajouter un Collaborateur
            </Button>
          </div>

          <table className={styles.table} style={{ marginBottom: '26px' }}>
            <thead>
              <tr>
                <th>Nom Complet</th>
                <th>Email & Téléphone</th>
                <th>Rôle Attribué</th>
                <th>Statut</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staffList.map((member) => (
                <tr key={member.id}>
                  <td style={{ fontWeight: 600 }}>{member.full_name}</td>
                  <td style={{ fontSize: '0.82rem' }}>
                    <div>{member.email}</div>
                    <div style={{ color: 'var(--color-muted-grey)' }}>{member.phone || '—'}</div>
                  </td>
                  <td>
                    <select
                      className={styles.selectInput}
                      value={member.role}
                      onChange={(e) => handleChangeRole(member, e.target.value)}
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>{r.label}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span className={`${styles.statusBadge} ${member.is_active ? styles.paidBadge : styles.dangerBadge}`}>
                      {member.is_active ? 'Actif' : 'Désactivé'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <Button variant="ghost" size="sm" onClick={() => handleToggleStaffActive(member)}>
                      {member.is_active ? 'Désactiver' : 'Réactiver'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3 style={{ fontSize: '0.98rem', fontWeight: 700, marginBottom: '10px' }}>Matrice des Rôles & Permissions RBAC</h3>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Rôle Système</th>
                <th>Modules Autorisés</th>
              </tr>
            </thead>
            <tbody>
              {rolesMatrix.map((rm) => (
                <tr key={rm.role}>
                  <td>
                    <strong>{rm.label}</strong>
                    <div style={{ fontSize: '0.73rem', color: 'var(--color-muted-grey)' }}>{rm.role}</div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {rm.permissions?.map((perm, idx) => (
                        <span key={idx} style={{ background: '#F2F2F2', padding: '3px 8px', borderRadius: '3px', fontSize: '0.76rem' }}>
                          ✓ {perm}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Staff Modal */}
      {staffModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setStaffModalOpen(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Ajouter un Collaborateur Staff</h3>
              <button className={styles.closeBtn} onClick={() => setStaffModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleCreateStaff} style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className={styles.formLabel}>Prénom *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={newStaff.first_name}
                    onChange={(e) => setNewStaff({ ...newStaff, first_name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className={styles.formLabel}>Nom *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={newStaff.last_name}
                    onChange={(e) => setNewStaff({ ...newStaff, last_name: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className={styles.formLabel}>Email Professionnel *</label>
                  <input
                    type="email"
                    className={styles.formInput}
                    placeholder="prenom@farel.cm"
                    value={newStaff.email}
                    onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className={styles.formLabel}>Téléphone (+237)</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={newStaff.phone}
                    onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className={styles.formLabel}>Rôle RBAC *</label>
                <select
                  className={styles.selectInput}
                  value={newStaff.role}
                  onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className={styles.formLabel}>Mot de Passe Initial (min. 8 caractères) *</label>
                <input
                  type="password"
                  minLength="8"
                  className={styles.formInput}
                  value={newStaff.password}
                  onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <Button type="button" variant="outline" size="sm" onClick={() => setStaffModalOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={creatingStaff}>
                  {creatingStaff ? 'Création...' : 'Créer le Compte'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
