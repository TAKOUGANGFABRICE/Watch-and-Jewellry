import React, { useState, useEffect } from 'react';
import { formatFCFA } from '@/utils/currency';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [viewingProduct, setViewingProduct] = useState(null);
  const [variantModalProduct, setVariantModalProduct] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    brand: '',
    category: '',
    department_type: 'WATCH',
    base_price: '',
    discount_price: '',
    gender: 'UNISEX',
    material: '',
    colour: '',
    short_description: '',
    description: '',
    is_featured: false,
    is_active: true,
    initial_sku: '',
    initial_stock: 5,
    image_url: '',
  });

  // Variant Modal Form State
  const [variantSku, setVariantSku] = useState('');
  const [variantTitle, setVariantTitle] = useState('');
  const [variantPriceOverride, setVariantPriceOverride] = useState('');
  const [variantStock, setVariantStock] = useState('5');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchInitialData();
  }, [departmentFilter, activeFilter]);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const params = {};
      if (departmentFilter) params.department_type = departmentFilter;
      if (activeFilter) params.is_active = activeFilter;
      if (searchTerm) params.search = searchTerm;

      const [prodsData, catsData] = await Promise.all([
        adminService.getProducts(params),
        adminService.getCategories(),
      ]);

      setProducts(Array.isArray(prodsData) ? prodsData : (prodsData.results || []));
      setCategories(Array.isArray(catsData) ? catsData : (catsData.results || []));
    } catch (err) {
      console.warn("Could not fetch products/categories from backend:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchInitialData();
  };

  const resetForm = () => {
    setFormData({
      name: '',
      brand: '',
      category: categories[0]?.id || '',
      department_type: 'WATCH',
      base_price: '',
      discount_price: '',
      gender: 'UNISEX',
      material: '',
      colour: '',
      short_description: '',
      description: '',
      is_featured: false,
      is_active: true,
      initial_sku: '',
      initial_stock: 5,
      image_url: '',
    });
  };

  const openCreateModal = () => {
    resetForm();
    setIsCreateModalOpen(true);
  };

  const openEditModal = (prod) => {
    setEditingProduct(prod);
    setFormData({
      name: prod.name,
      brand: prod.brand,
      category: prod.category || '',
      department_type: prod.department_type || 'WATCH',
      base_price: prod.base_price,
      discount_price: prod.discount_price || '',
      gender: prod.gender || 'UNISEX',
      material: prod.material || '',
      colour: prod.colour || '',
      short_description: prod.short_description || '',
      description: prod.description || '',
      is_featured: prod.is_featured,
      is_active: prod.is_active,
      initial_sku: '',
      initial_stock: 5,
      image_url: prod.primary_image_url || '',
    });
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        base_price: parseFloat(formData.base_price),
        discount_price: formData.discount_price ? parseFloat(formData.discount_price) : null,
      };

      if (editingProduct) {
        await adminService.updateProduct(editingProduct.id, payload);
        setMessage({ type: 'success', text: `Produit '${formData.name}' mis à jour avec succès.` });
        setEditingProduct(null);
      } else {
        await adminService.createProduct(payload);
        setMessage({ type: 'success', text: `Nouveau produit '${formData.name}' créé avec succès.` });
        setIsCreateModalOpen(false);
      }
      fetchInitialData();
      setTimeout(() => setMessage({ type: '', text: '' }), 4000);
    } catch (err) {
      alert("Erreur lors de l'enregistrement: " + (err.response?.data?.error || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleArchive = async (prod) => {
    try {
      const res = await adminService.toggleArchiveProduct(prod.id);
      setMessage({ type: 'success', text: res.message });
      fetchInitialData();
      setTimeout(() => setMessage({ type: '', text: '' }), 4000);
    } catch (err) {
      alert("Erreur: " + (err.response?.data?.error || err.message));
    }
  };

  const handleDeleteProduct = async (prod) => {
    if (!window.confirm(`Confirmez-vous la suppression définitive du produit '${prod.name}' ?`)) return;
    try {
      await adminService.deleteProduct(prod.id);
      setMessage({ type: 'success', text: `Produit '${prod.name}' supprimé avec succès.` });
      fetchInitialData();
      setTimeout(() => setMessage({ type: '', text: '' }), 4000);
    } catch (err) {
      alert("Impossible de supprimer ce produit: " + (err.response?.data?.error || err.message));
    }
  };

  const openVariantModal = (prod) => {
    setVariantModalProduct(prod);
    setVariantSku(`${prod.brand.slice(0, 3).toUpperCase()}-VAR-${Date.now().toString().slice(-4)}`);
    setVariantTitle('');
    setVariantPriceOverride('');
    setVariantStock('5');
  };

  const handleAddVariantSubmit = async (e) => {
    e.preventDefault();
    if (!variantModalProduct) return;
    setIsSubmitting(true);
    try {
      await adminService.addProductVariant(variantModalProduct.id, {
        sku: variantSku,
        title: variantTitle,
        price_override: variantPriceOverride ? parseFloat(variantPriceOverride) : null,
        initial_stock: parseInt(variantStock, 10) || 5,
      });
      setMessage({ type: 'success', text: `Variante '${variantSku}' ajoutée.` });
      setVariantModalProduct(null);
      fetchInitialData();
      setTimeout(() => setMessage({ type: '', text: '' }), 4000);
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
          <h2 className={styles.sectionTitle}>Gestion du Catalogue Horlogerie & Joaillerie</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Création, modification, archivage et déclinaison des pièces de luxe
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreateModal}>
          + Créer un Nouveau Produit
        </Button>
      </div>

      {message.text && (
        <div style={{
          padding: '12px 16px',
          background: message.type === 'success' ? 'rgba(46, 125, 50, 0.1)' : 'rgba(211, 47, 47, 0.1)',
          color: message.type === 'success' ? 'var(--color-success)' : 'var(--color-error)',
          marginBottom: '16px',
          borderRadius: '4px',
          fontWeight: 600
        }}>
          ✓ {message.text}
        </div>
      )}

      {/* Toolbar & Filters */}
      <div className={styles.toolbar}>
        <form onSubmit={handleSearchSubmit} className={styles.searchBox}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Rechercher nom, marque, SKU..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Button type="submit" variant="ghost" size="sm">Filtrer</Button>
        </form>

        <div className={styles.filterGroup}>
          <select
            className={styles.selectInput}
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
          >
            <option value="">Tous les Départements</option>
            <option value="WATCH">Horlogerie (Montres)</option>
            <option value="JEWELLERY">Haute Joaillerie</option>
          </select>

          <select
            className={styles.selectInput}
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
          >
            <option value="">Tous les statuts</option>
            <option value="true">Actifs uniquement</option>
            <option value="false">Archivés uniquement</option>
          </select>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div style={{ padding: '60px 0', display: 'flex', justifyContent: 'center' }}>
          <Spinner size="lg" />
        </div>
      ) : products.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
          Aucun produit ne correspond à ces critères.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Visuel</th>
              <th>Marque & Modèle</th>
              <th>Catégorie</th>
              <th>Genre & Matière</th>
              <th>Prix de Base (FCFA)</th>
              <th>Variantes & Stock</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((prod) => (
              <tr key={prod.id}>
                <td>
                  <img
                    src={prod.primary_image_url || 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=150&q=80'}
                    alt={prod.name}
                    style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: '2px', border: '1px solid #eee' }}
                  />
                </td>
                <td>
                  <div style={{ fontWeight: 600 }}>{prod.brand}</div>
                  <div style={{ fontSize: '0.86rem' }}>{prod.name}</div>
                  {prod.is_featured && (
                    <span style={{ fontSize: '0.68rem', color: 'var(--color-champagne-gold)', fontWeight: 700 }}>
                      ★ En Vedette
                    </span>
                  )}
                </td>
                <td>
                  <span className={styles.statusBadge} style={{ background: '#F0EBE1', color: '#6A5636' }}>
                    {prod.category_name || (prod.department_type === 'WATCH' ? 'Horlogerie' : 'Joaillerie')}
                  </span>
                </td>
                <td>
                  <div style={{ fontSize: '0.82rem' }}>{prod.gender || 'Unisex'}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--color-muted-grey)' }}>{prod.material || 'Or / Acier'}</div>
                </td>
                <td>
                  <div style={{ fontWeight: 700 }}>{formatFCFA(prod.base_price)}</div>
                  {prod.discount_price && (
                    <div style={{ fontSize: '0.76rem', color: 'var(--color-error)', textDecoration: 'line-through' }}>
                      {formatFCFA(prod.discount_price)}
                    </div>
                  )}
                </td>
                <td>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    {prod.variants && prod.variants.length > 0 ? (
                      prod.variants.map((v) => (
                        <span key={v.sku} style={{ fontSize: '0.76rem' }}>
                          • <strong>{v.sku}</strong> (Dispo: {v.quantity_available ?? 0})
                        </span>
                      ))
                    ) : (
                      <span style={{ fontSize: '0.76rem', color: 'var(--color-muted-grey)' }}>1 modèle standard</span>
                    )}
                    <button
                      onClick={() => openVariantModal(prod)}
                      style={{ background: 'none', border: 'none', color: 'var(--color-champagne-gold)', cursor: 'pointer', textAlign: 'left', padding: '2px 0', fontSize: '0.76rem', fontWeight: 600 }}
                    >
                      + Ajouter déclinaison
                    </button>
                  </div>
                </td>
                <td>
                  <span className={`${styles.statusBadge} ${prod.is_active ? styles.paidBadge : styles.dangerBadge}`}>
                    {prod.is_active ? 'Actif' : 'Archivé'}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                    <Button variant="ghost" size="sm" onClick={() => setViewingProduct(prod)}>
                      Voir
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => openEditModal(prod)}>
                      Modifier
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleToggleArchive(prod)}
                      style={{ color: prod.is_active ? 'var(--color-muted-grey)' : 'var(--color-success)' }}
                    >
                      {prod.is_active ? 'Archiver' : 'Activer'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteProduct(prod)}
                      style={{ color: 'var(--color-error)' }}
                    >
                      Supprimer
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* CREATE / EDIT PRODUCT MODAL */}
      {(isCreateModalOpen || editingProduct) && (
        <div className={styles.modalOverlay} onClick={() => { setIsCreateModalOpen(false); setEditingProduct(null); }}>
          <div className={styles.modalContent} style={{ maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingProduct ? `Modifier le Produit : ${editingProduct.name}` : 'Nouveau Modèle de Haute Joaillerie ou Horlogerie'}
              </h3>
              <button
                onClick={() => { setIsCreateModalOpen(false); setEditingProduct(null); }}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct}>
              <div className={styles.modalBody}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Nom du Produit *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Ex: Submariner Date 41mm"
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Maison / Marque *</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      value={formData.brand}
                      onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                      placeholder="Ex: Rolex, Cartier, Patek Philippe"
                      required
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Département *</label>
                    <select
                      className={styles.selectInput}
                      value={formData.department_type}
                      onChange={(e) => setFormData({ ...formData, department_type: e.target.value })}
                      required
                    >
                      <option value="WATCH">Horlogerie (Montres)</option>
                      <option value="JEWELLERY">Haute Joaillerie</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Catégorie Associée *</label>
                    <select
                      className={styles.selectInput}
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      required
                    >
                      <option value="">Sélectionner une catégorie</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.department_name} &gt; {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Prix de Base (FCFA) *</label>
                    <input
                      type="number"
                      className={styles.formInput}
                      value={formData.base_price}
                      onChange={(e) => setFormData({ ...formData, base_price: e.target.value })}
                      placeholder="Ex: 8500000"
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Prix Remisé (FCFA) [Optionnel]</label>
                    <input
                      type="number"
                      className={styles.formInput}
                      value={formData.discount_price}
                      onChange={(e) => setFormData({ ...formData, discount_price: e.target.value })}
                      placeholder="Ex: 7900000"
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Genre</label>
                    <select
                      className={styles.selectInput}
                      value={formData.gender}
                      onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                    >
                      <option value="UNISEX">Unisexe</option>
                      <option value="MEN">Homme</option>
                      <option value="WOMEN">Femme</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Matière Précieuse</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      value={formData.material}
                      onChange={(e) => setFormData({ ...formData, material: e.target.value })}
                      placeholder="Ex: Or Jaune 18K / Platine"
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>Couleur Principale</label>
                    <input
                      type="text"
                      className={styles.formInput}
                      value={formData.colour}
                      onChange={(e) => setFormData({ ...formData, colour: e.target.value })}
                      placeholder="Ex: Cadran Noir / Or"
                    />
                  </div>
                </div>

                {!editingProduct && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', background: '#F8F9FA', padding: '12px', borderRadius: '4px' }}>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Code SKU Initial</label>
                      <input
                        type="text"
                        className={styles.formInput}
                        value={formData.initial_sku}
                        onChange={(e) => setFormData({ ...formData, initial_sku: e.target.value })}
                        placeholder="Ex: RLX-SUB-01"
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Stock Initial Showroom (Douala)</label>
                      <input
                        type="number"
                        className={styles.formInput}
                        min="1"
                        value={formData.initial_stock}
                        onChange={(e) => setFormData({ ...formData, initial_stock: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>URL Image Principale</label>
                  <input
                    type="url"
                    className={styles.formInput}
                    value={formData.image_url}
                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                    placeholder="https://images.unsplash.com/..."
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Description Détaillée</label>
                  <textarea
                    className={styles.formTextarea}
                    rows="3"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Certificat d'authenticité, manufacture suisse, boucle déployante..."
                    required
                  />
                </div>

                <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formData.is_featured}
                      onChange={(e) => setFormData({ ...formData, is_featured: e.target.checked })}
                    />
                    <span>Mettre en vedette (Page d'Accueil)</span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    />
                    <span>Actif et visible pour les acheteurs</span>
                  </label>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => { setIsCreateModalOpen(false); setEditingProduct(null); }}
                >
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? 'Enregistrement...' : editingProduct ? 'Mettre à Jour' : 'Créer le Produit'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW PRODUCT PREVIEW MODAL */}
      {viewingProduct && (
        <div className={styles.modalOverlay} onClick={() => setViewingProduct(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>{viewingProduct.name}</h3>
              <button
                onClick={() => setViewingProduct(null)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <div className={styles.modalBody}>
              <div style={{ display: 'flex', gap: '16px' }}>
                <img
                  src={viewingProduct.primary_image_url || 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=300&q=80'}
                  alt={viewingProduct.name}
                  style={{ width: '120px', height: '120px', objectFit: 'cover', borderRadius: '4px' }}
                />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{viewingProduct.brand}</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--color-muted-grey)' }}>Réf: {viewingProduct.slug}</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-champagne-gold)', marginTop: '8px' }}>
                    {formatFCFA(viewingProduct.base_price)}
                  </div>
                  <div style={{ fontSize: '0.8rem', marginTop: '4px' }}>
                    Statut: <strong>{viewingProduct.is_active ? 'Actif' : 'Archivé'}</strong>
                  </div>
                </div>
              </div>

              <p style={{ fontSize: '0.88rem', lineHeight: '1.5', marginTop: '12px' }}>
                {viewingProduct.description}
              </p>

              <div>
                <strong>Variantes & Stocks Disponibles :</strong>
                <ul style={{ paddingLeft: '18px', marginTop: '6px', fontSize: '0.85rem' }}>
                  {viewingProduct.variants && viewingProduct.variants.length > 0 ? (
                    viewingProduct.variants.map((v) => (
                      <li key={v.sku}>
                        {v.sku} ({v.title}) — Stock disponible: <strong>{v.quantity_available ?? 0}</strong>, Réservé: {v.quantity_reserved ?? 0}
                      </li>
                    ))
                  ) : (
                    <li>Aucune déclinaison configurée.</li>
                  )}
                </ul>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <Button variant="outline" size="sm" onClick={() => setViewingProduct(null)}>
                Fermer
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ADD VARIANT MODAL */}
      {variantModalProduct && (
        <div className={styles.modalOverlay} onClick={() => setVariantModalProduct(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                Ajouter une Déclinaison : {variantModalProduct.name}
              </h3>
              <button
                onClick={() => setVariantModalProduct(null)}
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
                  <label className={styles.formLabel}>Titre de la Déclinaison (Taille, Métal, Cadran) :</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="Ex: Diamètre 41mm - Cadran Vert Malachite"
                    value={variantTitle}
                    onChange={(e) => setVariantTitle(e.target.value)}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Prix Spécifique (FCFA) [Optionnel]</label>
                  <input
                    type="number"
                    className={styles.formInput}
                    placeholder={`Prix de base: ${variantModalProduct.base_price}`}
                    value={variantPriceOverride}
                    onChange={(e) => setVariantPriceOverride(e.target.value)}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Stock Initial Disponible (Showroom) :</label>
                  <input
                    type="number"
                    className={styles.formInput}
                    min="1"
                    value={variantStock}
                    onChange={(e) => setVariantStock(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <Button type="button" variant="ghost" size="sm" onClick={() => setVariantModalProduct(null)}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? 'Enregistrement...' : 'Valider la Déclinaison'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
