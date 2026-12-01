const axios = require('axios');
const https = require('https');

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

// Persistent IPv4 HTTP/TLS keep-alive pool avoids IPv6 stalls/resets and repeated handshakes
const tmdbHttpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 30,
  maxFreeSockets: 10,
  family: 4,
});

const tmdbClient = axios.create({
  baseURL: TMDB_BASE_URL,
  timeout: 6500,
  family: 4,
  httpsAgent: tmdbHttpsAgent,
});

// Fallback mock movies used ONLY when TMDB_API_KEY is not yet added in .env
// This prevents server crashing and allows initial testing
const FALLBACK_MOVIES = [
  {
    id: 550,
    title: 'Fight Club',
    poster_path: '/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg',
    backdrop_path: '/hZkgoQYus5vegHoetLkCJzb17zJ.jpg',
    overview: 'An insomniac office worker and a devil-may-care soap maker form an underground fight club that evolves into much more.',
    release_date: '1999-10-15',
    vote_average: 8.4,
    genre_ids: [18, 53],
  },
  {
    id: 155,
    title: 'The Dark Knight',
    poster_path: '/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
    backdrop_path: '/nMKdUUepR0i5zn0y1T4CsSB5chy.jpg',
    overview: 'Batman raises the stakes in his war on crime with the help of Lt. Jim Gordon and District Attorney Harvey Dent.',
    release_date: '2008-07-18',
    vote_average: 8.5,
    genre_ids: [18, 28, 80],
  },
  {
    id: 27205,
    title: 'Inception',
    poster_path: '/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg',
    backdrop_path: '/s3TBrRGB1iav7gFOCNx3H31MoES.jpg',
    overview: 'Cobb, a skilled thief who steals secrets from deep within the subconscious during sleep, is offered a chance to regain his old life.',
    release_date: '2010-07-16',
    vote_average: 8.4,
    genre_ids: [28, 878, 12],
  },
  {
    id: 157336,
    title: 'Interstellar',
    poster_path: '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
    backdrop_path: '/xJHokMbljvjADYdit5fK5VQsXEG.jpg',
    overview: 'The adventures of a group of explorers who make use of a newly discovered wormhole to surpass the limitations on human space travel.',
    release_date: '2014-11-05',
    vote_average: 8.4,
    genre_ids: [12, 18, 878],
  },
  {
    id: 299536,
    title: 'Avengers: Infinity War',
    poster_path: '/7WsyChQLEftFiDOVTGkv3hFpyyt.jpg',
    backdrop_path: '/lmZFxVIz3ujsbUpognM1vIRNCu9.jpg',
    overview: 'As the Avengers and their allies continue to protect the world, a new danger has emerged from the cosmic shadows: Thanos.',
    release_date: '2018-04-27',
    vote_average: 8.3,
    genre_ids: [12, 28, 878],
  },
  {
    id: 238,
    title: 'The Godfather',
    poster_path: '/3bhkrj58Vtu7enYsRolD1fZdja1.jpg',
    backdrop_path: '/tmU7GeKVybMWFButWEGl2M4GeiP.jpg',
    overview: 'Spanning the years 1945 to 1955, a chronicle of the fictional Italian-American Corleone crime family.',
    release_date: '1972-03-24',
    vote_average: 8.7,
    genre_ids: [18, 80],
  },
];

const GENRE_MAP = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

// In-Memory Stale-While-Revalidate Cache & In-Flight Request Deduplication
const tmdbCache = new Map();
const inflightRequests = new Map();
const DEFAULT_TTL_MS = 10 * 60 * 1000; // 10 minutes fresh window for discovery/trending lists
const DEFAULT_STALE_MS = 60 * 60 * 1000; // Serve stale immediately up to 60 minutes while refreshing
const DETAILS_TTL_MS = 30 * 60 * 1000; // 30 minutes fresh window for movie details
const DETAILS_STALE_MS = 2 * 60 * 60 * 1000; // 2 hours stale window for movie details

const buildCacheKey = (endpoint, params = {}) => {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return `${endpoint}?${sorted}`;
};

const getCachedEntry = (key) => {
  const entry = tmdbCache.get(key);
  if (!entry) return null;
  const now = Date.now();
  if (now > entry.staleUntil) {
    tmdbCache.delete(key);
    return null;
  }
  return {
    data: entry.data,
    isFresh: now <= entry.expiry,
  };
};

