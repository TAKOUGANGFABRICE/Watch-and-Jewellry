import apiClient from './apiClient';
import {
  MOCK_PRODUCTS,
  MOCK_REVIEWS,
  FILTER_OPTIONS,
  SEARCH_SUGGESTIONS,
} from '@/utils/mockData';

function normalizeProduct(p) {
  if (!p) return null;
  const price = Number(p.price ?? p.discount_price ?? p.base_price ?? 0);
  const originalPrice = p.original_price
    ? Number(p.original_price)
    : p.discount_price && Number(p.discount_price) < Number(p.base_price)
      ? Number(p.base_price)
      : null;

  return {
    ...p,
    price,
    base_price: Number(p.base_price ?? price),
    original_price: originalPrice,
    category: p.category_name || p.category,
    colors: p.colors || (p.colour ? [p.colour] : []),
    materials: p.materials || (p.material ? [p.material] : []),
    variants: Array.isArray(p.variants)
      ? p.variants.map((v) => ({
          ...v,
          price: Number(v.price ?? v.price_override ?? price),
          original_price: originalPrice,
        }))
      : [],
  };
}

class ProductService {
  async getProducts(params = {}) {
    try {
      const apiParams = {
        department: params.department && params.department !== 'ALL' ? params.department : undefined,
        category: params.category && params.category !== 'ALL' ? params.category : undefined,
        brand: Array.isArray(params.brand) ? params.brand[0] : (params.brand !== 'ALL' ? params.brand : undefined),
        gender: params.gender && params.gender !== 'ALL' ? params.gender : undefined,
        min_price: params.minPrice || undefined,
        max_price: params.maxPrice || undefined,
        colour: Array.isArray(params.color) ? params.color[0] : (params.color !== 'ALL' ? params.color : undefined),
        material: Array.isArray(params.material) ? params.material[0] : (params.material !== 'ALL' ? params.material : undefined),
        in_stock: params.inStockOnly ? 'true' : undefined,
        search: params.search?.trim() || undefined,
        sort: params.sort || 'newest',
        page_size: 48,
      };
      const res = await apiClient.get('/catalog/products/', { params: apiParams });
      const rawList = Array.isArray(res.data) ? res.data : (res.data.results || []);
      const products = rawList.map(normalizeProduct);
      return {
        products,
        total: res.data?.count ?? products.length,
        availableFilters: FILTER_OPTIONS,
      };
    } catch (err) {
      console.warn('Catalog API unavailable, falling back to local mock catalog:', err.message);
      return this._getMockProducts(params);
    }
  }

  _getMockProducts(params = {}) {
    const {
      department,
      category,
      brand,
      gender,
      minPrice,
      maxPrice,
      color,
      material,
      inStockOnly,
      search,
      sort = 'newest',
    } = params;

    let filtered = [...MOCK_PRODUCTS];
    if (department && department !== 'ALL') {
      filtered = filtered.filter((p) => p.department_type?.toUpperCase() === department.toUpperCase());
    }
    if (category && category !== 'ALL') {
      filtered = filtered.filter(
        (p) =>
          (p.category_slug || '').toLowerCase() === category.toLowerCase() ||
          (p.category || '').toLowerCase() === category.toLowerCase()
      );
    }
    if (brand && brand !== 'ALL') {
      const brandsList = Array.isArray(brand) ? brand : [brand];
      filtered = filtered.filter((p) => brandsList.some((b) => b.toLowerCase() === (p.brand || '').toLowerCase()));
    }
    if (gender && gender !== 'ALL') {
      filtered = filtered.filter((p) => (p.gender || '').toLowerCase() === gender.toLowerCase());
    }
    if (minPrice) filtered = filtered.filter((p) => p.price >= Number(minPrice));
    if (maxPrice) filtered = filtered.filter((p) => p.price <= Number(maxPrice));
    if (color && color !== 'ALL') {
      const list = Array.isArray(color) ? color : [color];
      filtered = filtered.filter((p) => (p.colors || []).some((c) => list.some((x) => x.toLowerCase() === c.toLowerCase())));
    }
    if (material && material !== 'ALL') {
      const list = Array.isArray(material) ? material : [material];
      filtered = filtered.filter((p) => (p.materials || []).some((m) => list.some((x) => x.toLowerCase() === m.toLowerCase())));
    }
    if (inStockOnly === true || inStockOnly === 'true') {
      filtered = filtered.filter((p) => p.in_stock !== false);
    }
    if (search && search.trim() !== '') {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(
        (p) =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      );
    }
    if (sort === 'price_asc') filtered.sort((a, b) => a.price - b.price);
    else if (sort === 'price_desc') filtered.sort((a, b) => b.price - a.price);

    return { products: filtered, total: filtered.length, availableFilters: FILTER_OPTIONS };
  }

  async getProductBySlug(slugOrId) {
    try {
      const res = await apiClient.get(`/catalog/products/${slugOrId}/`);
      return normalizeProduct(res.data);
    } catch {
      const mock = MOCK_PRODUCTS.find((p) => p.slug === slugOrId || p.id === slugOrId);
      return mock || null;
    }
  }

  async getRelatedProducts(productIdOrSlug) {
    try {
      const res = await apiClient.get(`/catalog/products/${productIdOrSlug}/related/`);
      const list = Array.isArray(res.data) ? res.data : (res.data.results || []);
      return list.map(normalizeProduct);
    } catch {
      const product = MOCK_PRODUCTS.find((p) => p.id === productIdOrSlug || p.slug === productIdOrSlug);
      if (!product) return [];
      return MOCK_PRODUCTS.filter((p) => p.department_type === product.department_type && p.id !== product.id).slice(0, 4);
    }
  }

  async getReviews(productId) {
    try {
      const res = await apiClient.get('/reviews/', { params: { product_id: productId } });
      return Array.isArray(res.data) ? res.data : (res.data.results || []);
    } catch {
      return MOCK_REVIEWS[productId] || [];
    }
  }

  async addReview(productId, reviewData) {
    try {
      const res = await apiClient.post('/reviews/', {
        product: productId,
        author_name: reviewData.author || 'Client Vérifié',
        rating: Number(reviewData.rating) || 5,
        title: reviewData.title || '',
        comment: reviewData.comment || '',
      });
      return res.data.review || res.data;
    } catch {
      return {
        id: `rev-${Date.now()}`,
        author_name: reviewData.author || 'Client Vérifié',
        rating: Number(reviewData.rating) || 5,
        title: reviewData.title || '',
        comment: reviewData.comment || '',
        created_at: new Date().toISOString(),
        is_verified_purchase: false,
      };
    }
  }

  async getSearchSuggestions(query = '') {
    if (!query || query.trim().length === 0) {
      return SEARCH_SUGGESTIONS.slice(0, 6);
    }
    try {
      const res = await apiClient.get('/catalog/products/', { params: { search: query.trim(), page_size: 5 } });
      const list = Array.isArray(res.data) ? res.data : (res.data.results || []);
      const names = list.map((p) => p.name);
      if (names.length > 0) return names;
    } catch {
      // Fallback below
    }
    const q = query.toLowerCase();
    return SEARCH_SUGGESTIONS.filter((s) => s.toLowerCase().includes(q)).slice(0, 6);
  }
}

export const productService = new ProductService();
export default productService;
