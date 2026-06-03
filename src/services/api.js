import axios from 'axios';

const api = axios.create({ baseURL: '/' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

// AUTH
export const login = (data) => api.post('/auth/login', data);
export const register = (data) => api.post('/auth/register', data);
export const deleteAccount = () => api.delete('/auth/users/me');

// API CATALOG
export const searchApis = (params) => api.get('/api-catalog/apis/search', { params });
export const getApiById = (apiId) => api.get(`/api-catalog/apis/${apiId}`);
export const getApisByCategory = (categoryId) => api.get(`/api-catalog/apis/category/${categoryId}`);
export const publishApi = (data) => api.post('/api-catalog/apis', data);
export const getCategories = () => api.get('/api-catalog/category');
export const addCategory = (data) => api.post('/api-catalog/category', data);
export const updateCategory = (data) => api.put('/api-catalog/category', data);
export const deleteCategory = (id) => api.delete(`/api-catalog/category/${id}`);

export const updateApi = (apiId, data) => api.put(`/api-catalog/apis/${apiId}`, data);
export const deleteApi = (apiId) => api.delete(`/api-catalog/apis/${apiId}`);

// PLANS
export const getPlansByApi = (apiId) => api.get(`/api-catalog/api/${apiId}/plans`);
export const createPlan = (apiId, data) => api.post(`/api-catalog/api/${apiId}/plans`, data);
export const updatePlan = (apiId, planId, data) => api.put(`/api-catalog/api/${apiId}/plans/${planId}`, data);
export const deletePlan = (apiId, planId) => api.delete(`/api-catalog/api/${apiId}/plans/${planId}`);

// SUBSCRIPTIONS
export const getMySubscriptions = () => api.get('/subscriptions');
export const getSubscriptionById = (id) => api.get(`/subscriptions/${id}`);
export const subscribe = (data) => api.post('/subscriptions', data);
export const cancelSubscription = (id) => api.patch(`/subscriptions/${id}/cancel`);
export const renewSubscription = (id, newPlanId) => api.post(`/subscriptions/renew/${id}?newPlanId=${newPlanId}`);
export const regenerateApiKey = (id) => api.post(`/subscriptions/${id}/regenerate-key`);

// PAYMENTS
export const createPaymentOrder = (data) => api.post('/subscriptions/payments/create', data);
export const verifyPayment = (data) => api.post('/subscriptions/payments/verify', data);
export const getPayment = (paymentId) => api.get(`/subscriptions/payments/${paymentId}`);
export const getMyTransactions = () => api.get('/subscriptions/payments/me');

// SUBSCRIBERS (for API owners)
export const getSubscribersForApi = (apiId) => api.get(`/subscriptions/api/${apiId}/subscribers`);

// USAGE
export const getMyUsage = (params) => api.get('/usage', { params });
export const getUsageByApiKey = (apiKey, params) => api.get(`/usage/key/${apiKey}`, { params });
export const getUsageStats = (apiKey) => api.get(`/usage/stats/${apiKey}`);
export const getUsageByApiId = (apiId, params) => api.get(`/usage/api/${apiId}`, { params });

// ENDPOINT MANAGEMENT (owner)
export const getApiEndpoints = (apiId) => api.get(`/api-catalog/apis/${apiId}/endpoints`);
export const createEndpoint = (data) => api.post(`/api-catalog/swagger/internal/endpoints`, data);
export const updateEndpoint = (id, data) => api.put(`/api-catalog/swagger/internal/endpoints/${id}`, data);
export const deleteEndpoint = (id) => api.delete(`/api-catalog/swagger/internal/endpoints/${id}`);

// SWAGGER IMPORT
export const importSwaggerUrl = (apiId, swaggerUrl) =>
  api.post(`/api-catalog/swagger/url`, null, { params: { url: swaggerUrl, apiId } });
export const importSwaggerFile = (apiId, file) => {
  const form = new FormData();
  form.append('file', file);
  form.append('apiId', apiId);
  return api.post('/api-catalog/swagger/file', form);
};

// SANDBOX
export const sandboxExecute = (apiId, endpointId, apiKey) =>
  api.post(`/sandbox/execute`, null, {
    params: { apiId, endpointId },
    headers: apiKey ? { 'X-Api-Key': apiKey } : {},
  });

export default api;
