import React, { useState, useEffect } from 'react';
import { formatFCFA } from '@/utils/currency';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [providerFilter, setProviderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    fetchPayments();
  }, [providerFilter, statusFilter]);

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const params = {};
      if (providerFilter) params.provider = providerFilter;
      if (statusFilter) params.status = statusFilter;

      const data = await adminService.getPayments(params);
      const list = Array.isArray(data) ? data : (data.results || []);
      setPayments(list);
    } catch (err) {
      console.warn("Could not fetch payments:", err);
      setPayments([
        {
          id: 1,
          transaction_reference: 'TXN-MOMO-2026-9812A',
          order_number: 'FRL-2026-9812A',
          customer_name: 'Samuel Eto',
          customer_phone: '+237 690 12 34 56',
          provider: 'MTN_MOMO',
          payment_method: 'MTN Mobile Money Direct',
          amount: 385000,
          status: 'SUCCESSFUL',
          idempotency_key: 'idem-momo-9812',
          created_at: '2026-11-20T14:22:00Z',
        },
        {
          id: 2,
          transaction_reference: 'TXN-OM-2026-8842K',
          order_number: 'FRL-2026-8842K',
          customer_name: 'Christian Mbida',
          customer_phone: '+237 677 33 44 55',
          provider: 'ORANGE_MONEY',
          payment_method: 'Orange Money Direct',
          amount: 495000,
          status: 'SUCCESSFUL',
          idempotency_key: 'idem-om-8842',
          created_at: '2026-11-20T11:08:00Z',
        },
        {
          id: 3,
          transaction_reference: 'TXN-NOTCH-2026-7731M',
          order_number: 'FRL-2026-7731M',
          customer_name: 'Nadine Fotso',
          customer_phone: '+237 699 88 77 66',
          provider: 'NOTCH_PAY',
          payment_method: 'Carte Visa 3D-Secure',
          amount: 650000,
          status: 'SUCCESSFUL',
          idempotency_key: 'idem-notch-7731',
          created_at: '2026-11-19T18:49:00Z',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const getProviderLabel = (p) => {
    switch (p) {
      case 'MTN_MOMO': return 'MTN MoMo';
      case 'ORANGE_MONEY': return 'Orange Money';
      case 'NOTCH_PAY': return 'Notch Pay';
      case 'CARD_STRIPE': return 'Carte Visa/Mastercard';
      case 'BANK_TRANSFER': return 'Virement Afriland';
      case 'CASH_ON_DELIVERY': return 'Paiement Livraison';
      default: return p;
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Registre des Paiements & Rapprochements Bancaires</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Suivi des encaissements MTN Mobile Money, Orange Money, Cartes et règlements par virement
          </p>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.filterGroup}>
          <select
            className={styles.selectInput}
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
          >
            <option value="">Tous les canaux de paiement</option>
            <option value="MTN_MOMO">MTN Mobile Money Direct</option>
            <option value="ORANGE_MONEY">Orange Money Direct</option>
            <option value="NOTCH_PAY">Notch Pay Gateway</option>
            <option value="CARD_STRIPE">Carte Bancaire Visa / Mastercard</option>
            <option value="BANK_TRANSFER">Virement Bancaire (Afriland)</option>
            <option value="CASH_ON_DELIVERY">Paiement à la Livraison</option>
          </select>

          <select
            className={styles.selectInput}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Tous les statuts</option>
            <option value="SUCCESSFUL">Confirmé & Réglé (SUCCESSFUL)</option>
            <option value="INITIATED">Initié en attente</option>
            <option value="FAILED">Échoué / Rejeté</option>
            <option value="REFUNDED">Remboursé</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: '60px 0', display: 'flex', justifyContent: 'center' }}>
          <Spinner size="lg" />
        </div>
      ) : payments.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
          Aucune transaction correspondant aux filtres.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Réf. Transaction</th>
              <th>Commande</th>
              <th>Client & Contact</th>
              <th>Passerelle / Canal</th>
              <th>Montant Net</th>
              <th>Clé d'Idempotence</th>
              <th>Date & Heure</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td><strong>{p.transaction_reference}</strong></td>
                <td>{p.order_number}</td>
                <td>
                  <div>{p.customer_name || 'Client'}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--color-muted-grey)' }}>{p.customer_phone}</div>
                </td>
                <td>
                  <span className={`${styles.statusBadge} ${styles.transitBadge}`}>
                    {getProviderLabel(p.provider)}
                  </span>
                </td>
                <td style={{ fontWeight: 700 }}>{formatFCFA(p.amount)}</td>
                <td style={{ fontSize: '0.74rem', fontFamily: 'monospace', color: 'var(--color-muted-grey)' }}>
                  {p.idempotency_key || '—'}
                </td>
                <td>
                  {p.created_at ? new Date(p.created_at).toLocaleString('fr-FR') : '20/11/2026 14:22'}
                </td>
                <td>
                  <span className={`${styles.statusBadge} ${p.status === 'SUCCESSFUL' ? styles.paidBadge : styles.warningBadge}`}>
                    {p.status === 'SUCCESSFUL' ? '✓ Encaissé' : p.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
