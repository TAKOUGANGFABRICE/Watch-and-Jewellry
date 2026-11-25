import React, { useState, useEffect } from 'react';
import { formatFCFA } from '@/utils/currency';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Variant Creation Modal
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [variantSku, setVariantSku] = useState('');
  const [variantTitle, setVariantTitle] = useState('');
  const [priceOverride, setPriceOverride] = useState('');
  const [initialStock, setInitialStock] = useState('5');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const data = await adminService.getProducts();
      const list = Array.isArray(data) ? data : (data.results || []);
      setProducts(list);
    } catch (err) {
      console.warn("Could not fetch products from API:", err);
    } finally {
      setLoading(false);
    }
  };

  const openAddVariantModal = (product) => {
    setSelectedProduct(product);
    setVariantSku(`${product.brand?.toUpperCase().slice(0, 3)}-VAR-${Date.now().toString().slice(-4)}`);
    setVariantTitle('');
    setPriceOverride('');
    setInitialStock('5');
  };

  const closeVariantModal = () => {
    setSelectedProduct(null);
  };

  const handleAddVariantSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setIsSubmitting(true);
    try {
      await adminService.addProductVariant(selectedProduct.id, {
        sku: variantSku,
        title: variantTitle,
        price_override: priceOverride ? parseFloat(priceOverride) : null,
        initial_stock: parseInt(initialStock, 10) || 5,
      });
      setSuccessMsg(`Variante ${variantSku} ajoutée avec succès.`);
      closeVariantModal();
      fetchProducts();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      alert("Erreur: " + (err.response?.data?.error || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Catalogue Montres & Haute Joaillerie ({products.length})</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Gestion des fiches produits, références horlogères et création de déclinaisons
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
      ) : products.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
          Aucun produit dans le catalogue pour le moment.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Visuel</th>
              <th>Maison / Marque</th>
              <th>Nom du Modèle</th>
              <th>Département</th>
              <th>Prix de Base (FCFA)</th>
              <th>Variantes Enregistrées</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((prod) => (
              <tr key={prod.id}>
                <td>
                  <img
                    src={prod.primary_image || 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=150&q=80'}
                    alt={prod.name}
                    style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: '2px', border: '1px solid #eee' }}
                  />
                </td>
                <td style={{ fontWeight: 600 }}>{prod.brand}</td>
                <td>
                  <div style={{ fontWeight: 500 }}>{prod.name}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--color-muted-grey)' }}>
                    Réf : {prod.slug}
                  </div>
                </td>
                <td>
                  <span className={styles.statusBadge} style={{ background: '#F0EBE1', color: '#6A5636' }}>
                    {prod.department_type === 'WATCH' ? 'Horlogerie' : 'Joaillerie'}
                  </span>
                </td>
                <td style={{ fontWeight: 700 }}>{formatFCFA(prod.base_price)}</td>
                <td>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    {prod.variants && prod.variants.length > 0 ? (
                      prod.variants.map((v) => (
                        <span key={v.sku} style={{ fontSize: '0.78rem', color: 'var(--color-charcoal)' }}>
                          • <strong>{v.sku}</strong> ({v.title}) - Stock: {v.stock_available ?? 0}
                        </span>
                      ))
                    ) : (
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-muted-grey)' }}>
                        Aucune variante
                      </span>
                    )}
                  </div>
                </td>
                <td>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openAddVariantModal(prod)}
                  >
                    + Variante
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Add Variant Modal */}
      {selectedProduct && (
        <div className={styles.modalOverlay} onClick={closeVariantModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                Ajouter une Déclinaison : {selectedProduct.name}
              </h3>
              <button
                onClick={closeVariantModal}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddVariantSubmit}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Code SKU Unique :</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={variantSku}
                    onChange={(e) => setVariantSku(e.target.value)}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Titre de la Variante (Matière / Diamètre / Couleur) :</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="Ex: Or Jaune 18K - Cadran Vert Malachite"
                    value={variantTitle}
                    onChange={(e) => setVariantTitle(e.target.value)}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Prix Spécifique (FCFA) [Optionnel - sinon prix de base appliqué] :</label>
                  <input
                    type="number"
                    className={styles.formInput}
                    placeholder={`Prix de base: ${selectedProduct.base_price}`}
                    value={priceOverride}
                    onChange={(e) => setPriceOverride(e.target.value)}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Stock Initial Disponible (Douala Showroom) :</label>
                  <input
                    type="number"
                    className={styles.formInput}
                    min="1"
                    value={initialStock}
                    onChange={(e) => setInitialStock(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <Button type="button" variant="ghost" size="sm" onClick={closeVariantModal}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? 'Création...' : 'Enregistrer la Déclinaison'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