const setCachedData = (key, data, ttlMs = DEFAULT_TTL_MS, staleMs = DEFAULT_STALE_MS) => {
  if (tmdbCache.size > 800) {
    const oldestKey = tmdbCache.keys().next().value;
    tmdbCache.delete(oldestKey);
  }
  const now = Date.now();
  tmdbCache.set(key, {
    data,
    expiry: now + ttlMs,
    staleUntil: now + staleMs,
  });
};

const performTMDBRequest = async (endpoint, params, cacheKey, apiKey) => {
  if (inflightRequests.has(cacheKey)) {
    return inflightRequests.get(cacheKey);
  }

  const isBearer = apiKey.startsWith('eyJ');
  const headers = isBearer ? { Authorization: `Bearer ${apiKey}` } : {};
  const queryParams = {
    language: 'en-US',
    ...params,
  };

  if (!isBearer) {
    queryParams.api_key = apiKey;
  }

  const executeWithRetry = async (attempt = 0) => {
    try {
      return await tmdbClient.get(endpoint, { headers, params: queryParams });
    } catch (err) {
      const transient =
        err.code === 'ECONNRESET' ||
        err.code === 'ETIMEDOUT' ||
        err.code === 'ECONNABORTED' ||
        (err.response && err.response.status >= 500);
      if (transient && attempt < 2) {
        return executeWithRetry(attempt + 1);
      }
      throw err;
    }
  };

  const reqPromise = executeWithRetry()
    .then((response) => {
      if (response && response.data) {
        const isDetails = endpoint.includes('/movie/') && !endpoint.includes('/movie/now_playing') && !endpoint.includes('/movie/popular') && !endpoint.includes('/movie/top_rated');
        const ttl = isDetails ? DETAILS_TTL_MS : DEFAULT_TTL_MS;
        const stale = isDetails ? DETAILS_STALE_MS : DEFAULT_STALE_MS;
        setCachedData(cacheKey, response.data, ttl, stale);
      }
      return response.data;
    })
    .finally(() => {
      inflightRequests.delete(cacheKey);
    });

  inflightRequests.set(cacheKey, reqPromise);
  return reqPromise;
};

// Helper: Make calls to TMDB API with Stale-While-Revalidate + In-Flight Deduplication
const fetchFromTMDB = async (endpoint, params = {}) => {
  const apiKey = process.env.TMDB_API_KEY;

  if (!apiKey || apiKey === 'your_tmdb_api_key_here') {
    console.warn(`[TMDB Service] No TMDB_API_KEY set. Returning sample data for ${endpoint}`);
    return null;
  }

  const cacheKey = buildCacheKey(endpoint, params);
  const cached = getCachedEntry(cacheKey);
  if (cached) {
    if (!cached.isFresh) {
      // Refresh stale entry silently in background without blocking user response
      performTMDBRequest(endpoint, params, cacheKey, apiKey).catch(() => {});
    }
    return cached.data;
  }

  return performTMDBRequest(endpoint, params, cacheKey, apiKey);
};

// Pre-warm core discovery feeds (throttled to max once every 5 minutes)
let lastWarmTime = 0;
const warmMovieCaches = () => {
  const now = Date.now();
  if (now - lastWarmTime < 5 * 60 * 1000) return;
  lastWarmTime = now;

  Promise.allSettled([
    getTrending('week', 1),
    getNowPlaying(1),
    getUpcoming(1),
    getTopRated(1),
    getPopular(1),
    getGenres(),
  ]).catch(() => {});
};

// Service Methods
const getTrending = async (timeWindow = 'week', page = 1) => {
  if (page === 1) warmMovieCaches();
  const data = await fetchFromTMDB(`/trending/movie/${timeWindow}`, { page });
  return data ? data.results : FALLBACK_MOVIES;
};

const getNowPlaying = async (page = 1) => {
  const data = await fetchFromTMDB('/movie/now_playing', { page });
  return data ? data.results : FALLBACK_MOVIES;
};

const getPopular = async (page = 1) => {
  const data = await fetchFromTMDB('/movie/popular', { page });
  return data ? data.results : FALLBACK_MOVIES;
};

