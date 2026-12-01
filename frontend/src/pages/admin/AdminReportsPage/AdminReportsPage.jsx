import React, { useState, useEffect } from 'react';
import { formatFCFA } from '@/utils/currency';
import Button from '@/components/common/Button/Button';
import Spinner from '@/components/common/Loading/Spinner';
import adminService from '@/services/adminService';
import styles from '../AdminDashboardPage/AdminDashboardPage.module.css';

const PERIOD_OPTIONS = [
  { value: 'today', label: "Aujourd'hui" },
  { value: 'last_7_days', label: '7 derniers jours' },
  { value: 'last_30_days', label: '30 derniers jours' },
  { value: 'this_month', label: 'Ce mois-ci' },
  { value: 'this_year', label: 'Cette année' },
  { value: 'custom', label: 'Période personnalisée' },
];

const EXPORT_TYPES = [
  { value: 'sales', label: 'Ventes & Commandes' },
  { value: 'inventory', label: 'État des Stocks' },
  { value: 'products', label: 'Performance Produits' },
  { value: 'customers', label: 'Répertoire Clients' },
  { value: 'payments', label: 'Transactions Paiements' },
];

export default function AdminReportsPage() {
  const [reports, setReports] = useState(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('last_30_days');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [exportType, setExportType] = useState('sales');
  const [exporting, setExporting] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  useEffect(() => {
    if (period !== 'custom' || (customStart && customEnd)) {
      fetchReports();
    }
  }, [period]);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params = { period };
      if (period === 'custom' && customStart && customEnd) {
        params.start_date = customStart;
        params.end_date = customEnd;
      }
      const data = await adminService.getReports(params);
      setReports(data);
    } catch (err) {
      console.warn('Could not fetch analytics reports:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyCustomDates = (e) => {
    e.preventDefault();
    if (!customStart || !customEnd) {
      alert('Veuillez sélectionner une date de début et une date de fin.');
      return;
    }
    fetchReports();
  };

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const response = await adminService.exportReport({
        report_type: exportType,
        export_format: format,
        period,
        start_date: period === 'custom' ? customStart : undefined,
        end_date: period === 'custom' ? customEnd : undefined,
      });

      const blob = new Blob([response.data], {
        type:
          format === 'xlsx'
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'text/csv;charset=utf-8;',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `farel_rapport_${exportType}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      setToastMsg(`Export ${format.toUpperCase()} (${exportType}) téléchargé avec succès.`);
      setTimeout(() => setToastMsg(''), 4000);
    } catch (err) {
      alert("Erreur lors de l'export du rapport: " + (err.response?.data?.error || err.message));
    } finally {
      setExporting('');
    }
  };

  if (loading && !reports) {
    return (
      <div style={{ padding: '80px 20px', display: 'flex', justifyContent: 'center' }}>
        <Spinner size="lg" />
      </div>
    );
  }

  const rw = reports?.revenue_windows || {};
  const cg = reports?.customer_growth || {};
  const inv = reports?.inventory_performance || {};
  const dailySeries = reports?.daily_series || [];
  const weeklySeries = reports?.weekly_series || [];
  const monthlySeries = reports?.monthly_series || [];
  const bestProducts = reports?.best_selling_products || [];
  const bestCategories = reports?.best_performing_categories || [];
  const paymentMethods = reports?.payments_by_provider || [];
  const salesByCity = reports?.sales_by_city || [];

  const maxDailyRev = Math.max(...dailySeries.map((d) => d.revenue), 1);
  const maxMonthlyRev = Math.max(...monthlySeries.map((m) => m.revenue), 1);

  return (
    <div>
      {/* Header Filters & Exports Bar */}
      <div className={styles.section} style={{ marginBottom: '20px' }}>
        <div className={styles.sectionHeader} style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2 className={styles.sectionTitle}>Analytique Financière & Rapports Maison FARÉL</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)', marginTop: '4px' }}>
              Période analysée : <strong>{reports?.period_label || '30 derniers jours'}</strong> ({reports?.start_date} → {reports?.end_date})
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              className={styles.selectInput}
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>

            {period === 'custom' && (
              <form onSubmit={handleApplyCustomDates} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <input
                  type="date"
                  className={styles.formInput}
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  style={{ width: 'auto' }}
                />
                <span>→</span>
                <input
                  type="date"
                  className={styles.formInput}
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  style={{ width: 'auto' }}
                />
                <Button type="submit" variant="primary" size="sm">Appliquer</Button>
              </form>
            )}
          </div>
        </div>

        {/* Report Export Controls */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            marginTop: '12px',
            paddingTop: '12px',
            borderTop: '1px solid #EEE',
          }}
        >
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Exporter un rapport :</span>
            <select
              className={styles.selectInput}
              value={exportType}
              onChange={(e) => setExportType(e.target.value)}
            >
              {EXPORT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExport('csv')}
              disabled={exporting !== ''}
            >
              {exporting === 'csv' ? 'Export...' : '⬇ Télécharger CSV'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleExport('xlsx')}
              disabled={exporting !== ''}
            >
              {exporting === 'xlsx' ? 'Génération...' : '⬇ Télécharger Excel (.xlsx)'}
            </Button>
          </div>
        </div>

        {toastMsg && (
          <div style={{ padding: '10px 14px', background: 'rgba(46, 125, 50, 0.1)', color: 'var(--color-success)', marginTop: '12px', borderRadius: '4px', fontWeight: 600 }}>
            ✓ {toastMsg}
          </div>
        )}
      </div>

      {/* Revenue Windows (Daily, Weekly, Monthly, Annual) */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiTitle}>Revenu Journalier (Aujourd'hui)</span>
          <span className={styles.kpiValue}>{formatFCFA(rw.daily_revenue_fcfa || 0)}</span>
          <span className={styles.kpiSub}>Encaissements du jour</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiTitle}>Revenu Hebdomadaire (7j)</span>
          <span className={styles.kpiValue}>{formatFCFA(rw.weekly_revenue_fcfa || 0)}</span>
          <span className={styles.kpiSub}>Performance glissante 7 jours</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiTitle}>Revenu Mensuel (Mois en cours)</span>
          <span className={styles.kpiValue}>{formatFCFA(rw.monthly_revenue_fcfa || 0)}</span>
          <span className={styles.kpiSub}>Total mensuel consolidé</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiTitle}>Revenu Annuel (Année en cours)</span>
          <span className={styles.kpiValue}>{formatFCFA(rw.annual_revenue_fcfa || 0)}</span>
          <span className={styles.kpiSub}>Cumul annuel FCFA</span>
        </div>
      </div>

      {/* Period Performance KPIs */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiTitle}>CA sur la Période</span>
          <span className={styles.kpiValue}>{formatFCFA(reports?.total_revenue_fcfa || 0)}</span>
          <span className={styles.kpiSub}>{reports?.paid_orders_count || 0} commande(s) payée(s)</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiTitle}>Total Commandes (Période)</span>
          <span className={styles.kpiValue}>{reports?.total_orders_count || 0}</span>
          <span className={styles.kpiSub}>Toutes méthodes confondues</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiTitle}>Panier Moyen (AOV)</span>
          <span className={styles.kpiValue}>{formatFCFA(reports?.average_order_value_fcfa || 0)}</span>
          <span className={styles.kpiSub}>Valeur moyenne par commande</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiTitle}>Croissance Clients</span>
          <span className={styles.kpiValue}>+{cg.new_customers_in_period || 0}</span>
          <span className={styles.kpiSub}>Total base : {cg.total_customers || 0} client(s)</span>
        </div>
      </div>

      {/* Charts Row: Daily & Monthly Revenue */}
      <div className={styles.grid2Col}>
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Tendance Quotidienne du Revenu</h3>
          {dailySeries.length === 0 ? (
            <p style={{ color: 'var(--color-muted-grey)', fontSize: '0.85rem', padding: '24px 0' }}>
              Aucune vente encaissée sur cette plage de dates.
            </p>
          ) : (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', height: '160px', paddingTop: '16px', overflowX: 'auto' }}>
              {dailySeries.map((d, idx) => {
                const heightPct = Math.max(8, Math.round((d.revenue / maxDailyRev) * 120));
                return (
                  <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '38px' }}>
                    <div
                      title={`${d.label} : ${formatFCFA(d.revenue)} (${d.orders} cmd)`}
                      style={{
                        width: '22px',
                        height: `${heightPct}px`,
                        background: 'var(--color-champagne-gold)',
                        borderRadius: '3px 3px 0 0',
                      }}
                    />
                    <span style={{ fontSize: '0.7rem', color: 'var(--color-muted-grey)', marginTop: '6px' }}>{d.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Évolution Mensuelle & Hebdomadaire</h3>
          {monthlySeries.length === 0 && weeklySeries.length === 0 ? (
            <p style={{ color: 'var(--color-muted-grey)', fontSize: '0.85rem', padding: '24px 0' }}>
              Données mensuelles indisponibles pour le moment.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              {(monthlySeries.length > 0 ? monthlySeries : weeklySeries).map((m, idx) => {
                const pct = Math.min(100, Math.round((m.revenue / maxMonthlyRev) * 100));
                return (
                  <div key={idx}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '4px' }}>
                      <strong>{m.label}</strong>
                      <span>{formatFCFA(m.revenue)} ({m.orders} cmd)</span>
                    </div>
                    <div style={{ width: '100%', height: '8px', background: '#EEE', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'var(--color-charcoal)' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Best Products & Best Categories */}
      <div className={styles.grid2Col}>
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Meilleures Ventes Produits</h3>
          {bestProducts.length === 0 ? (
            <p style={{ color: 'var(--color-muted-grey)', fontSize: '0.84rem', padding: '16px 0' }}>Aucun article vendu sur la période.</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Produit</th>
                  <th>Unités</th>
                  <th>Revenu FCFA</th>
                </tr>
              </thead>
              <tbody>
                {bestProducts.map((p, i) => (
                  <tr key={i}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.product_name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-muted-grey)' }}>{p.sku}</div>
                    </td>
                    <td>{p.units_sold}</td>
                    <td style={{ fontWeight: 700 }}>{formatFCFA(p.revenue_fcfa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Catégories les Plus Performantes</h3>
          {bestCategories.length === 0 ? (
            <p style={{ color: 'var(--color-muted-grey)', fontSize: '0.84rem', padding: '16px 0' }}>Aucune catégorie enregistrée sur la période.</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Catégorie</th>
                  <th>Unités</th>
                  <th>Revenu FCFA</th>
                </tr>
              </thead>
              <tbody>
                {bestCategories.map((c, i) => (
                  <tr key={i}>
                    <td><strong>{c.category_name}</strong></td>
                    <td>{c.units_sold}</td>
                    <td style={{ fontWeight: 700 }}>{formatFCFA(c.revenue_fcfa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Payment Channels, Sales by City & Inventory Performance */}
      <div className={styles.grid2Col}>
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Canaux de Paiement & Géographie</h3>
          <table className={styles.table} style={{ marginBottom: '18px' }}>
            <thead>
              <tr>
                <th>Canal Paiement</th>
                <th>Transactions</th>
                <th>Volume (FCFA)</th>
              </tr>
            </thead>
            <tbody>
              {paymentMethods.length === 0 ? (
                <tr><td colSpan="3" style={{ color: 'var(--color-muted-grey)' }}>Aucune transaction réussie.</td></tr>
              ) : (
                paymentMethods.map((p, idx) => (
                  <tr key={idx}>
                    <td><strong>{p.provider}</strong></td>
                    <td>{p.count}</td>
                    <td style={{ fontWeight: 700 }}>{formatFCFA(p.total)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '8px' }}>Ventes par Ville (Cameroun)</h4>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Ville</th>
                <th>Commandes</th>
                <th>Volume (FCFA)</th>
              </tr>
            </thead>
            <tbody>
              {salesByCity.length === 0 ? (
                <tr><td colSpan="3" style={{ color: 'var(--color-muted-grey)' }}>Aucune commande payée.</td></tr>
              ) : (
                salesByCity.map((c, idx) => (
                  <tr key={idx}>
                    <td><strong>{c.city}</strong></td>
                    <td>{c.orders_count}</td>
                    <td style={{ fontWeight: 700 }}>{formatFCFA(c.total_fcfa)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Performance & Valorisation de l'Inventaire</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '12px' }}>
            <div style={{ background: '#F8F8F8', padding: '12px', borderRadius: '4px' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-muted-grey)' }}>Valorisation Stock Total</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: '4px' }}>{formatFCFA(inv.stock_valuation_fcfa || 0)}</div>
            </div>
            <div style={{ background: '#F8F8F8', padding: '12px', borderRadius: '4px' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-muted-grey)' }}>Références SKU Suivies</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: '4px' }}>{inv.total_skus || 0} SKU</div>
            </div>
            <div style={{ background: '#F8F8F8', padding: '12px', borderRadius: '4px' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--color-muted-grey)' }}>Unités Disponibles / Réservées</div>
              <div style={{ fontSize: '1rem', fontWeight: 700, marginTop: '4px' }}>
                {inv.total_available_units || 0} dispo / {inv.total_reserved_units || 0} rés.
              </div>
            </div>
            <div style={{ background: '#FFF8E1', padding: '12px', borderRadius: '4px' }}>
              <div style={{ fontSize: '0.78rem', color: '#E65100' }}>Alertes Stock Bas / Ruptures</div>
              <div style={{ fontSize: '1rem', fontWeight: 800, marginTop: '4px', color: '#C62828' }}>
                {inv.low_stock_skus || 0} bas • {inv.out_of_stock_skus || 0} rupture(s)
              </div>
            </div>
          </div>

          <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginTop: '18px', marginBottom: '8px' }}>
            Mouvements de Stock sur la Période
          </h4>
          {!inv.movements_in_period || inv.movements_in_period.length === 0 ? (
            <p style={{ fontSize: '0.82rem', color: 'var(--color-muted-grey)' }}>Aucun mouvement d'inventaire sur cette période.</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Type de Mouvement</th>
                  <th>Opérations</th>
                  <th>Solde Unités</th>
                </tr>
              </thead>
              <tbody>
                {inv.movements_in_period.map((m, idx) => (
                  <tr key={idx}>
                    <td><strong>{m.movement_type}</strong></td>
                    <td>{m.count}</td>
                    <td style={{ fontWeight: 700 }}>{m.total_units > 0 ? `+${m.total_units}` : m.total_units}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
