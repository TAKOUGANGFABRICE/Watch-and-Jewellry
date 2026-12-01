import React, { useState, useEffect } from 'react';
import { formatFCFA } from '@/utils/currency';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');

  // Order Details Modal
  const [detailOrder, setDetailOrder] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [newInternalNote, setNewInternalNote] = useState('');
  const [isSubmittingNote, setIsSubmittingNote] = useState(false);

  // Status Modal
  const [statusModalOrder, setStatusModalOrder] = useState(null);
  const [newFulfillment, setNewFulfillment] = useState('PROCESSING');
  const [statusComment, setStatusComment] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Shipment Assignment Modal
  const [shipmentModalOrder, setShipmentModalOrder] = useState(null);
  const [carrier, setCarrier] = useState('Coursier Privé Douala');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shipmentNotes, setShipmentNotes] = useState('');
  const [isAssigningShipment, setIsAssigningShipment] = useState(false);

  // Refund Modal
  const [refundModalOrder, setRefundModalOrder] = useState(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundNotes, setRefundNotes] = useState('');
  const [isProcessingRefund, setIsProcessingRefund] = useState(false);

  // Cancel Order Modal/Prompt helper
  const [cancelModalOrder, setCancelModalOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  // Toast / notification
  const [feedbackMsg, setFeedbackMsg] = useState('');

  useEffect(() => {
    fetchOrders();
  }, [statusFilter, cityFilter, paymentFilter]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.fulfillment_status = statusFilter;
      if (paymentFilter) params.payment_status = paymentFilter;
      if (cityFilter) params.city = cityFilter;
      if (searchTerm) params.search = searchTerm;

      const data = await adminService.getOrders(params);
      const orderList = Array.isArray(data) ? data : (data.results || []);
      setOrders(orderList);
    } catch (err) {
      console.warn("Could not fetch orders from API, fallback to default state:", err);
      setOrders([
        {
          id: 1,
          order_number: 'FRL-2026-9812A',
          created_at: '2026-11-20T14:20:00Z',
          customer_name: 'Samuel Eto',
          customer_phone: '+237 690 12 34 56',
          products_summary: [{ product_name: 'FARÉL Tourbillon Squelette', quantity: 1 }],
          shipping_address: { city: 'Douala', neighborhood: 'Bonapriso' },
          total_amount: 1250000,
          payment_status: 'PAID',
          payment_method: 'MTN Mobile Money',
          order_status: 'SHIPPED',
          fulfillment_status: 'OUT_FOR_DELIVERY',
          carrier_name: 'Coursier Privé Douala',
          tracking_number: 'FRL-DLA-001',
        },
        {
          id: 2,
          order_number: 'FRL-2026-8842K',
          created_at: '2026-11-20T11:05:00Z',
          customer_name: 'Christian Mbida',
          customer_phone: '+237 677 33 44 55',
          products_summary: [{ product_name: 'Solitaire Étoile de Douala 18k', quantity: 1 }],
          shipping_address: { city: 'Yaoundé', neighborhood: 'Bastos' },
          total_amount: 850000,
          payment_status: 'PAID',
          payment_method: 'Orange Money',
          order_status: 'PROCESSING',
          fulfillment_status: 'DISPATCHED_TO_AGENCY',
          carrier_name: 'Buca Voyages VIP Douala',
          tracking_number: 'BUCA-YDE-441',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchOrders();
  };

  const showToast = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(''), 4500);
  };

  // 1. Open Detail Modal
  const openDetailModal = async (orderRef) => {
    setLoadingDetail(true);
    setNewInternalNote('');
    try {
      const data = await adminService.getOrderDetail(orderRef);
      setDetailOrder(data);
    } catch (err) {
      console.warn("Could not load order details:", err);
      // Fallback detail
      const found = orders.find(o => o.order_number === orderRef);
      setDetailOrder(found || { order_number: orderRef });
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeDetailModal = () => {
    setDetailOrder(null);
  };

  // Add Internal Note
  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!newInternalNote.trim() || !detailOrder) return;
    setIsSubmittingNote(true);
    try {
      const res = await adminService.addOrderInternalNote(detailOrder.order_number, newInternalNote.trim());
      setDetailOrder(res.order || { ...detailOrder, internal_notes: res.internal_notes });
      setNewInternalNote('');
      showToast("Note interne enregistrée au dossier.");
    } catch (err) {
      alert("Erreur lors de l'ajout de note: " + (err.response?.data?.error || err.message));
    } finally {
      setIsSubmittingNote(false);
    }
  };

  // 2. Open Status Modal
  const openStatusModal = (order) => {
    setStatusModalOrder(order);
    setNewFulfillment(order.fulfillment_status || 'PROCESSING');
    setStatusComment('');
  };

  const closeStatusModal = () => {
    setStatusModalOrder(null);
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!statusModalOrder) return;
    setIsUpdatingStatus(true);
    try {
      await adminService.updateOrderStatus(statusModalOrder.order_number, {
        fulfillment_status: newFulfillment,
        comment: statusComment || `Mise à jour statut: ${newFulfillment}`,
      });
      showToast(`Statut de la commande ${statusModalOrder.order_number} mis à jour vers ${newFulfillment}.`);
      closeStatusModal();
      fetchOrders();
      if (detailOrder && detailOrder.order_number === statusModalOrder.order_number) {
        openDetailModal(detailOrder.order_number);
      }
    } catch (err) {
      alert("Erreur lors de la mise à jour: " + (err.response?.data?.error || err.message));
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // 3. Open Shipment Modal
  const openShipmentModal = (order) => {
    setShipmentModalOrder(order);
    setCarrier(order.carrier_name || 'Coursier Privé Douala');
    setTrackingNumber(order.tracking_number || '');
    setShipmentNotes('');
  };

  const closeShipmentModal = () => {
    setShipmentModalOrder(null);
  };

  const handleAssignShipment = async (e) => {
    e.preventDefault();
    if (!shipmentModalOrder) return;
    setIsAssigningShipment(true);
    try {
      await adminService.recordOrderShipment(shipmentModalOrder.order_number, {
        carrier,
        tracking_number: trackingNumber,
        notes: shipmentNotes,
      });
      showToast(`Expédition assignée à ${carrier} pour la commande ${shipmentModalOrder.order_number}.`);
      closeShipmentModal();
      fetchOrders();
      if (detailOrder && detailOrder.order_number === shipmentModalOrder.order_number) {
        openDetailModal(detailOrder.order_number);
      }
    } catch (err) {
      alert("Erreur lors de l'assignation transporteur: " + (err.response?.data?.error || err.message));
    } finally {
      setIsAssigningShipment(false);
    }
  };

  // 4. Open Refund Modal
  const openRefundModal = (order) => {
    setRefundModalOrder(order);
    setRefundAmount(order.total_amount ? String(order.total_amount) : '');
    setRefundReason('Retour client sous 14 jours conforme');
    setRefundNotes('');
  };

  const closeRefundModal = () => {
    setRefundModalOrder(null);
  };

  const handleProcessRefund = async (e) => {
    e.preventDefault();
    if (!refundModalOrder) return;
    const amountVal = parseFloat(refundAmount);
    if (isNaN(amountVal) || amountVal <= 0) {
      alert("Veuillez saisir un montant de remboursement valide.");
      return;
    }

    setIsProcessingRefund(true);
    try {
      await adminService.recordOrderRefund(refundModalOrder.order_number, {
        amount: amountVal,
        reason: refundReason,
        notes: refundNotes,
      });
      showToast(`Remboursement de ${formatFCFA(amountVal)} enregistré pour ${refundModalOrder.order_number}.`);
      closeRefundModal();
      fetchOrders();
      if (detailOrder && detailOrder.order_number === refundModalOrder.order_number) {
        openDetailModal(detailOrder.order_number);
      }
    } catch (err) {
      alert("Erreur lors de l'enregistrement du remboursement: " + (err.response?.data?.error || err.message));
    } finally {
      setIsProcessingRefund(false);
    }
  };

  // 5. Cancel Order Handler
  const handleCancelOrderSubmit = async (e) => {
    e.preventDefault();
    if (!cancelModalOrder) return;
    setIsCancelling(true);
    try {
      await adminService.cancelOrder(
        cancelModalOrder.order_number,
        cancelReason.trim() || 'Annulation administrative'
      );
      showToast(`Commande ${cancelModalOrder.order_number} annulée et stock réservé restitué.`);
      const cancelledOrderNum = cancelModalOrder.order_number;
      setCancelModalOrder(null);
      fetchOrders();
      if (detailOrder && detailOrder.order_number === cancelledOrderNum) {
        openDetailModal(cancelledOrderNum);
      }
    } catch (err) {
      alert("Erreur lors de l'annulation: " + (err.response?.data?.error || err.message));
    } finally {
      setIsCancelling(false);
    }
  };

  // Helper badges
  const getFulfillmentBadge = (status) => {
    switch (status) {
      case 'DELIVERED':
        return <span className={`${styles.statusBadge} ${styles.paidBadge}`}>✓ Livrée</span>;
      case 'OUT_FOR_DELIVERY':
        return <span className={`${styles.statusBadge} ${styles.warningBadge}`}>En Cours de Livraison</span>;
      case 'DISPATCHED_TO_AGENCY':
        return <span className={`${styles.statusBadge}`} style={{ background: '#E3F2FD', color: '#1565C0' }}>En Agence Régionale</span>;
      case 'PROCESSING':
        return <span className={`${styles.statusBadge}`} style={{ background: '#FFF8E1', color: '#F57F17' }}>En Préparation Showroom</span>;
      case 'CANCELLED':
        return <span className={`${styles.statusBadge} ${styles.dangerBadge}`}>Annulée</span>;
      default:
        return <span className={styles.statusBadge}>{status || 'En attente'}</span>;
    }
  };

  const getPaymentBadge = (status) => {
    switch (status) {
      case 'PAID':
        return <span className={`${styles.statusBadge} ${styles.paidBadge}`}>Payé</span>;
      case 'PENDING':
        return <span className={`${styles.statusBadge} ${styles.warningBadge}`}>En Attente Paiement</span>;
      case 'REFUNDED':
        return <span className={`${styles.statusBadge}`} style={{ background: '#EDE7F6', color: '#512DA8' }}>Remboursé</span>;
      case 'FAILED':
        return <span className={`${styles.statusBadge} ${styles.dangerBadge}`}>Échoué</span>;
      default:
        return <span className={styles.statusBadge}>{status || '—'}</span>;
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Gestion des Commandes Clients & Expéditions</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Suivi des flux logistiques (Douala, Yaoundé, Buea, agences interurbaines), fiches d'expédition et notes internes.
          </p>
        </div>
      </div>

      {feedbackMsg && (
        <div style={{ padding: '12px 16px', background: 'rgba(46, 125, 50, 0.1)', color: 'var(--color-success)', marginBottom: '16px', borderRadius: '4px', fontWeight: 600 }}>
          ✓ {feedbackMsg}
        </div>
      )}

      {/* Toolbar & Filters */}
      <div className={styles.toolbar}>
        <form onSubmit={handleSearchSubmit} className={styles.searchBox}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Rechercher référence, nom client, WhatsApp..."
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
            <option value="">Tous les statuts expédition</option>
            <option value="PROCESSING">En Préparation (Showroom)</option>
            <option value="DISPATCHED_TO_AGENCY">En Agence (Buca / Touristique)</option>
            <option value="OUT_FOR_DELIVERY">En Cours de Livraison (Coursier)</option>
            <option value="DELIVERED">Livrée & Conforme</option>
            <option value="CANCELLED">Annulée (Stock Libéré)</option>
          </select>

          <select
            className={styles.selectInput}
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
          >
            <option value="">Tous statuts paiement</option>
            <option value="PAID">Payé</option>
            <option value="PENDING">En attente de paiement</option>
            <option value="REFUNDED">Remboursé</option>
          </select>

          <select
            className={styles.selectInput}
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
          >
            <option value="">Toutes les destinations</option>
            <option value="Douala">Douala</option>
            <option value="Yaoundé">Yaoundé</option>
            <option value="Buea">Buea</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: '60px 0', display: 'flex', justifyContent: 'center' }}>
          <Spinner size="lg" />
        </div>
      ) : orders.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
          Aucune commande correspondant aux filtres sélectionnés.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Référence</th>
              <th>Date</th>
              <th>Client</th>
              <th>Produits</th>
              <th>Adresse de Livraison</th>
              <th>Montant Total</th>
              <th>Mode & Statut Paiement</th>
              <th>Statut Commande</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id || o.order_number}>
                <td style={{ fontWeight: 700, color: 'var(--color-charcoal)' }}>
                  {o.order_number}
                  {o.carrier_name && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-muted-grey)' }}>
                      🚚 {o.carrier_name} {o.tracking_number ? `(${o.tracking_number})` : ''}
                    </div>
                  )}
                </td>
                <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                  {o.created_at ? new Date(o.created_at).toLocaleDateString('fr-FR') : '—'}
                </td>
                <td>
                  <div style={{ fontWeight: 600 }}>{o.customer_name || 'Client FARÉL'}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-muted-grey)' }}>
                    {o.customer_phone}
                  </div>
                </td>
                <td style={{ maxWidth: '210px', fontSize: '0.8rem' }}>
                  {Array.isArray(o.products_summary) && o.products_summary.length > 0 ? (
                    o.products_summary.map((p, idx) => (
                      <div key={idx} style={{ marginBottom: '2px' }}>
                        <strong>{p.quantity}×</strong> {p.product_name}
                      </div>
                    ))
                  ) : (
                    <span style={{ color: 'var(--color-muted-grey)' }}>
                      {o.items_count ? `${o.items_count} article(s)` : '—'}
                    </span>
                  )}
                </td>
                <td>
                  <div style={{ fontWeight: 500 }}>
                    {o.shipping_address?.city || o.destination_city || 'Douala'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-muted-grey)' }}>
                    {o.shipping_address?.neighborhood || o.shipping_address?.quarter || 'Centre'}
                  </div>
                </td>
                <td style={{ fontWeight: 700, color: 'var(--color-charcoal)', whiteSpace: 'nowrap' }}>
                  {formatFCFA(o.total_amount)}
                </td>
                <td>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px', color: 'var(--color-charcoal)' }}>
                    {o.payment_method || 'Mobile Money / Carte'}
                  </div>
                  {getPaymentBadge(o.payment_status)}
                </td>
                <td>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                    {getFulfillmentBadge(o.fulfillment_status)}
                    {o.order_status && (
                      <span style={{ fontSize: '0.7rem', color: 'var(--color-muted-grey)' }}>
                        État : {o.order_status}
                      </span>
                    )}
                  </div>
                </td>
                <td style={{ textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openDetailModal(o.order_number)}
                      title="Consulter la fiche complète de la commande"
                    >
                      Détails
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openShipmentModal(o)}
                      title="Assigner un coursier ou agence"
                    >
                      🚚 Colis
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openStatusModal(o)}
                      title="Mettre à jour le statut logistique"
                    >
                      Statut
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* 1. Full Order Detail Modal */}
      {detailOrder && (
        <div className={styles.modalOverlay} onClick={closeDetailModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '820px' }}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalTitle}>Dossier Commande {detailOrder.order_number}</h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-muted-grey)' }}>
                  Passée le {new Date(detailOrder.created_at).toLocaleString('fr-FR')}
                </span>
              </div>
              <button className={styles.closeBtn} onClick={closeDetailModal}>×</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '16px' }}>
              {/* Customer Box */}
              <div style={{ background: '#F9F9F9', padding: '14px', borderRadius: '4px' }}>
                <h4 style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: '8px', color: 'var(--color-charcoal)' }}>
                  👤 Client & Coordonnées
                </h4>
                <div style={{ fontSize: '0.85rem' }}><strong>Nom :</strong> {detailOrder.customer_name}</div>
                <div style={{ fontSize: '0.85rem', marginTop: '3px' }}><strong>WhatsApp :</strong> {detailOrder.customer_phone}</div>
                <div style={{ fontSize: '0.85rem', marginTop: '3px' }}><strong>Email :</strong> {detailOrder.customer_email || '—'}</div>
              </div>

              {/* Delivery Box */}
              <div style={{ background: '#F9F9F9', padding: '14px', borderRadius: '4px' }}>
                <h4 style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: '8px', color: 'var(--color-charcoal)' }}>
                  📍 Lieu & Mode de Livraison
                </h4>
                <div style={{ fontSize: '0.85rem' }}>
                  <strong>Destination :</strong> {detailOrder.shipping_address?.city || 'Douala'} — {detailOrder.shipping_address?.neighborhood || detailOrder.shipping_address?.quarter || 'Bonapriso'}
                </div>
                <div style={{ fontSize: '0.85rem', marginTop: '3px' }}>
                  <strong>Adresse / Repère :</strong> {detailOrder.shipping_address?.landmark || detailOrder.shipping_address?.street_address || 'Remis en main propre'}
                </div>
                <div style={{ fontSize: '0.85rem', marginTop: '3px' }}>
                  <strong>Transporteur assigné :</strong> {detailOrder.carrier_name || 'Non assigné'} {detailOrder.tracking_number ? `(${detailOrder.tracking_number})` : ''}
                </div>
              </div>
            </div>

            {/* Articles List */}
            <div style={{ marginTop: '18px' }}>
              <h4 style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: '8px' }}>
                📦 Articles Commandés ({detailOrder.items?.length || 0})
              </h4>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Article</th>
                    <th>SKU</th>
                    <th>Prix Unitaire</th>
                    <th>Quantité</th>
                    <th style={{ textAlign: 'right' }}>Total Ligne</th>
                  </tr>
                </thead>
                <tbody>
                  {detailOrder.items?.map((item, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{item.product_name}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--color-muted-grey)' }}>{item.sku || item.variant_sku}</td>
                      <td>{formatFCFA(item.unit_price)}</td>
                      <td>{item.quantity}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatFCFA(item.total_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px', gap: '24px', fontSize: '0.9rem' }}>
                <div>Frais de Livraison : <strong>{formatFCFA(detailOrder.shipping_fee || 0)}</strong></div>
                <div>Total Facturé : <strong style={{ fontSize: '1.1rem', color: 'var(--color-charcoal)' }}>{formatFCFA(detailOrder.total_amount)}</strong></div>
              </div>
            </div>

            {/* Status History & Internal Staff Notes */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '18px' }}>
              {/* History Timeline */}
              <div style={{ background: '#FAFAFA', padding: '12px', borderRadius: '4px', maxHeight: '200px', overflowY: 'auto' }}>
                <h4 style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px' }}>📜 Historique des Statuts</h4>
                {detailOrder.status_history?.length === 0 ? (
                  <p style={{ fontSize: '0.78rem', color: 'var(--color-muted-grey)' }}>Aucun événement consigné.</p>
                ) : (
                  detailOrder.status_history?.map((sh, idx) => (
                    <div key={idx} style={{ fontSize: '0.78rem', borderBottom: '1px solid #EEE', padding: '4px 0' }}>
                      <span style={{ fontWeight: 600 }}>{sh.status}</span> • {sh.actor_name || 'Staff'} ({new Date(sh.created_at).toLocaleDateString('fr-FR')})
                      <div style={{ color: 'var(--color-muted-grey)' }}>{sh.comment}</div>
                    </div>
                  ))
                )}
              </div>

              {/* Internal Notes */}
              <div style={{ background: '#FFFDE7', padding: '12px', borderRadius: '4px' }}>
                <h4 style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: '6px', color: '#F57F17' }}>
                  🔒 Notes Internes Staff (Confidentiel)
                </h4>
                <div style={{ fontSize: '0.78rem', maxHeight: '110px', overflowY: 'auto', whiteSpace: 'pre-wrap', marginBottom: '8px' }}>
                  {detailOrder.internal_notes || "Aucune note interne pour cette commande."}
                </div>

                <form onSubmit={handleAddNote} style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="Ajouter une consigne..."
                    style={{ fontSize: '0.8rem', padding: '6px 8px' }}
                    value={newInternalNote}
                    onChange={(e) => setNewInternalNote(e.target.value)}
                  />
                  <Button type="submit" variant="primary" size="sm" disabled={isSubmittingNote}>
                    Ajouter
                  </Button>
                </form>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px', paddingTop: '12px', borderTop: '1px solid #EEE' }}>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openShipmentModal(detailOrder)}
                >
                  🚚 Gérer Expédition
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openRefundModal(detailOrder)}
                  style={{ color: '#512DA8' }}
                >
                  💰 Remboursement
                </Button>
                {detailOrder.order_status !== 'CANCELLED' && detailOrder.order_status !== 'REFUNDED' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setCancelModalOrder(detailOrder);
                      setCancelReason('');
                    }}
                    style={{ color: '#C62828', borderColor: '#C62828' }}
                  >
                    ✕ Annuler Commande
                  </Button>
                )}
              </div>

              <Button variant="ghost" size="sm" onClick={closeDetailModal}>
                Fermer la Fiche
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Shipment Assignment Modal */}
      {shipmentModalOrder && (
        <div className={styles.modalOverlay} onClick={closeShipmentModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Assignation Expédition — {shipmentModalOrder.order_number}</h3>
              <button className={styles.closeBtn} onClick={closeShipmentModal}>×</button>
            </div>

            <form onSubmit={handleAssignShipment} style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}>
              <div>
                <label className={styles.formLabel}>Transporteur Partenaire *</label>
                <select
                  className={styles.selectInput}
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  required
                >
                  <option value="Coursier Privé Douala">Coursier Privé Douala (Livraison Porte-à-Porte)</option>
                  <option value="Coursier Express Yaoundé">Coursier Express Yaoundé (Porte-à-Porte)</option>
                  <option value="Buca Voyages VIP Douala">Buca Voyages VIP (Douala - Yaoundé)</option>
                  <option value="Touristique Express VIP">Touristique Express VIP (Yaoundé / Grand-Nord)</option>
                  <option value="Finexs Voyages">Finexs Voyages (Douala - Yaoundé)</option>
                  <option value="Moundo Trans Buea">Moundo Trans (Douala - Buea - Limbe)</option>
                  <option value="Autre Transporteur Agréé">Autre Transporteur Agréé</option>
                </select>
              </div>

              <div>
                <label className={styles.formLabel}>Numéro de Suivi / Référence Bordereau *</label>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder="Ex : BUCA-DLA-88421 / EXP-FRL-2026"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className={styles.formLabel}>Instructions Spéciales d'Expédition</label>
                <textarea
                  className={styles.formInput}
                  rows="2"
                  placeholder="Ex : Colis sous scellé sécurisé FARÉL, remise contre signature et carte d'identité."
                  value={shipmentNotes}
                  onChange={(e) => setShipmentNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <Button type="button" variant="outline" size="sm" onClick={closeShipmentModal}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isAssigningShipment}>
                  {isAssigningShipment ? 'Validation...' : 'Valider l\'Expédition'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Status Modal */}
      {statusModalOrder && (
        <div className={styles.modalOverlay} onClick={closeStatusModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Changer le Statut — {statusModalOrder.order_number}</h3>
              <button className={styles.closeBtn} onClick={closeStatusModal}>×</button>
            </div>

            <form onSubmit={handleUpdateStatus} style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}>
              <div>
                <label className={styles.formLabel}>Nouveau Statut de Commande *</label>
                <select
                  className={styles.selectInput}
                  value={newFulfillment}
                  onChange={(e) => setNewFulfillment(e.target.value)}
                  required
                >
                  <option value="PROCESSING">En Préparation au Showroom</option>
                  <option value="DISPATCHED_TO_AGENCY">Déposé en Agence Voyage (Buca/Touristique)</option>
                  <option value="OUT_FOR_DELIVERY">En Cours de Livraison vers le Client</option>
                  <option value="DELIVERED">Livrée & Reçue par le Client</option>
                  <option value="CANCELLED">Annuler la Commande (Restitution Stock)</option>
                </select>
              </div>

              <div>
                <label className={styles.formLabel}>Commentaire / Motif du changement</label>
                <textarea
                  className={styles.formInput}
                  rows="2"
                  placeholder="Ex : Confirmé par appel WhatsApp avec le client."
                  value={statusComment}
                  onChange={(e) => setStatusComment(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <Button type="button" variant="outline" size="sm" onClick={closeStatusModal}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isUpdatingStatus}>
                  {isUpdatingStatus ? 'Mise à jour...' : 'Confirmer'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Refund Modal */}
      {refundModalOrder && (
        <div className={styles.modalOverlay} onClick={closeRefundModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Enregistrer Remboursement — {refundModalOrder.order_number}</h3>
              <button className={styles.closeBtn} onClick={closeRefundModal}>×</button>
            </div>

            <form onSubmit={handleProcessRefund} style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}>
              <div>
                <label className={styles.formLabel}>Montant à Rembourser (FCFA) *</label>
                <input
                  type="number"
                  min="1"
                  step="100"
                  className={styles.formInput}
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className={styles.formLabel}>Motif Validé *</label>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder="Ex : Retour pièce sous 14 jours conforme"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className={styles.formLabel}>Notes Comptables / Mode de Remboursement</label>
                <textarea
                  className={styles.formInput}
                  rows="2"
                  placeholder="Ex : Virement bancaire initié vers le compte UBA du client."
                  value={refundNotes}
                  onChange={(e) => setRefundNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <Button type="button" variant="outline" size="sm" onClick={closeRefundModal}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isProcessingRefund} style={{ background: '#512DA8', borderColor: '#512DA8' }}>
                  {isProcessingRefund ? 'Enregistrement...' : 'Valider le Remboursement'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Cancel Order Modal */}
      {cancelModalOrder && (
        <div className={styles.modalOverlay} onClick={() => setCancelModalOrder(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Annuler la Commande — {cancelModalOrder.order_number}</h3>
              <button className={styles.closeBtn} onClick={() => setCancelModalOrder(null)}>×</button>
            </div>

            <form onSubmit={handleCancelOrderSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px' }}>
              <p style={{ fontSize: '0.84rem', color: 'var(--color-muted-grey)' }}>
                L'annulation libérera automatiquement les articles réservés en stock dans une transaction atomique.
              </p>

              <div>
                <label className={styles.formLabel}>Motif d'Annulation *</label>
                <textarea
                  className={styles.formInput}
                  rows="2"
                  placeholder="Ex : Client injoignable après 3 tentatives / Demande client avant expédition."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                <Button type="button" variant="outline" size="sm" onClick={() => setCancelModalOrder(null)}>
                  Retour
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isCancelling} style={{ background: '#C62828', borderColor: '#C62828' }}>
                  {isCancelling ? 'Annulation...' : 'Confirmer l\'Annulation'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