const getUpcoming = async (page = 1) => {
  const today = new Date().toISOString().split('T')[0];
  // Strictly discover unreleased movies with release date >= today
  const data = await fetchFromTMDB('/discover/movie', {
    'primary_release_date.gte': today,
    sort_by: 'popularity.desc',
    include_adult: false,
    include_video: false,
    page,
  });

  const results = data ? data.results : FALLBACK_MOVIES.slice(0, 3);
  // Guarantee only true future movies and sort chronologically (soonest upcoming first)
  return results
    .filter((m) => m.release_date && m.release_date >= today)
    .sort((a, b) => new Date(a.release_date) - new Date(b.release_date));
};

const getTopRated = async (page = 1) => {
  const data = await fetchFromTMDB('/movie/top_rated', { page });
  const results = data ? data.results : FALLBACK_MOVIES;
  // Strictly sort descending by vote_average (highest rated first, e.g. 9.0+ at the top)
  return results.sort((a, b) => {
    const diff = (b.vote_average || 0) - (a.vote_average || 0);
    if (Math.abs(diff) > 0.01) return diff;
    return (b.vote_count || 0) - (a.vote_count || 0);
  });
};

const searchMovies = async (query, page = 1) => {
  if (!query) return [];
  const data = await fetchFromTMDB('/search/movie', { query, page, include_adult: false });
  if (data) return data.results;

  // Simple query match on fallback movies if no API key is present
  const q = query.toLowerCase();
  return FALLBACK_MOVIES.filter((m) => m.title.toLowerCase().includes(q));
};

const getMovieDetails = async (movieId) => {
  const [detailsRes, providersRes] = await Promise.allSettled([
    fetchFromTMDB(`/movie/${movieId}`, {
      append_to_response: 'videos,credits,similar,recommendations,release_dates',
    }),
    fetchFromTMDB(`/movie/${movieId}/watch/providers`),
  ]);

  const data = detailsRes.status === 'fulfilled' ? detailsRes.value : null;
  const providersData = providersRes.status === 'fulfilled' ? providersRes.value : null;

  if (data) {
    // Determine the most accurate regional theatrical launch date
    if (data.release_dates && Array.isArray(data.release_dates.results)) {
      const inCountry = data.release_dates.results.find((c) => c.iso_3166_1 === 'IN');
      const usCountry = data.release_dates.results.find((c) => c.iso_3166_1 === 'US');

      const findTheatrical = (c) => {
        if (!c || !Array.isArray(c.release_dates)) return null;
        // Type 3 is general theatrical release; fallback to first available
        const theatrical = c.release_dates.find((d) => d.type === 3) || c.release_dates[0];
        return theatrical ? theatrical.release_date.split('T')[0] : null;
      };

      const inDate = findTheatrical(inCountry);
      const usDate = findTheatrical(usCountry);

      if (inDate) {
        data.release_date = inDate;
      } else if (usDate) {
        data.release_date = usDate;
      }

      // Extract regional age rating / certification (e.g. PG-13, R, 18+, A, U/A)
      let certification = '';
      const gbCountry = data.release_dates.results.find((c) => c.iso_3166_1 === 'GB');

      const getCert = (c) => {
        if (!c || !Array.isArray(c.release_dates)) return '';
        const match = c.release_dates.find((d) => d.certification && d.certification.trim());
        return match ? match.certification.trim() : '';
      };

      certification = getCert(usCountry) || getCert(gbCountry) || getCert(inCountry);
      if (!certification) {
        for (const c of data.release_dates.results) {
          const found = getCert(c);
          if (found) {
            certification = found;
            break;
          }
        }
      }

      data.certification = certification || (data.adult ? '18+' : '');
    }

    // Process and attach aggregated credits data
    const rawCast = data.credits?.cast || [];
    const cast = rawCast.slice(0, 15).map((person) => ({
      id: person.id,
      name: person.name,
      character: person.character,
      profile_path: person.profile_path,
      order: person.order,
    }));
    const rawCrew = data.credits?.crew || [];
    const directors = rawCrew
      .filter((person) => person.job === 'Director')
      .map((person) => ({
        id: person.id,
        name: person.name,
        job: person.job,
        profile_path: person.profile_path,
      }));
    data.creditsData = {
      id: movieId,
      cast,
      directors,
      director: directors[0] || null,
    };

    // Process and attach aggregated videos/trailers
    const rawVideos = data.videos?.results || [];
    const youtubeVideos = rawVideos.filter((v) => v.site === 'YouTube' && v.key);
    data.videosData = youtubeVideos.sort((a, b) => {
      const getPriority = (v) => {
        let score = 0;
        if (v.official) score += 10;
        if (v.type === 'Trailer') score += 5;
        else if (v.type === 'Teaser') score += 3;
        else if (v.type === 'Clip') score += 1;
        return score;
      };
      return getPriority(b) - getPriority(a);
    });

    // Process and attach aggregated recommendations
    const rawRecs =
      (data.recommendations?.results && data.recommendations.results.length > 0)
        ? data.recommendations.results
        : (data.similar?.results || []);
    data.recommendationsData = rawRecs
      .filter((m) => m.poster_path || m.backdrop_path)
      .slice(0, 12);

    // Process and attach watch providers
    const providersMap = providersData?.results || {};
    data.watchProvidersData = {
      id: movieId,
      results: providersMap,
    };

    // Prime the individual caches so downstream requests hit memory instantly (0ms)
    setCachedData(buildCacheKey(`/movie/${movieId}/credits`), data.credits || {}, DETAILS_TTL_MS);
    setCachedData(buildCacheKey(`/movie/${movieId}/videos`), { results: rawVideos }, DETAILS_TTL_MS);
    setCachedData(buildCacheKey(`/movie/${movieId}/watch/providers`), providersData || { results: {} }, DETAILS_TTL_MS);
    setCachedData(buildCacheKey(`/movie/${movieId}/recommendations`), { results: data.recommendationsData }, DETAILS_TTL_MS);

    return data;
  }

  const fallback = FALLBACK_MOVIES.find((m) => m.id === parseInt(movieId, 10)) || FALLBACK_MOVIES[0];
  return {
    ...fallback,
    genres: fallback.genre_ids ? fallback.genre_ids.map((id) => ({ id, name: GENRE_MAP[id] || 'General' })) : [],
    runtime: 139,
    tagline: 'Mischief. Mayhem. Soap.',
    credits: {
      cast: [
        { name: 'Brad Pitt', character: 'Tyler Durden' },
        { name: 'Edward Norton', character: 'The Narrator' },
        { name: 'Helena Bonham Carter', character: 'Marla Singer' },
      ],
    },
    videos: { results: [] },
  };
};

