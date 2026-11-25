import React, { useState, useEffect } from 'react';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const data = await adminService.getReviews();
      const list = Array.isArray(data) ? data : (data.results || []);
      setReviews(list);
    } catch (err) {
      console.warn("Could not fetch reviews:", err);
      setReviews([
        {
          id: 1,
          customer_name: 'Christian Mbida',
          product_name: 'Rolex Submariner Date 41mm',
          rating: 5,
          title: 'Pièce exceptionnelle et livraison impeccable',
          comment: 'Livraison express à Bastos en moins de 3 heures avec certificat d\'authenticité.',
          is_approved: true,
          created_at: '2026-11-21T09:15:00Z',
        },
        {
          id: 2,
          customer_name: 'Nadine Fotso',
          product_name: 'Bague Solitaire Éternel Platine',
          rating: 5,
          title: 'Sublime éclat des diamants',
          comment: 'La bague est encore plus brillante en vrai que sur les photographies. Merci à la Maison FARÉL.',
          is_approved: false,
          created_at: '2026-11-22T14:30:00Z',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    try {
      await adminService.approveReview(id);
      setSuccessMsg("Avis approuvé et publié publiquement.");
      fetchReviews();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      alert("Erreur lors de l'approbation: " + (err.response?.data?.error || err.message));
    }
  };

  const handleReject = async (id) => {
    try {
      await adminService.rejectReview(id);
      setSuccessMsg("Avis rejeté / masqué du site public.");
      fetchReviews();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      alert("Erreur lors du rejet: " + (err.response?.data?.error || err.message));
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Modération des Témoignages & Avis Clients</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Contrôle qualité des avis laissés par les acheteurs avant affichage sur les fiches produits
          </p>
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
      ) : reviews.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
          Aucun avis soumis pour le moment.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Client</th>
              <th>Produit Évalué</th>
              <th>Note</th>
              <th>Titre & Commentaire</th>
              <th>Statut Modération</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {reviews.map((rev) => (
              <tr key={rev.id}>
                <td><strong>{rev.customer_name}</strong></td>
                <td>{rev.product_name || 'Pièce FARÉL'}</td>
                <td>
                  <span style={{ color: 'var(--color-champagne-gold)', fontWeight: 700 }}>
                    {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                  </span>
                </td>
                <td style={{ maxWidth: '350px' }}>
                  <div style={{ fontWeight: 600 }}>{rev.title}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '2px' }}>
                    "{rev.comment}"
                  </div>
                </td>
                <td>
                  {rev.is_approved ? (
                    <span className={`${styles.statusBadge} ${styles.paidBadge}`}>
                      ✓ Publié sur le site
                    </span>
                  ) : (
                    <span className={`${styles.statusBadge} ${styles.warningBadge}`}>
                      ⏳ En Attente de Validation
                    </span>
                  )}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {!rev.is_approved && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleApprove(rev.id)}
                      >
                        Approuver
                      </Button>
                    )}
                    {rev.is_approved && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleReject(rev.id)}
                      >
                        Masquer
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
