import React, { useState, useEffect } from 'react';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Response Modal State
  const [replyReview, setReplyReview] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [isReplying, setIsReplying] = useState(false);

  useEffect(() => {
    fetchReviews();
  }, [statusFilter]);

  const showToast = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter !== '') params.is_approved = statusFilter;
      if (searchTerm) params.search = searchTerm;
      const data = await adminService.getReviews(params);
      const list = Array.isArray(data) ? data : (data.results || []);
      setReviews(list);
    } catch (err) {
      console.warn('Could not fetch reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    try {
      await adminService.approveReview(id);
      showToast('Avis approuvé et publié publiquement.');
      fetchReviews();
    } catch (err) {
      alert("Erreur lors de l'approbation: " + (err.response?.data?.error || err.message));
    }
  };

  const handleReject = async (id) => {
    try {
      await adminService.rejectReview(id);
      showToast('Avis masqué du site public.');
      fetchReviews();
    } catch (err) {
      alert('Erreur lors du masquage: ' + (err.response?.data?.error || err.message));
    }
  };

  const openReplyModal = (rev) => {
    setReplyReview(rev);
    setReplyText(rev.admin_response || '');
  };

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    if (!replyReview || !replyText.trim()) return;
    setIsReplying(true);
    try {
      await adminService.respondReview(replyReview.id, replyText.trim());
      showToast('Réponse officielle Maison FARÉL enregistrée.');
      setReplyReview(null);
      fetchReviews();
    } catch (err) {
      alert("Erreur lors de l'envoi de la réponse: " + (err.response?.data?.error || err.message));
    } finally {
      setIsReplying(false);
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Modération des Témoignages & Avis Clients</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Contrôle qualité, publication/masquage et réponse officielle de la conciergerie Maison FARÉL.
          </p>
        </div>
      </div>

      {successMsg && (
        <div style={{ padding: '12px 16px', background: 'rgba(46, 125, 50, 0.1)', color: 'var(--color-success)', marginBottom: '16px', borderRadius: '4px', fontWeight: 600 }}>
          ✓ {successMsg}
        </div>
      )}

      <div className={styles.toolbar}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchReviews();
          }}
          className={styles.searchBox}
        >
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Rechercher auteur, titre, produit..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Button type="submit" variant="ghost" size="sm">Rechercher</Button>
        </form>

        <div className={styles.filterGroup}>
          <select
            className={styles.selectInput}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Tous les avis</option>
            <option value="true">Publiés sur le site</option>
            <option value="false">Masqués / En attente</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: '60px 0', display: 'flex', justifyContent: 'center' }}>
          <Spinner size="lg" />
        </div>
      ) : reviews.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
          Aucun avis client trouvé.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Client</th>
              <th>Produit Évalué</th>
              <th>Note</th>
              <th>Avis & Réponse Maison FARÉL</th>
              <th>Statut</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {reviews.map((rev) => (
              <tr key={rev.id}>
                <td>
                  <strong>{rev.author_name || rev.customer_name || 'Client'}</strong>
                  {rev.is_verified_purchase && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-success)', fontWeight: 600 }}>
                      ✓ Achat vérifié
                    </div>
                  )}
                </td>
                <td>{rev.product_name || 'Pièce FARÉL'}</td>
                <td>
                  <span style={{ color: 'var(--color-champagne-gold)', fontWeight: 700 }}>
                    {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                  </span>
                </td>
                <td style={{ maxWidth: '380px' }}>
                  <div style={{ fontWeight: 600 }}>{rev.title}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '2px' }}>
                    "{rev.comment}"
                  </div>
                  {rev.admin_response && (
                    <div style={{ marginTop: '8px', padding: '8px 10px', background: '#FAF7F0', borderLeft: '3px solid var(--color-champagne-gold)', fontSize: '0.78rem' }}>
                      <strong>Réponse Maison FARÉL</strong>
                      {rev.responded_by_name ? ` (${rev.responded_by_name})` : ''} : {rev.admin_response}
                    </div>
                  )}
                </td>
                <td>
                  {rev.is_approved ? (
                    <span className={`${styles.statusBadge} ${styles.paidBadge}`}>✓ Publié</span>
                  ) : (
                    <span className={`${styles.statusBadge} ${styles.warningBadge}`}>Masqué</span>
                  )}
                </td>
                <td style={{ textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                    <Button variant="ghost" size="sm" onClick={() => openReplyModal(rev)}>
                      💬 {rev.admin_response ? 'Éditer réponse' : 'Répondre'}
                    </Button>
                    {!rev.is_approved ? (
                      <Button variant="primary" size="sm" onClick={() => handleApprove(rev.id)}>
                        Publier
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => handleReject(rev.id)}>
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

      {/* Official Response Modal */}
      {replyReview && (
        <div className={styles.modalOverlay} onClick={() => setReplyReview(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Réponse Officielle — {replyReview.author_name || replyReview.customer_name}</h3>
              <button className={styles.closeBtn} onClick={() => setReplyReview(null)}>×</button>
            </div>

            <form onSubmit={handleReplySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '14px' }}>
              <div style={{ background: '#F9F9F9', padding: '10px', borderRadius: '4px', fontSize: '0.82rem' }}>
                <strong>{replyReview.title}</strong>
                <div style={{ color: 'var(--color-muted-grey)', marginTop: '4px' }}>"{replyReview.comment}"</div>
              </div>

              <div>
                <label className={styles.formLabel}>Réponse de la Maison FARÉL *</label>
                <textarea
                  className={styles.formInput}
                  rows="4"
                  placeholder="Ex : Merci infiniment pour votre confiance. La Maison FARÉL reste à votre disposition pour l'entretien de votre garde-temps."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <Button type="button" variant="outline" size="sm" onClick={() => setReplyReview(null)}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isReplying}>
                  {isReplying ? 'Publication...' : 'Enregistrer la Réponse'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