const getGenres = async () => {
  const data = await fetchFromTMDB('/genre/movie/list');
  if (data && data.genres) return data.genres;

  return Object.entries(GENRE_MAP).map(([id, name]) => ({
    id: parseInt(id, 10),
    name,
  }));
};

const getMovieVideos = async (movieId) => {
  const data = await fetchFromTMDB(`/movie/${movieId}/videos`);
  if (data && Array.isArray(data.results)) {
    const youtubeVideos = data.results.filter((v) => v.site === 'YouTube' && v.key);
    return youtubeVideos.sort((a, b) => {
      const getPriority = (v) => {
        let score = 0;
        if (v.official) score += 10;
        if (v.type === 'Trailer') score += 5;
        else if (v.type === 'Teaser') score += 3;
        else if (v.type === 'Clip') score += 1;
        return score;
      };
      return getPriority(b) - getPriority(a);
    });
  }
  return [];
};

const getMovieWatchProviders = async (movieId) => {
  const data = await fetchFromTMDB(`/movie/${movieId}/watch/providers`);
  if (data && data.results) {
    return {
      id: movieId,
      results: data.results,
    };
  }
  return { id: movieId, results: {} };
};

const getMovieCredits = async (movieId) => {
  const data = await fetchFromTMDB(`/movie/${movieId}/credits`);
  if (data) {
    const cast = (data.cast || []).slice(0, 15).map((person) => ({
      id: person.id,
      name: person.name,
      character: person.character,
      profile_path: person.profile_path,
      order: person.order,
    }));

    const directors = (data.crew || [])
      .filter((person) => person.job === 'Director')
      .map((person) => ({
        id: person.id,
        name: person.name,
        job: person.job,
        profile_path: person.profile_path,
      }));

    return {
      id: movieId,
      cast,
      directors,
      director: directors[0] || null,
    };
  }
  return { id: movieId, cast: [], directors: [], director: null };
};

