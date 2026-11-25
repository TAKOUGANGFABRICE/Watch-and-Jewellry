import React, { useState, useEffect } from 'react';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

export default function AdminInventoryPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Adjustment Modal
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [quantityChange, setQuantityChange] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    fetchInventory();
  }, [lowStockOnly]);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const data = await adminService.getInventory({ low_stock: lowStockOnly ? 'true' : undefined });
      const list = Array.isArray(data) ? data : (data.results || []);
      setRecords(list);
    } catch (err) {
      console.warn("Could not fetch inventory ledger:", err);
      setRecords([
        {
          id: 1,
          variant_sku: 'ROLEX-SUB-01',
          product_name: 'Rolex Submariner Date 41mm',
          brand: 'Rolex',
          quantity_available: 1,
          quantity_reserved: 1,
          low_stock_threshold: 2,
          is_low_stock: true,
        },
        {
          id: 2,
          variant_sku: 'CARTIER-PAN-02',
          product_name: 'Panthère de Cartier Or Jaune',
          brand: 'Cartier',
          quantity_available: 0,
          quantity_reserved: 0,
          low_stock_threshold: 2,
          is_low_stock: true,
        },
        {
          id: 3,
          variant_sku: 'OMEGA-SEA-03',
          product_name: 'Omega Seamaster Diver 300M',
          brand: 'Omega',
          quantity_available: 4,
          quantity_reserved: 0,
          low_stock_threshold: 2,
          is_low_stock: false,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const openAdjustModal = (rec) => {
    setSelectedRecord(rec);
    setQuantityChange('');
    setReason('');
  };

  const closeAdjustModal = () => {
    setSelectedRecord(null);
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setIsSubmitting(true);
    try {
      const changeNum = parseInt(quantityChange, 10);
      if (isNaN(changeNum) || changeNum === 0) {
        alert("Veuillez saisir un ajustement positif ou négatif différent de 0.");
        setIsSubmitting(false);
        return;
      }

      await adminService.adjustStock(selectedRecord.id, {
        quantity_change: changeNum,
        reason: reason || 'Ajustement manuel par le gestionnaire de stock',
      });

      setSuccessMsg(`Ajustement enregistré avec succès pour ${selectedRecord.variant_sku}.`);
      closeAdjustModal();
      fetchInventory();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      alert("Erreur lors de l'ajustement: " + (err.response?.data?.error || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Grand Livre des Stocks & Niveaux d'Inventaire</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Suivi en temps réel des unités disponibles, réservées par commande et seuils de réapprovisionnement
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <Button
            variant={lowStockOnly ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setLowStockOnly(!lowStockOnly)}
          >
            {lowStockOnly ? '✓ Filtre: Alertes Faibles Activé' : '⚠️ Filtrer Uniquement Alertes Faibles'}
          </Button>
        </div>
      </div>

      {successMsg && (
        <div style={{ padding: '12px 16px', background: 'rgba(46, 125, 50, 0.1)', color: 'var(--color-success)', marginBottom: '16px', borderRadius: '4px', fontWeight: 600 }}>
          ✓ {successMsg}
        </div>
      )}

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
              <th>Stock Disponible</th>
              <th>Stock Réservé</th>
              <th>Seuil Minimum</th>
              <th>État Alerte</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {records.map((rec) => (
              <tr key={rec.id || rec.variant_sku}>
                <td><strong>{rec.variant_sku}</strong></td>
                <td>
                  <div>{rec.product_name}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--color-muted-grey)' }}>{rec.brand}</div>
                </td>
                <td style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                  {rec.quantity_available}
                </td>
                <td style={{ color: 'var(--color-muted-grey)' }}>
                  {rec.quantity_reserved} unité(s)
                </td>
                <td>{rec.low_stock_threshold}</td>
                <td>
                  {rec.is_low_stock || rec.quantity_available <= rec.low_stock_threshold ? (
                    <span className={`${styles.statusBadge} ${styles.dangerBadge}`}>
                      ⚠️ Réapprovisionnement Requis
                    </span>
                  ) : (
                    <span className={`${styles.statusBadge} ${styles.paidBadge}`}>
                      ✓ Stock Conforme
                    </span>
                  )}
                </td>
                <td>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openAdjustModal(rec)}
                  >
                    Ajuster Niveau
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Adjust Modal */}
      {selectedRecord && (
        <div className={styles.modalOverlay} onClick={closeAdjustModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                Ajuster le Stock : {selectedRecord.variant_sku}
              </h3>
              <button
                onClick={closeAdjustModal}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit}>
              <div className={styles.modalBody}>
                <div style={{ background: '#F8F9FA', padding: '12px', borderRadius: '4px', fontSize: '0.84rem' }}>
                  <div><strong>Modèle :</strong> {selectedRecord.product_name}</div>
                  <div><strong>Disponibilité actuelle :</strong> {selectedRecord.quantity_available} unité(s)</div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>
                    Variation de Quantité (+ pour entrée de stock, - pour sortie / casse) :
                  </label>
                  <input
                    type="number"
                    className={styles.formInput}
                    placeholder="Ex: +5 ou -1"
                    value={quantityChange}
                    onChange={(e) => setQuantityChange(e.target.value)}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Motif Justificatif de l'Ajustement :</label>
                  <textarea
                    className={styles.formTextarea}
                    placeholder="Ex: Réception réassort arrivage Suisse ou correction suite inventaire physique showroom Bonapriso"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <Button type="button" variant="ghost" size="sm" onClick={closeAdjustModal}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? 'Enregistrement...' : 'Valider l\'Ajustement'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
