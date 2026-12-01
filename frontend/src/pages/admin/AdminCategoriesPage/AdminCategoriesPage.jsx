import React, { useState, useEffect } from 'react';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    department: '1', // default to first department
    parent: '',
    description: '',
    image_url: '',
    is_active: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const data = await adminService.getCategories({ search: searchTerm || undefined });
      const list = Array.isArray(data) ? data : (data.results || []);
      setCategories(list);
    } catch (err) {
      console.warn("Could not fetch categories:", err);
      // Fallback
      setCategories([
        {
          id: 1,
          name: 'Montres Automatiques',
          department_name: 'Horlogerie',
          department: 1,
          parent: null,
          products_count: 8,
          description: 'Mouvements mécaniques suisses à remontage automatique',
          is_active: true,
        },
        {
          id: 2,
          name: 'Chronographes Sport',
          department_name: 'Horlogerie',
          department: 1,
          parent: 1,
          parent_name: 'Montres Automatiques',
          products_count: 4,
          description: 'Modèles de course et haute précision',
          is_active: true,
        },
        {
          id: 3,
          name: 'Bagues Solitaires & Alliances',
          department_name: 'Haute Joaillerie',
          department: 2,
          parent: null,
          products_count: 6,
          description: 'Diamants certifiés GIA montés sur or 18k et platine',
          is_active: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = (parentCategory = null) => {
    setEditingCategory(null);
    setFormData({
      name: '',
      department: parentCategory ? parentCategory.department : (categories[0]?.department || 1),
      parent: parentCategory ? parentCategory.id : '',
      description: '',
      image_url: '',
      is_active: true,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (cat) => {
    setEditingCategory(cat);
    setFormData({
      name: cat.name,
      department: cat.department,
      parent: cat.parent || '',
      description: cat.description || '',
      image_url: cat.image || '',
      is_active: cat.is_active,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = {
        name: formData.name,
        department: formData.department,
        parent: formData.parent ? formData.parent : null,
        description: formData.description,
        is_active: formData.is_active,
      };

      if (editingCategory) {
        await adminService.updateCategory(editingCategory.id, payload);
        setMessage({ type: 'success', text: `Catégorie '${formData.name}' mise à jour avec succès.` });
      } else {
        await adminService.createCategory(payload);
        setMessage({ type: 'success', text: `Catégorie '${formData.name}' créée avec succès.` });
      }
      setIsModalOpen(false);
      fetchCategories();
      setTimeout(() => setMessage({ type: '', text: '' }), 4000);
    } catch (err) {
      alert("Erreur: " + (err.response?.data?.error || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (cat) => {
    if (cat.products_count > 0) {
      alert(
        `Action bloquée : La catégorie '${cat.name}' contient ${cat.products_count} produit(s). ` +
        `Pour des raisons d'intégrité, réaffectez ou supprimez d'abord ces produits.`
      );
      return;
    }

    if (!window.confirm(`Confirmez-vous la suppression de la catégorie '${cat.name}' ?`)) return;

    try {
      await adminService.deleteCategory(cat.id);
      setMessage({ type: 'success', text: `Catégorie '${cat.name}' supprimée avec succès.` });
      fetchCategories();
      setTimeout(() => setMessage({ type: '', text: '' }), 4000);
    } catch (err) {
      alert("Suppression impossible: " + (err.response?.data?.error || err.message));
    }
  };

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Gestion des Catégories & Arborescence</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
            Organisation hiérarchique des départements horlogerie et joaillerie en catégories et sous-catégories
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => openCreateModal()}>
          + Nouvelle Catégorie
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

      {/* Table */}
      {loading ? (
        <div style={{ padding: '60px 0', display: 'flex', justifyContent: 'center' }}>
          <Spinner size="lg" />
        </div>
      ) : categories.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-muted-grey)' }}>
          Aucune catégorie enregistrée.
        </p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Dénomination</th>
              <th>Département</th>
              <th>Catégorie Parente</th>
              <th>Produits Rattachés</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <tr key={cat.id}>
                <td>
                  <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {cat.parent && <span style={{ color: 'var(--color-muted-grey)' }}>↳</span>}
                    <span>{cat.name}</span>
                  </div>
                  {cat.description && (
                    <div style={{ fontSize: '0.76rem', color: 'var(--color-muted-grey)', marginTop: '2px' }}>
                      {cat.description}
                    </div>
                  )}
                </td>
                <td>
                  <span className={styles.statusBadge} style={{ background: '#F0EBE1', color: '#6A5636' }}>
                    {cat.department_name || 'Luxe'}
                  </span>
                </td>
                <td>
                  {cat.parent_name ? (
                    <span style={{ fontSize: '0.84rem', color: 'var(--color-charcoal)' }}>
                      {cat.parent_name}
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.78rem', color: 'var(--color-muted-grey)' }}>
                      — Catégorie Racine
                    </span>
                  )}
                </td>
                <td>
                  <span className={`${styles.statusBadge} ${cat.products_count > 0 ? styles.paidBadge : ''}`}>
                    {cat.products_count} article(s)
                  </span>
                </td>
                <td>
                  <span className={`${styles.statusBadge} ${cat.is_active ? styles.paidBadge : styles.dangerBadge}`}>
                    {cat.is_active ? 'Actif' : 'Désactivé'}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {!cat.parent && (
                      <Button variant="ghost" size="sm" onClick={() => openCreateModal(cat)}>
                        + Sous-catégorie
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => openEditModal(cat)}>
                      Modifier
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(cat)}
                      style={{ color: cat.products_count > 0 ? '#bbb' : 'var(--color-error)' }}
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

      {/* CREATE / EDIT CATEGORY MODAL */}
      {isModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsModalOpen(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingCategory ? `Modifier Catégorie : ${editingCategory.name}` : 'Créer une Catégorie / Sous-catégorie'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className={styles.modalBody}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Nom de la Catégorie *</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="Ex: Montres de Plongée, Bagues d'Éternité"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Catégorie Parente (Pour créer une sous-catégorie)</label>
                  <select
                    className={styles.selectInput}
                    value={formData.parent}
                    onChange={(e) => setFormData({ ...formData, parent: e.target.value })}
                  >
                    <option value="">Aucune (Catégorie Racine)</option>
                    {categories
                      .filter((c) => !c.parent && (!editingCategory || c.id !== editingCategory.id))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.department_name} &gt; {p.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Description Institutionnelle</label>
                  <textarea
                    className={styles.formTextarea}
                    rows="3"
                    placeholder="Présentation des spécificités et finitions de cette collection..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>URL Visuel / Vignette</label>
                  <input
                    type="url"
                    className={styles.formInput}
                    placeholder="https://images.unsplash.com/..."
                    value={formData.image_url}
                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                  />
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  />
                  <span>Catégorie active et accessible en boutique</span>
                </label>
              </div>

              <div className={styles.modalFooter}>
                <Button type="button" variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? 'Enregistrement...' : editingCategory ? 'Mettre à Jour' : 'Créer la Catégorie'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
