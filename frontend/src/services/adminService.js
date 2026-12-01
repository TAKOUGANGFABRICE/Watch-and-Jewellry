import apiClient from './apiClient';

export const adminService = {
  // 1. Dashboard Executive KPIs, Charts & Financials
  getStats: async () => {
    const response = await apiClient.get('/admin-dashboard/stats/');
    return response.data;
  },

  getReports: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/reports/', { params });
    return response.data;
  },

  exportReport: async ({ report_type = 'sales', export_format = 'csv', period = 'last_30_days', start_date, end_date }) => {
    const response = await apiClient.get('/admin-dashboard/reports/export/', {
      params: { report_type, export_format, period, start_date, end_date },
      responseType: 'blob',
    });
    return response;
  },

  // 2. Products Management
  getProducts: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/products/', { params });
    return response.data;
  },

  getProductDetail: async (id) => {
    const response = await apiClient.get(`/admin-dashboard/products/${id}/`);
    return response.data;
  },

  createProduct: async (productData) => {
    const response = await apiClient.post('/admin-dashboard/products/', productData);
    return response.data;
  },

  updateProduct: async (id, productData) => {
    const response = await apiClient.patch(`/admin-dashboard/products/${id}/`, productData);
    return response.data;
  },

  deleteProduct: async (id) => {
    const response = await apiClient.delete(`/admin-dashboard/products/${id}/`);
    return response.data;
  },

  toggleArchiveProduct: async (id) => {
    const response = await apiClient.post(`/admin-dashboard/products/${id}/toggle-archive/`);
    return response.data;
  },

  addProductVariant: async (productId, variantData) => {
    const response = await apiClient.post(`/admin-dashboard/products/${productId}/add-variant/`, variantData);
    return response.data;
  },

  // 3. Category Management
  getCategories: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/categories/', { params });
    return response.data;
  },

  createCategory: async (categoryData) => {
    const response = await apiClient.post('/admin-dashboard/categories/', categoryData);
    return response.data;
  },

  updateCategory: async (id, categoryData) => {
    const response = await apiClient.patch(`/admin-dashboard/categories/${id}/`, categoryData);
    return response.data;
  },

  deleteCategory: async (id) => {
    const response = await apiClient.delete(`/admin-dashboard/categories/${id}/`);
    return response.data;
  },

  // 4. Inventory & Stock Adjustments
  getInventory: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/inventory/', { params });
    return response.data;
  },

  adjustStock: async (stockRecordId, { quantity_change, reason }) => {
    const response = await apiClient.post(`/admin-dashboard/inventory/${stockRecordId}/adjust/`, {
      quantity_change,
      reason,
    });
    return response.data;
  },

  performStockAction: async (stockRecordId, { action_type, quantity, reason, is_addition = true }) => {
    const response = await apiClient.post(`/admin-dashboard/inventory/${stockRecordId}/adjust/`, {
      action_type,
      quantity,
      reason,
      is_addition,
    });
    return response.data;
  },

  getStockMovements: async (stockRecordId) => {
    const response = await apiClient.get(`/admin-dashboard/inventory/${stockRecordId}/movements/`);
    return response.data;
  },

  getAllStockMovements: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/inventory/all-movements/', { params });
    return response.data;
  },

  // 5. Orders & Logistics Management
  getOrders: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/orders/', { params });
    return response.data;
  },

  getOrderDetail: async (orderNumber) => {
    const response = await apiClient.get(`/admin-dashboard/orders/${orderNumber}/`);
    return response.data;
  },

  updateOrderStatus: async (orderNumber, { fulfillment_status, comment }) => {
    const response = await apiClient.post(`/admin-dashboard/orders/${orderNumber}/update-status/`, {
      fulfillment_status,
      comment,
    });
    return response.data;
  },

  recordOrderShipment: async (orderNumber, { carrier, tracking_number, notes }) => {
    const response = await apiClient.post(`/admin-dashboard/orders/${orderNumber}/record-shipment/`, {
      carrier,
      tracking_number,
      notes,
    });
    return response.data;
  },

  recordOrderRefund: async (orderNumber, { amount, reason, notes }) => {
    const response = await apiClient.post(`/admin-dashboard/orders/${orderNumber}/record-refund/`, {
      amount,
      reason,
      notes,
    });
    return response.data;
  },

  addOrderInternalNote: async (orderNumber, note) => {
    const response = await apiClient.post(`/admin-dashboard/orders/${orderNumber}/add-note/`, {
      note,
    });
    return response.data;
  },

  cancelOrder: async (orderNumber, reason) => {
    const response = await apiClient.post(`/admin-dashboard/orders/${orderNumber}/cancel/`, {
      reason,
    });
    return response.data;
  },

  // 6. Customers Directory
  getCustomers: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/customers/', { params });
    return response.data;
  },

  getCustomerDetail: async (customerId) => {
    const response = await apiClient.get(`/admin-dashboard/customers/${customerId}/`);
    return response.data;
  },

  toggleCustomerStatus: async (customerId) => {
    const response = await apiClient.post(`/admin-dashboard/customers/${customerId}/toggle-status/`);
    return response.data;
  },

  // 7. Delivery Zones & Shipments
  getDeliveryZones: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/delivery-zones/', { params });
    return response.data;
  },

  createDeliveryZone: async (zoneData) => {
    const response = await apiClient.post('/admin-dashboard/delivery-zones/', zoneData);
    return response.data;
  },

  updateDeliveryZone: async (id, zoneData) => {
    const response = await apiClient.patch(`/admin-dashboard/delivery-zones/${id}/`, zoneData);
    return response.data;
  },

  deleteDeliveryZone: async (id) => {
    const response = await apiClient.delete(`/admin-dashboard/delivery-zones/${id}/`);
    return response.data;
  },

  getShipments: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/shipments/', { params });
    return response.data;
  },

  updateShipmentStatus: async (id, { status, notes }) => {
    const response = await apiClient.post(`/admin-dashboard/shipments/${id}/update-status/`, {
      status,
      notes,
    });
    return response.data;
  },

  // 7. Payment Transactions
  getPayments: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/payments/', { params });
    return response.data;
  },

  // 8. Image Upload
  uploadImage: async (formData) => {
    const response = await apiClient.post('/admin-dashboard/upload-image/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // 9. Customer Reviews Moderation
  getReviews: async (params = {}) => {
    const response = await apiClient.get('/reviews/moderation/', { params });
    return response.data;
  },

  approveReview: async (reviewId) => {
    const response = await apiClient.post(`/reviews/moderation/${reviewId}/approve/`);
    return response.data;
  },

  rejectReview: async (reviewId) => {
    const response = await apiClient.post(`/reviews/moderation/${reviewId}/reject/`);
    return response.data;
  },

  respondReview: async (reviewId, admin_response) => {
    const response = await apiClient.post(`/reviews/moderation/${reviewId}/respond/`, { admin_response });
    return response.data;
  },

  // 10. Promotions & Coupons
  getPromotions: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/promotions/', { params });
    return response.data;
  },

  createPromotion: async (promoData) => {
    const response = await apiClient.post('/admin-dashboard/promotions/', promoData);
    return response.data;
  },

  updatePromotion: async (id, promoData) => {
    const response = await apiClient.patch(`/admin-dashboard/promotions/${id}/`, promoData);
    return response.data;
  },

  togglePromotionActive: async (id) => {
    const response = await apiClient.post(`/admin-dashboard/promotions/${id}/toggle-active/`);
    return response.data;
  },

  deletePromotion: async (id) => {
    const response = await apiClient.delete(`/admin-dashboard/promotions/${id}/`);
    return response.data;
  },

  // 11. Store Settings & Staff Management
  getStoreSettings: async () => {
    const response = await apiClient.get('/admin-dashboard/settings/');
    return response.data;
  },

  updateStoreSettings: async (settingsData) => {
    const response = await apiClient.patch('/admin-dashboard/settings/', settingsData);
    return response.data;
  },

  getStaff: async () => {
    const response = await apiClient.get('/admin-dashboard/staff/');
    return response.data;
  },

  createStaff: async (staffData) => {
    const response = await apiClient.post('/admin-dashboard/staff/', staffData);
    return response.data;
  },

  updateStaff: async (id, staffData) => {
    const response = await apiClient.patch(`/admin-dashboard/staff/${id}/`, staffData);
    return response.data;
  },

  toggleStaffActive: async (id) => {
    const response = await apiClient.post(`/admin-dashboard/staff/${id}/toggle-active/`);
    return response.data;
  },

  deleteStaff: async (id) => {
    const response = await apiClient.delete(`/admin-dashboard/staff/${id}/`);
    return response.data;
  },

  getRolesMatrix: async () => {
    const response = await apiClient.get('/admin-dashboard/staff/roles-matrix/');
    return response.data;
  },
};

export default adminService;
