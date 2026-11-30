import axios from 'axios';

// Create pre-configured Axios instance
// In local dev, it targets http://localhost:5000/api
// In production on Vercel, it targets the deployed backend /api
const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Client-Side In-Memory Cache and In-Flight Request Deduplicator
const clientCache = new Map();
const inflightRequests = new Map();
const DEFAULT_CLIENT_TTL = 3 * 60 * 1000; // 3 minutes for general lists

const getCacheKey = (url, params) => {
  if (!params) return url;
  const queryString = new URLSearchParams(params).toString();
  return queryString ? `${url}?${queryString}` : url;
};

// Determine whether a GET URL is safe to cache
const isCacheableUrl = (url) => {
  if (!url) return false;
  return (
    url.startsWith('/movies') ||
    url.startsWith('/cinepath') ||
    url.startsWith('/collections/public') ||
    url.startsWith('/collections/shared')
  );
};

// Invalidate cache by key substring
export const invalidateClientCache = (pattern) => {
  for (const key of clientCache.keys()) {
    if (key.includes(pattern)) {
      clientCache.delete(key);
    }
  }
};

// Clear entire cache
export const clearAllClientCache = () => {
  clientCache.clear();
  inflightRequests.clear();
};

API.invalidateCache = invalidateClientCache;
API.clearAllCache = clearAllClientCache;

// Wrap API.get with instant in-memory cache and inflight deduplication
const originalGet = API.get.bind(API);
API.get = async (url, config = {}) => {
  const skipCache = config?.skipCache === true;
  const cacheKey = getCacheKey(url, config?.params);

  if (!skipCache && isCacheableUrl(url)) {
    const cached = clientCache.get(cacheKey);
    if (cached && Date.now() < cached.expiry) {
      return cached.response;
    }

    // Reuse inflight promise to avoid firing duplicate simultaneous requests
    if (inflightRequests.has(cacheKey)) {
      return inflightRequests.get(cacheKey);
    }
  }

  const requestPromise = originalGet(url, config)
    .then((response) => {
      if (!skipCache && isCacheableUrl(url) && response.status === 200) {
        // Longer 10-minute cache for movie details and franchise paths
        const ttl =
          url.includes('/movies/') || url.includes('/cinepath/')
            ? 10 * 60 * 1000
            : DEFAULT_CLIENT_TTL;
        clientCache.set(cacheKey, {
          response,
          expiry: Date.now() + ttl,
        });
      }
      return response;
    })
    .finally(() => {
      inflightRequests.delete(cacheKey);
    });

  if (!skipCache && isCacheableUrl(url)) {
    inflightRequests.set(cacheKey, requestPromise);
  }

  return requestPromise;
};

// Request Interceptor: Attach JWT bearer token from localStorage
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('cineverse_token');
    if (token) {
      config.headers = config.headers || {};
      config.headers['Authorization'] = `Bearer ${token}`;
      if (typeof config.headers.set === 'function') {
        config.headers.set('Authorization', `Bearer ${token}`);
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle expired/invalid tokens and auto-invalidate cache on mutations
API.interceptors.response.use(
  (response) => {
    const method = response.config?.method?.toLowerCase();
    if (['post', 'put', 'patch', 'delete'].includes(method)) {
      const url = response.config?.url || '';
      if (url.includes('/watchlist')) {
        invalidateClientCache('/watchlist');
        invalidateClientCache('/cinepath');
      } else if (url.includes('/collections')) {
        invalidateClientCache('/collections');
        invalidateClientCache('/cinepath');
      } else if (url.includes('/lobby')) {
        invalidateClientCache('/lobby');
      }
    }
    return response;
  },
  (error) => {
    if (error.response && error.response.status === 401) {
      const isAuthRoute =
        error.config?.url?.includes('/auth/login') ||
        error.config?.url?.includes('/auth/register');
      if (!isAuthRoute) {
        localStorage.removeItem('cineverse_token');
        localStorage.removeItem('cineverse_user');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('cineverse:unauthorized'));
        }
      }
    }
    return Promise.reject(error);
  }
);

export default API;