const getMovieRecommendations = async (movieId) => {
  let data = await fetchFromTMDB(`/movie/${movieId}/recommendations`);
  if (!data || !Array.isArray(data.results) || data.results.length === 0) {
    data = await fetchFromTMDB(`/movie/${movieId}/similar`);
  }
  if (data && Array.isArray(data.results)) {
    return data.results.filter((m) => m.poster_path || m.backdrop_path).slice(0, 12);
  }
  return [];
};

const getTMDBCollection = async (collectionId) => {
  const data = await fetchFromTMDB(`/collection/${collectionId}`);
  return data || null;
};

// Lightweight TMDB metadata lookup cached in memory so MongoDB never needs to store movie posters/backdrops/overviews
const getMovieBriefMeta = async (tmdbId) => {
  const numericId = Number(tmdbId);
  if (!numericId || numericId >= 10000000) return null;

  const briefKey = buildCacheKey(`/brief/${numericId}`);
  const cachedBrief = getCachedEntry(briefKey);
  if (cachedBrief) {
    return cachedBrief.data;
  }

  // Reuse full movie details cache if already loaded
  const detailsKey = buildCacheKey(`/movie/${numericId}`, {
    append_to_response: 'videos,credits,similar,recommendations,release_dates',
  });
  const cachedDetails = getCachedEntry(detailsKey);
  if (cachedDetails && cachedDetails.data) {
    const meta = {
      posterPath: cachedDetails.data.poster_path || '',
      backdropPath: cachedDetails.data.backdrop_path || '',
      overview: cachedDetails.data.overview || '',
    };
    setCachedData(briefKey, meta, DETAILS_TTL_MS, DETAILS_STALE_MS);
    return meta;
  }

  try {
    const data = await fetchFromTMDB(`/movie/${numericId}`);
    if (!data) return null;
    const meta = {
      posterPath: data.poster_path || '',
      backdropPath: data.backdrop_path || '',
      overview: data.overview || '',
    };
    setCachedData(briefKey, meta, DETAILS_TTL_MS, DETAILS_STALE_MS);
    return meta;
  } catch (err) {
    return null;
  }
};

// Hydrate Watchlist / Collection / Lobby movie objects dynamically from TMDB memory cache
const hydrateMoviesWithTMDB = async (items, { includeOverview = false } = {}) => {
  if (!Array.isArray(items) || items.length === 0) return items;

  const plainItems = items.map((item) => (item && typeof item.toObject === 'function' ? item.toObject() : { ...item }));
  const uniqueMissingIds = [
    ...new Set(
      plainItems
        .filter((m) => m && m.tmdbId && (!m.posterPath || !m.backdropPath || (includeOverview && !m.overview)))
        .map((m) => Number(m.tmdbId))
    ),
  ];

  if (uniqueMissingIds.length === 0) {
    return plainItems;
  }

  const metaResults = await Promise.allSettled(uniqueMissingIds.map((id) => getMovieBriefMeta(id)));
  const metaMap = new Map();
  uniqueMissingIds.forEach((id, idx) => {
    const res = metaResults[idx];
    if (res.status === 'fulfilled' && res.value) {
      metaMap.set(id, res.value);
    }
  });

  return plainItems.map((m) => {
    if (!m || !m.tmdbId) return m;
    const meta = metaMap.get(Number(m.tmdbId));
    if (!meta) return m;
    return {
      ...m,
      posterPath: m.posterPath || meta.posterPath || '',
      backdropPath: m.backdropPath || meta.backdropPath || '',
      ...(includeOverview ? { overview: m.overview || meta.overview || '' } : {}),
    };
  });
};

module.exports = {
  getTrending,
  getNowPlaying,
  getPopular,
  getUpcoming,
  getTopRated,
  searchMovies,
  getMovieDetails,
  getGenres,
  getMovieVideos,
  getMovieWatchProviders,
  getMovieCredits,
  getMovieRecommendations,
  getTMDBCollection,
  getMovieBriefMeta,
  hydrateMoviesWithTMDB,
  warmMovieCaches,
  GENRE_MAP,
};
