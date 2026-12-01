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

// Client-Side In-Memory + sessionStorage Cache with Stale-While-Revalidate & In-Flight Deduplication
const clientCache = new Map();
const inflightRequests = new Map();
const DEFAULT_CLIENT_TTL = 5 * 60 * 1000; // 5 minutes fresh window for movie lists
const DETAILS_CLIENT_TTL = 15 * 60 * 1000; // 15 minutes fresh window for details & CinePath
const WATCHLIST_CLIENT_TTL = 45 * 1000; // 45s cache for watchlist to stop duplicate tab mounts hitting DB
const SESSION_STALE_WINDOW = 30 * 60 * 1000; // Serve stale public movie data up to 30m while refreshing
const SESSION_PREFIX = 'cv_api_cache:';

const getCacheKey = (url, params) => {
  if (!params) return url;
  const queryString = new URLSearchParams(params).toString();
  return queryString ? `${url}?${queryString}` : url;
};

const isPublicPersistableUrl = (url) => {
  if (!url) return false;
  return url.startsWith('/movies');
};

const isCacheableUrl = (url) => {
  if (!url) return false;
  return (
    url.startsWith('/movies') ||
    url.startsWith('/cinepath') ||
    url.startsWith('/collections/public') ||
    url.startsWith('/collections/shared') ||
    url === '/watchlist' ||
    url === '/watchlist/stats'
  );
};

const getTtlForUrl = (url) => {
  if (url === '/watchlist' || url === '/watchlist/stats') return WATCHLIST_CLIENT_TTL;
  if (url.includes('/movies/') || url.includes('/cinepath/')) return DETAILS_CLIENT_TTL;
  return DEFAULT_CLIENT_TTL;
};

const readSessionCache = (cacheKey) => {
  try {
    const raw = sessionStorage.getItem(SESSION_PREFIX + cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const now = Date.now();
    if (now > parsed.staleUntil) {
      sessionStorage.removeItem(SESSION_PREFIX + cacheKey);
      return null;
    }
    return {
      response: { data: parsed.data, status: 200 },
      isFresh: now <= parsed.expiry,
    };
  } catch (e) {
    return null;
  }
};

const writeSessionCache = (cacheKey, data, ttl) => {
  try {
    const now = Date.now();
    const payload = JSON.stringify({
      data,
      expiry: now + ttl,
      staleUntil: now + SESSION_STALE_WINDOW,
    });
    sessionStorage.setItem(SESSION_PREFIX + cacheKey, payload);
  } catch (e) {
    // Ignore storage quota errors safely
  }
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

// Wrap API.get with instant in-memory + sessionStorage SWR cache and inflight deduplication
const originalGet = API.get.bind(API);
API.get = async (url, config = {}) => {
  const skipCache = config?.skipCache === true;
  const cacheKey = getCacheKey(url, config?.params);
  const cacheable = !skipCache && isCacheableUrl(url);

  if (cacheable) {
    const cached = clientCache.get(cacheKey);
    if (cached && Date.now() < cached.expiry) {
      return cached.response;
    }

    // Check sessionStorage for public movie catalog (survives page reloads & avoids cold start lag)
    if (isPublicPersistableUrl(url)) {
      const persisted = readSessionCache(cacheKey);
      if (persisted) {
        const ttl = getTtlForUrl(url);
        clientCache.set(cacheKey, {
          response: persisted.response,
          expiry: Date.now() + (persisted.isFresh ? ttl : 15000),
        });
        if (!persisted.isFresh && !inflightRequests.has(cacheKey)) {
          // Silently refresh stale cache in background
          originalGet(url, config)
            .then((freshRes) => {
              if (freshRes?.status === 200) {
                clientCache.set(cacheKey, { response: freshRes, expiry: Date.now() + ttl });
                writeSessionCache(cacheKey, freshRes.data, ttl);
              }
            })
            .catch(() => {});
        }
        return persisted.response;
      }
    }

    // Reuse inflight promise to avoid firing duplicate simultaneous requests
    if (inflightRequests.has(cacheKey)) {
      return inflightRequests.get(cacheKey);
    }
  }

  const requestPromise = originalGet(url, config)
    .then((response) => {
      if (cacheable && response.status === 200) {
        const ttl = getTtlForUrl(url);
        clientCache.set(cacheKey, {
          response,
          expiry: Date.now() + ttl,
        });
        if (isPublicPersistableUrl(url)) {
          writeSessionCache(cacheKey, response.data, ttl);
        }
      }
      return response;
    })
    .finally(() => {
      inflightRequests.delete(cacheKey);
    });

  if (cacheable) {
    inflightRequests.set(cacheKey, requestPromise);
  }

  return requestPromise;
};

// Quiet background prefetch (deduplicated, never throws)
API.prefetch = (url, config = {}) => {
  const cacheKey = getCacheKey(url, config?.params);
  const cached = clientCache.get(cacheKey);
  if (cached && Date.now() < cached.expiry) return;
  if (inflightRequests.has(cacheKey)) return;
  API.get(url, config).catch(() => {});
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
