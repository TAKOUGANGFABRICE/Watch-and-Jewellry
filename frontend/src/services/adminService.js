import apiClient from './apiClient';

export const adminService = {
  // 1. Dashboard Executive KPIs & Financials
  getStats: async () => {
    const response = await apiClient.get('/admin-dashboard/stats/');
    return response.data;
  },

  // 2. Orders & Logistics Management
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

  // 3. Catalog Products & Variants
  getProducts: async (params = {}) => {
    const response = await apiClient.get('/admin-dashboard/products/', { params });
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

  addProductVariant: async (productId, variantData) => {
    const response = await apiClient.post(`/admin-dashboard/products/${productId}/add-variant/`, variantData);
    return response.data;
  },

  // 4. Real-time Inventory & Stock Adjustment Ledger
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

  // 5. Customer Reviews Moderation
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
};

export default adminService;
