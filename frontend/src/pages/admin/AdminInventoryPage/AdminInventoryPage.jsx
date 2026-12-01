import React, { useState, useEffect } from 'react';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

export default function AdminInventoryPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Stock Action Modal (Purchase, Restock, Damage, Return, Adjustment)
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [actionType, setActionType] = useState('RESTOCK');
  const [actionQuantity, setActionQuantity] = useState('');
  const [actionReason, setActionReason] = useState('');
  const [isAddition, setIsAddition] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Movements Audit Log Modal
  const [movementModalRecord, setMovementModalRecord] = useState(null);
  const [movements, setMovements] = useState([]);
  const [loadingMovements, setLoadingMovements] = useState(false);

  useEffect(() => {
    fetchInventory();
  }, [lowStockOnly]);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const params = {};
      if (lowStockOnly) params.low_stock = 'true';
      if (searchTerm) params.search = searchTerm;
      const data = await adminService.getInventory(params);
      const list = Array.isArray(data) ? data : (data.results || []);
      setRecords(list);
    } catch (err) {
      console.warn("Could not fetch inventory ledger from API:", err);
      setRecords([
        {
          id: 1,
          variant_sku: 'RLX-DAY-EVR-01',
          product_name: 'Rolex Daytona Or Everose',
          brand: 'Rolex',
          department: 'WATCH',
          quantity_available: 3,
          quantity_reserved: 1,
          total_stock: 4,
          low_stock_threshold: 2,
          stock_status: 'IN_STOCK',
          is_low_stock: false,
        },
        {
          id: 2,
          variant_sku: 'FRL-TB-ROS-18K',
          product_name: 'FARÉL Tourbillon Squelette',
          brand: 'FARÉL Chrono',
          department: 'WATCH',
          quantity_available: 1,
          quantity_reserved: 1,
          total_stock: 2,
          low_stock_threshold: 2,
          stock_status: 'LOW_STOCK',
          is_low_stock: true,
        },
        {
          id: 3,
          variant_sku: 'CRT-PAN-YEL-01',
          product_name: 'Panthère de Cartier Or Jaune',
          brand: 'Cartier',
          department: 'JEWELLERY',
          quantity_available: 0,
          quantity_reserved: 0,
          total_stock: 0,
          low_stock_threshold: 2,
          stock_status: 'OUT_OF_STOCK',
          is_low_stock: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchInventory();
  };

  // Open Action Modal
  const openActionModal = (rec, type = 'RESTOCK') => {
    setSelectedRecord(rec);
    setActionType(type);
    setActionQuantity('');
    setActionReason('');
    setIsAddition(type !== 'DAMAGE');
  };

  const closeActionModal = () => {
    setSelectedRecord(null);
  };

  const handleStockActionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRecord) return;
    const qty = parseInt(actionQuantity, 10);
    if (isNaN(qty) || qty <= 0) {
      alert("Veuillez saisir une quantité positive supérieure à 0.");
      return;
    }
    if (!actionReason.trim()) {
      alert("Veuillez renseigner le motif justificatif obligatoire pour l'audit.");
      return;
    }

    setIsSubmitting(true);
    try {
      await adminService.performStockAction(selectedRecord.id, {
        action_type: actionType,
        quantity: qty,
        reason: actionReason.trim(),
        is_addition: isAddition,
      });

      setSuccessMsg(`Mouvement ${actionType} enregistré avec succès pour ${selectedRecord.variant_sku}.`);
      closeActionModal();
      fetchInventory();
      setTimeout(() => setSuccessMsg(''), 4500);
    } catch (err) {
      alert("Erreur lors de l'enregistrement: " + (err.response?.data?.error || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Movements Audit Modal (single SKU or global storewide log)
  const openMovementsModal = async (rec = null) => {
    setMovementModalRecord(rec || { product_name: 'Tout le Catalogue Showroom', variant_sku: 'AUDIT GLOBAL' });
    setLoadingMovements(true);
    try {
      const data = rec
        ? await adminService.getStockMovements(rec.id)
        : await adminService.getAllStockMovements();
      setMovements(Array.isArray(data) ? data : (data.results || []));
    } catch (err) {
      console.warn("Could not load movements:", err);
      setMovements([
        {
          id: 1,
          variant_sku: rec?.variant_sku || 'FRL-TB-ROS-18K',
          product_name: rec?.product_name || 'FARÉL Tourbillon Squelette',
          movement_type: 'RESTOCK',
          movement_type_display: 'Réapprovisionnement',
          quantity_changed: 5,
          previous_quantity: 2,
          new_quantity: 7,
          reason: 'Arrivage commande fournisseur Suisse',
          actor_name: 'Directeur Showroom',
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoadingMovements(false);
    }
  };

  const closeMovementsModal = () => {
    setMovementModalRecord(null);
    setMovements([]);
  };

  const getStatusBadge = (statusStr, isLow) => {
    if (statusStr === 'OUT_OF_STOCK') {
      return <span className={`${styles.statusBadge} ${styles.dangerBadge}`}>Rupture de Stock</span>;
    }
    if (statusStr === 'LOW_STOCK' || isLow) {
      return <span className={`${styles.statusBadge} ${styles.warningBadge}`}>Alerte Seuil Bas</span>;
    }
    return <span className={`${styles.statusBadge} ${styles.paidBadge}`}>Stock Conforme</span>;
  };

  const getMovementTypeBadge = (type) => {
    switch (type) {
      case 'PURCHASE':
        return <span style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, background: '#E8F5E9', color: '#2E7D32' }}>Achat Fournisseur</span>;
      case 'RESTOCK':
        return <span style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, background: '#E3F2FD', color: '#1565C0' }}>Réapprovisionnement</span>;
      case 'DAMAGE':
        return <span style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, background: '#FFEBEE', color: '#C62828' }}>Perte / Avarie</span>;
      case 'RETURN':
        return <span style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, background: '#FFF3E0', color: '#E65100' }}>Retour Client</span>;
      default:
        return <span style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, background: '#F5F5F5', color: '#616161' }}>{type}</span>;
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Grand Livre des Stocks & Registre d'Inventaire</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Gestion rigoureuse des mouvements : achats, réapprovisionnements, avaries, retours clients et audit traçable.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => openMovementsModal(null)}
          >
            📋 Historique Global
          </Button>
          <Button
            variant={lowStockOnly ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setLowStockOnly(!lowStockOnly)}
          >
            {lowStockOnly ? '✓ Filtre Alertes Actif' : '⚠️ Filtrer Alertes Faibles'}
          </Button>
        </div>
      </div>

      {successMsg && (
        <div style={{ padding: '12px 16px', background: 'rgba(46, 125, 50, 0.1)', color: 'var(--color-success)', marginBottom: '16px', borderRadius: '4px', fontWeight: 600 }}>
          ✓ {successMsg}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className={styles.toolbar}>
        <form onSubmit={handleSearch} className={styles.searchBox}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Rechercher par SKU, nom de montre, marque..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Button type="submit" variant="ghost" size="sm">Rechercher</Button>
        </form>
      </div>

      {loading ? (
        <div style={{ padding: '60px 0', display: 'flex', justifyContent: 'center' }}>
          <Spinner size="lg" />
        </div>
      ) : records.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
          Aucun article correspondant aux critères d'inventaire.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>SKU Référence</th>
              <th>Désignation Article</th>
              <th>Stock Total Physique</th>
              <th>Stock Réservé</th>
              <th>Stock Disponible</th>
              <th>Seuil Minimum</th>
              <th>Statut</th>
              <th style={{ textAlign: 'right' }}>Actions Gestionnaire</th>
            </tr>
          </thead>
          <tbody>
            {records.map((rec) => {
              const totalPhysical = rec.total_stock ?? (rec.quantity_available + rec.quantity_reserved);
              return (
                <tr key={rec.id}>
                  <td style={{ fontWeight: 700, color: 'var(--color-charcoal)' }}>{rec.variant_sku}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{rec.product_name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--color-muted-grey)' }}>
                      {rec.brand} • {rec.department === 'WATCH' ? 'Horlogerie' : 'Joaillerie'}
                    </div>
                  </td>
                  <td style={{ fontWeight: 700, fontSize: '0.95rem' }}>{totalPhysical}</td>
                  <td style={{ color: rec.quantity_reserved > 0 ? '#E65100' : 'var(--color-muted-grey)', fontWeight: rec.quantity_reserved > 0 ? 700 : 400 }}>
                    {rec.quantity_reserved}
                  </td>
                  <td style={{ fontWeight: 800, fontSize: '1rem', color: rec.quantity_available <= rec.low_stock_threshold ? '#C62828' : 'var(--color-charcoal)' }}>
                    {rec.quantity_available}
                  </td>
                  <td>{rec.low_stock_threshold}</td>
                  <td>{getStatusBadge(rec.stock_status, rec.is_low_stock)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openActionModal(rec, 'PURCHASE')}
                        title="Enregistrer un arrivage ou achat fournisseur"
                      >
                        + Stock / Achat
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openActionModal(rec, 'RETURN')}
                        title="Enregistrer un retour client ou ajustement manuel"
                      >
                        Retour / Ajuster
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openActionModal(rec, 'DAMAGE')}
                        title="Déclarer une pièce avariée ou perte showroom"
                        style={{ color: '#C62828' }}
                      >
                        Avarie
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openMovementsModal(rec)}
                        title="Consulter le journal d'audit des mouvements"
                      >
                        📋 Audit
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {/* Stock Action Modal */}
      {selectedRecord && (
        <div className={styles.modalOverlay} onClick={closeActionModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Mouvement d'Inventaire — {selectedRecord.variant_sku}</h3>
              <button className={styles.closeBtn} onClick={closeActionModal}>×</button>
            </div>

            <form onSubmit={handleStockActionSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}>
              <div>
                <span style={{ fontSize: '0.85rem', color: 'var(--color-muted-grey)' }}>Article :</span>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', marginTop: '2px' }}>
                  {selectedRecord.product_name} ({selectedRecord.brand})
                </div>
                <div style={{ fontSize: '0.82rem', marginTop: '4px', color: 'var(--color-charcoal)' }}>
                  Stock Disponible Actuel : <strong>{selectedRecord.quantity_available}</strong> unités | Réservé : <strong>{selectedRecord.quantity_reserved}</strong>
                </div>
              </div>

              <div>
                <label className={styles.formLabel}>Type d'Opération Inventaire *</label>
                <select
                  className={styles.selectInput}
                  value={actionType}
                  onChange={(e) => {
                    const val = e.target.value;
                    setActionType(val);
                    if (val === 'DAMAGE') setIsAddition(false);
                    else if (val === 'PURCHASE' || val === 'RESTOCK' || val === 'RETURN') setIsAddition(true);
                  }}
                  required
                >
                  <option value="PURCHASE">🛒 Achat Fournisseur / Nouvel Arrivage (+)</option>
                  <option value="RESTOCK">📦 Réapprovisionnement Standard (+)</option>
                  <option value="RETURN">🔄 Retour Client Remis en Vente (+)</option>
                  <option value="DAMAGE">⚠️ Déclaration Pièce Avariée / Choc / Casse (-)</option>
                  <option value="ADJUSTMENT">⚖️ Ajustement Manuel Inventaire Physique (+/-)</option>
                </select>
              </div>

              {actionType === 'ADJUSTMENT' && (
                <div>
                  <label className={styles.formLabel}>Sens de l'Ajustement</label>
                  <div style={{ display: 'flex', gap: '16px', marginTop: '6px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="adj_direction"
                        checked={isAddition}
                        onChange={() => setIsAddition(true)}
                      />
                      <span>Ajouter au stock disponible (+)</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        name="adj_direction"
                        checked={!isAddition}
                        onChange={() => setIsAddition(false)}
                      />
                      <span>Déduire du stock disponible (-)</span>
                    </label>
                  </div>
                </div>
              )}

              <div>
                <label className={styles.formLabel}>Quantité d'Unités *</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  className={styles.formInput}
                  placeholder="Ex : 5"
                  value={actionQuantity}
                  onChange={(e) => setActionQuantity(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className={styles.formLabel}>Motif Justificatif & Référence (Obligatoire) *</label>
                <textarea
                  className={styles.formInput}
                  rows="3"
                  placeholder="Ex : Arrivage Manufacture Suisse BL-8921 / Contrôle qualité showroom Bonapriso"
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  required
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--color-muted-grey)' }}>
                  Tout mouvement est consigné avec horodatage et identité de l'opérateur pour l'audit anti-fraude.
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <Button type="button" variant="outline" size="sm" onClick={closeActionModal} disabled={isSubmitting}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? 'Enregistrement sécurisé...' : 'Valider le Mouvement'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Movements Audit Log Modal */}
      {movementModalRecord && (
        <div className={styles.modalOverlay} onClick={closeMovementsModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '780px' }}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalTitle}>Journal d'Audit des Mouvements</h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '2px' }}>
                  {movementModalRecord.product_name} • SKU : {movementModalRecord.variant_sku}
                </p>
              </div>
              <button className={styles.closeBtn} onClick={closeMovementsModal}>×</button>
            </div>

            {loadingMovements ? (
              <div style={{ padding: '40px 0', display: 'flex', justifyContent: 'center' }}>
                <Spinner size="md" />
              </div>
            ) : movements.length === 0 ? (
              <p style={{ textAlign: 'center', padding: '30px 0', color: 'var(--color-muted-grey)' }}>
                Aucun historique de mouvement consigné pour cet article.
              </p>
            ) : (
              <div style={{ maxHeight: '420px', overflowY: 'auto', marginTop: '12px' }}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date & Heure</th>
                      {movementModalRecord.variant_sku === 'AUDIT GLOBAL' && <th>Article / SKU</th>}
                      <th>Type</th>
                      <th>Variation</th>
                      <th>Niveau de Stock</th>
                      <th>Opérateur</th>
                      <th>Motif / Justificatif</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.map((m) => (
                      <tr key={m.id}>
                        <td style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                          {new Date(m.created_at).toLocaleString('fr-FR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </td>
                        {movementModalRecord.variant_sku === 'AUDIT GLOBAL' && (
                          <td style={{ fontSize: '0.78rem' }}>
                            <strong>{m.variant_sku}</strong>
                            <div style={{ color: 'var(--color-muted-grey)' }}>{m.product_name}</div>
                          </td>
                        )}
                        <td>{getMovementTypeBadge(m.movement_type)}</td>
                        <td style={{
                          fontWeight: 700,
                          color: m.quantity_changed > 0 ? '#2E7D32' : '#C62828'
                        }}>
                          {m.quantity_changed > 0 ? `+${m.quantity_changed}` : m.quantity_changed}
                        </td>
                        <td style={{ fontSize: '0.82rem' }}>
                          {m.previous_quantity} → <strong>{m.new_quantity}</strong>
                        </td>
                        <td style={{ fontSize: '0.82rem', fontWeight: 600 }}>{m.actor_name}</td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--color-muted-grey)', maxWidth: '220px' }}>
                          {m.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
              <Button variant="outline" size="sm" onClick={closeMovementsModal}>
                Fermer
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
