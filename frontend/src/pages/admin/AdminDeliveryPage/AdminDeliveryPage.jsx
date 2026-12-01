import React, { useState, useEffect } from 'react';
import { formatFCFA } from '@/utils/currency';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

export default function AdminDeliveryPage() {
  const [activeTab, setActiveTab] = useState('zones'); // 'zones' | 'shipments'

  // Zones State
  const [zones, setZones] = useState([]);
  const [loadingZones, setLoadingZones] = useState(true);
  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState(null);
  const [zoneCityName, setZoneCityName] = useState('Douala');
  const [zoneName, setZoneName] = useState('');
  const [zoneNeighbourhoods, setZoneNeighbourhoods] = useState('');
  const [zoneFee, setZoneFee] = useState('2000');
  const [zoneMinDays, setZoneMinDays] = useState('1');
  const [zoneMaxDays, setZoneMaxDays] = useState('2');
  const [zoneIsActive, setZoneIsActive] = useState(true);
  const [isSubmittingZone, setIsSubmittingZone] = useState(false);

  // Shipments State
  const [shipments, setShipments] = useState([]);
  const [loadingShipments, setLoadingShipments] = useState(false);
  const [shipmentFilter, setShipmentFilter] = useState('');
  const [selectedShipment, setSelectedShipment] = useState(null);
  const [shipmentStatus, setShipmentStatus] = useState('DELIVERED');
  const [shipmentNotes, setShipmentNotes] = useState('');
  const [isUpdatingShipment, setIsUpdatingShipment] = useState(false);

  // Feedback Toast
  const [feedbackMsg, setFeedbackMsg] = useState('');

  useEffect(() => {
    if (activeTab === 'zones') {
      fetchZones();
    } else {
      fetchShipments(shipmentFilter);
    }
  }, [activeTab, shipmentFilter]);

  const showToast = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 4500);
  };

  // 1. Delivery Zones
  const fetchZones = async () => {
    setLoadingZones(true);
    try {
      const data = await adminService.getDeliveryZones();
      const list = Array.isArray(data) ? data : (data.results || []);
      setZones(list);
    } catch (err) {
      console.warn("Could not fetch delivery zones from API:", err);
      setZones([
        {
          id: 1,
          city_name: 'Douala',
          name: 'Douala Centre & Résidentiel VIP',
          neighbourhoods: ['Bonapriso', 'Akwa', 'Bonanjo', 'Deido', 'Bali', 'Makepe', 'Denver'],
          delivery_fee: '2000.00',
          estimated_days_min: 1,
          estimated_days_max: 2,
          is_active: true,
        },
        {
          id: 2,
          city_name: 'Yaoundé',
          name: 'Yaoundé Centre & Ambassades',
          neighbourhoods: ['Bastos', 'Mvan', 'Omnisports', 'Golfe', 'Hippodrome', 'Santa Barbara'],
          delivery_fee: '3500.00',
          estimated_days_min: 1,
          estimated_days_max: 3,
          is_active: true,
        },
        {
          id: 3,
          city_name: 'Buea',
          name: 'Buea & Région Sud-Ouest',
          neighbourhoods: ['Molyko', 'Clerks Quarters', 'Bokwango', 'Federal Quarters', 'Great Soppo'],
          delivery_fee: '4000.00',
          estimated_days_min: 2,
          estimated_days_max: 4,
          is_active: true,
        },
      ]);
    } finally {
      setLoadingZones(false);
    }
  };

  const openZoneModal = (zone = null) => {
    setEditingZone(zone);
    if (zone) {
      setZoneCityName(zone.city_name || 'Douala');
      setZoneName(zone.name || '');
      setZoneNeighbourhoods(Array.isArray(zone.neighbourhoods) ? zone.neighbourhoods.join(', ') : '');
      setZoneFee(zone.delivery_fee ? String(zone.delivery_fee) : '2000');
      setZoneMinDays(zone.estimated_days_min ? String(zone.estimated_days_min) : '1');
      setZoneMaxDays(zone.estimated_days_max ? String(zone.estimated_days_max) : '2');
      setZoneIsActive(zone.is_active ?? true);
    } else {
      setZoneCityName('Douala');
      setZoneName('');
      setZoneNeighbourhoods('');
      setZoneFee('2000');
      setZoneMinDays('1');
      setZoneMaxDays('2');
      setZoneIsActive(true);
    }
    setZoneModalOpen(true);
  };

  const closeZoneModal = () => {
    setZoneModalOpen(false);
    setEditingZone(null);
  };

  const handleSaveZone = async (e) => {
    e.preventDefault();
    if (!zoneName.trim()) {
      alert("Veuillez saisir le libellé de la zone.");
      return;
    }
    const quartersArray = zoneNeighbourhoods
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    if (quartersArray.length === 0) {
      alert("Veuillez renseigner au moins un quartier desservi dans cette zone (séparés par des virgules).");
      return;
    }

    setIsSubmittingZone(true);
    try {
      const payload = {
        name: zoneName.trim(),
        neighbourhoods: quartersArray,
        delivery_fee: parseFloat(zoneFee),
        estimated_days_min: parseInt(zoneMinDays, 10),
        estimated_days_max: parseInt(zoneMaxDays, 10),
        is_active: zoneIsActive,
      };

      if (editingZone) {
        await adminService.updateDeliveryZone(editingZone.id, payload);
        showToast(`Zone '${zoneName}' mise à jour avec succès.`);
      } else {
        // Need city id or name
        payload.city_name = zoneCityName;
        await adminService.createDeliveryZone(payload);
        showToast(`Nouvelle zone '${zoneName}' créée avec succès.`);
      }

      closeZoneModal();
      fetchZones();
    } catch (err) {
      alert("Erreur lors de l'enregistrement de la zone: " + (err.response?.data?.error || err.message));
    } finally {
      setIsSubmittingZone(false);
    }
  };

  // 2. Shipments
  const fetchShipments = async (statusOverride = shipmentFilter) => {
    setLoadingShipments(true);
    try {
      const params = {};
      if (statusOverride) params.status = statusOverride;
      const data = await adminService.getShipments(params);
      const list = Array.isArray(data) ? data : (data.results || []);
      setShipments(list);
    } catch (err) {
      console.warn("Could not fetch shipments:", err);
      setShipments([
        {
          id: 1,
          order_number: 'FRL-2026-9812A',
          customer_name: 'Samuel Eto',
          customer_phone: '+237 690 12 34 56',
          carrier: 'Coursier Privé Douala',
          tracking_number: 'FRL-DLA-001',
          destination_city: 'Douala',
          destination_quarter: 'Bonapriso',
          status: 'IN_TRANSIT',
          dispatch_date: '2026-11-20T14:30:00Z',
          delivery_date: null,
          notes: 'Colis avec cire rouge FARÉL',
        },
        {
          id: 2,
          order_number: 'FRL-2026-8842K',
          customer_name: 'Christian Mbida',
          customer_phone: '+237 677 33 44 55',
          carrier: 'Buca Voyages VIP Douala',
          tracking_number: 'BUCA-YDE-441',
          destination_city: 'Yaoundé',
          destination_quarter: 'Bastos',
          status: 'DISPATCHED',
          dispatch_date: '2026-11-20T11:15:00Z',
          delivery_date: null,
          notes: 'Déposé agence Mboppi pour retrait Mvan VIP',
        },
      ]);
    } finally {
      setLoadingShipments(false);
    }
  };

  const openShipmentStatusModal = (shipment) => {
    setSelectedShipment(shipment);
    setShipmentStatus(shipment.status || 'DELIVERED');
    setShipmentNotes('');
  };

  const closeShipmentStatusModal = () => {
    setSelectedShipment(null);
  };

  const handleUpdateShipmentStatus = async (e) => {
    e.preventDefault();
    if (!selectedShipment) return;
    setIsUpdatingShipment(true);
    try {
      await adminService.updateShipmentStatus(selectedShipment.id, {
        status: shipmentStatus,
        notes: shipmentNotes,
      });
      showToast(`Statut du colis ${selectedShipment.tracking_number} actualisé vers '${shipmentStatus}'.`);
      closeShipmentStatusModal();
      fetchShipments();
    } catch (err) {
      alert("Erreur lors de la mise à jour: " + (err.response?.data?.error || err.message));
    } finally {
      setIsUpdatingShipment(false);
    }
  };

  const getShipmentStatusBadge = (st) => {
    switch (st) {
      case 'DELIVERED':
        return <span className={`${styles.statusBadge} ${styles.paidBadge}`}>✓ Livré</span>;
      case 'IN_TRANSIT':
        return <span className={`${styles.statusBadge} ${styles.warningBadge}`}>En Transit Coursier</span>;
      case 'DISPATCHED':
        return <span className={`${styles.statusBadge}`} style={{ background: '#E3F2FD', color: '#1565C0' }}>Expédié en Agence</span>;
      case 'PENDING':
        return <span className={styles.statusBadge}>En Préparation</span>;
      case 'OUT_FOR_DELIVERY':
        return <span className={`${styles.statusBadge} ${styles.warningBadge}`}>En Livraison Finale</span>;
      case 'FAILED':
        return <span className={`${styles.statusBadge} ${styles.dangerBadge}`}>Échec de Livraison</span>;
      case 'RETURNED':
        return <span className={`${styles.statusBadge} ${styles.dangerBadge}`}>Retour Expéditeur</span>;
      default:
        return <span className={styles.statusBadge}>{st}</span>;
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Gestion Logistique, Zones de Livraison & Suivi Colis</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Configuration des zones tarifaires (Douala, Yaoundé, Buea) et suivi des bordereaux d'expédition transporteurs.
          </p>
        </div>

        {activeTab === 'zones' && (
          <Button variant="primary" size="sm" onClick={() => openZoneModal(null)}>
            + Configurer une Zone
          </Button>
        )}
      </div>

      {feedbackMsg && (
        <div style={{ padding: '12px 16px', background: 'rgba(46, 125, 50, 0.1)', color: 'var(--color-success)', marginBottom: '16px', borderRadius: '4px', fontWeight: 600 }}>
          ✓ {feedbackMsg}
        </div>
      )}

      {/* Tabs Switcher */}
      <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #EEE', paddingBottom: '10px', marginBottom: '16px' }}>
        <button
          onClick={() => setActiveTab('zones')}
          style={{
            padding: '8px 18px',
            background: activeTab === 'zones' ? 'var(--color-charcoal)' : 'transparent',
            color: activeTab === 'zones' ? '#FFF' : 'var(--color-charcoal)',
            border: 'none',
            borderRadius: '4px',
            fontWeight: 700,
            cursor: 'pointer',
            fontSize: '0.85rem',
          }}
        >
          📍 Zones & Quartiers Configurés ({zones.length})
        </button>

        <button
          onClick={() => setActiveTab('shipments')}
          style={{
            padding: '8px 18px',
            background: activeTab === 'shipments' ? 'var(--color-charcoal)' : 'transparent',
            color: activeTab === 'shipments' ? '#FFF' : 'var(--color-charcoal)',
            border: 'none',
            borderRadius: '4px',
            fontWeight: 700,
            cursor: 'pointer',
            fontSize: '0.85rem',
          }}
        >
          🚚 Suivi des Expéditions Transporteurs
        </button>
      </div>

      {/* TAB 1: DELIVERY ZONES */}
      {activeTab === 'zones' && (
        <>
          <div style={{ marginBottom: '12px', fontSize: '0.82rem', color: 'var(--color-muted-grey)' }}>
            ⚠️ <em>Règle de commande FARÉL : seules les adresses situées dans des quartiers explicitement configurés ci-dessous sont éligibles à la livraison directe ou retrait agence.</em>
          </div>

          {loadingZones ? (
            <div style={{ padding: '60px 0', display: 'flex', justifyContent: 'center' }}>
              <Spinner size="lg" />
            </div>
          ) : zones.length === 0 ? (
            <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
              Aucune zone de livraison configurée pour le moment.
            </p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Ville</th>
                  <th>Zone Tarifaire</th>
                  <th>Quartiers Desservis & Repères</th>
                  <th>Tarif Livraison</th>
                  <th>Délai Estimé</th>
                  <th>Statut</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {zones.map((z) => (
                  <tr key={z.id}>
                    <td style={{ fontWeight: 700, color: 'var(--color-charcoal)' }}>
                      {z.city_name || 'Douala'}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{z.name}</div>
                    </td>
                    <td style={{ maxWidth: '300px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {Array.isArray(z.neighbourhoods) && z.neighbourhoods.map((quarter, qIdx) => (
                          <span
                            key={qIdx}
                            style={{
                              padding: '2px 6px',
                              background: '#F0F0F0',
                              borderRadius: '3px',
                              fontSize: '0.72rem',
                              color: '#333',
                            }}
                          >
                            {quarter}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--color-charcoal)' }}>
                      {formatFCFA(z.delivery_fee)}
                    </td>
                    <td>
                      {z.estimated_days_min === z.estimated_days_max
                        ? `${z.estimated_days_min} jour`
                        : `${z.estimated_days_min} - ${z.estimated_days_max} jours`}
                    </td>
                    <td>
                      <span className={`${styles.statusBadge} ${z.is_active ? styles.paidBadge : styles.dangerBadge}`}>
                        {z.is_active ? 'Actif' : 'Désactivé'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Button variant="outline" size="sm" onClick={() => openZoneModal(z)}>
                        Modifier
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}

      {/* TAB 2: SHIPMENTS TRACKER */}
      {activeTab === 'shipments' && (
        <>
          <div className={styles.toolbar}>
            <div className={styles.filterGroup}>
              <select
                className={styles.selectInput}
                value={shipmentFilter}
                onChange={(e) => setShipmentFilter(e.target.value)}
              >
                <option value="">Tous les états de colis</option>
                <option value="PENDING">En préparation</option>
                <option value="DISPATCHED">Déposé en agence interurbaine</option>
                <option value="IN_TRANSIT">En transit</option>
                <option value="OUT_FOR_DELIVERY">En cours d'acheminement coursier</option>
                <option value="DELIVERED">Livré au destinataire</option>
                <option value="FAILED">Tentative échouée</option>
                <option value="RETURNED">Retourné au showroom</option>
              </select>
            </div>
          </div>

          {loadingShipments ? (
            <div style={{ padding: '60px 0', display: 'flex', justifyContent: 'center' }}>
              <Spinner size="lg" />
            </div>
          ) : shipments.length === 0 ? (
            <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
              Aucun colis expédié trouvé.
            </p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>N° Commande</th>
                  <th>Destinataire</th>
                  <th>Transporteur & Bordereau</th>
                  <th>Destination</th>
                  <th>Date d'Expédition</th>
                  <th>Statut Colis</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shipments.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 700 }}>{s.order_number}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.customer_name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-muted-grey)' }}>
                        {s.customer_phone}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.carrier}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-gold)', fontWeight: 700 }}>
                        Réf : {s.tracking_number}
                      </div>
                    </td>
                    <td>
                      <div>{s.destination_city || 'Douala'}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-muted-grey)' }}>
                        {s.destination_quarter || 'Centre'}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.8rem' }}>
                      {s.dispatch_date ? new Date(s.dispatch_date).toLocaleDateString('fr-FR') : '—'}
                    </td>
                    <td>{getShipmentStatusBadge(s.status)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openShipmentStatusModal(s)}
                      >
                        Actualiser Statut
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}

      {/* Zone Modal (Create / Edit) */}
      {zoneModalOpen && (
        <div className={styles.modalOverlay} onClick={closeZoneModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingZone ? `Modifier la Zone : ${editingZone.name}` : "Configurer une Nouvelle Zone de Livraison"}
              </h3>
              <button className={styles.closeBtn} onClick={closeZoneModal}>×</button>
            </div>

            <form onSubmit={handleSaveZone} style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}>
              <div>
                <label className={styles.formLabel}>Ville Métropole Cameroun *</label>
                <select
                  className={styles.selectInput}
                  value={zoneCityName}
                  onChange={(e) => setZoneCityName(e.target.value)}
                  required
                >
                  <option value="Douala">Douala (Littoral)</option>
                  <option value="Yaoundé">Yaoundé (Centre)</option>
                  <option value="Buea">Buea (Sud-Ouest)</option>
                  <option value="Bafoussam">Bafoussam (Ouest)</option>
                  <option value="Limbe">Limbe (Sud-Ouest)</option>
                  <option value="Kribi">Kribi (Sud)</option>
                </select>
              </div>

              <div>
                <label className={styles.formLabel}>Libellé de la Zone *</label>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder="Ex : Douala Centre & Bonapriso VIP"
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className={styles.formLabel}>Quartiers Desservis (Séparés par des virgules) *</label>
                <textarea
                  className={styles.formInput}
                  rows="3"
                  placeholder="Ex : Bonapriso, Akwa, Bonanjo, Deido, Bali, Makepe"
                  value={zoneNeighbourhoods}
                  onChange={(e) => setZoneNeighbourhoods(e.target.value)}
                  required
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--color-muted-grey)' }}>
                  Seuls ces quartiers seront proposés lors du paiement checkout.
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                <div>
                  <label className={styles.formLabel}>Tarif (FCFA) *</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    className={styles.formInput}
                    value={zoneFee}
                    onChange={(e) => setZoneFee(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className={styles.formLabel}>Délai Min (j) *</label>
                  <input
                    type="number"
                    min="1"
                    className={styles.formInput}
                    value={zoneMinDays}
                    onChange={(e) => setZoneMinDays(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className={styles.formLabel}>Délai Max (j) *</label>
                  <input
                    type="number"
                    min="1"
                    className={styles.formInput}
                    value={zoneMaxDays}
                    onChange={(e) => setZoneMaxDays(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.85rem' }}>
                  <input
                    type="checkbox"
                    checked={zoneIsActive}
                    onChange={(e) => setZoneIsActive(e.target.checked)}
                  />
                  <span>Activer cette zone pour le calcul immédiat lors du checkout</span>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                <Button type="button" variant="outline" size="sm" onClick={closeZoneModal}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSubmittingZone}>
                  {isSubmittingZone ? 'Enregistrement...' : 'Enregistrer la Zone'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shipment Status Update Modal */}
      {selectedShipment && (
        <div className={styles.modalOverlay} onClick={closeShipmentStatusModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Statut Colis — {selectedShipment.tracking_number}</h3>
              <button className={styles.closeBtn} onClick={closeShipmentStatusModal}>×</button>
            </div>

            <form onSubmit={handleUpdateShipmentStatus} style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}>
              <div>
                <label className={styles.formLabel}>Nouveau Statut de Suivi *</label>
                <select
                  className={styles.selectInput}
                  value={shipmentStatus}
                  onChange={(e) => setShipmentStatus(e.target.value)}
                  required
                >
                  <option value="DISPATCHED">Déposé au Guichet Transporteur (Agence)</option>
                  <option value="IN_TRANSIT">En Transit Interurbain</option>
                  <option value="OUT_FOR_DELIVERY">En Cours de Tournée par le Coursier</option>
                  <option value="DELIVERED">Livré & Remis en Main Propre</option>
                  <option value="FAILED">Tentative de Livraison Inaboutie (Client Injoignable)</option>
                  <option value="RETURNED">Retourné à l'Atelier / Showroom FARÉL</option>
                </select>
              </div>

              <div>
                <label className={styles.formLabel}>Notes d'Étape ou Confirmation de Remise</label>
                <textarea
                  className={styles.formInput}
                  rows="2"
                  placeholder="Ex : Remis en main propre contre signature au bureau Bonapriso."
                  value={shipmentNotes}
                  onChange={(e) => setShipmentNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <Button type="button" variant="outline" size="sm" onClick={closeShipmentStatusModal}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isUpdatingShipment}>
                  {isUpdatingShipment ? 'Actualisation...' : 'Valider'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
