require('dotenv').config();
const express = require('express');
const cors = require('cors');
const compression = require('compression');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const movieRoutes = require('./routes/movieRoutes');
const watchlistRoutes = require('./routes/watchlistRoutes');
const lobbyRoutes = require('./routes/lobbyRoutes');
const collectionRoutes = require('./routes/collectionRoutes');
const cinepathRoutes = require('./routes/cinepathRoutes');
const { warmMovieCaches } = require('./services/tmdbService');

const app = express();

// Enable gzip/deflate compression for all API responses
app.use(compression({ threshold: 512 }));

// CORS configuration supporting credentials and dynamic origins across Vercel deployments
app.use(
  cors({
    origin: true, // Dynamically reflects origin so cookies/headers work without wildcard conflict
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  })
);

// Respond to preflight requests immediately
app.options('*', cors());

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Ensure MongoDB Atlas connection is active only for routes backed by MongoDB
// Public TMDB and CinePath routes run purely in memory/TMDB without waiting on DB
app.use(async (req, res, next) => {
  if (req.path.startsWith('/api/movies') || req.path === '/api/health') {
    return next();
  }
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('Database connection error in middleware:', err.message);
    if (req.path.startsWith('/api/auth') || req.path.startsWith('/api/watchlist')) {
      return res.status(503).json({
        success: false,
        message: 'Database service is temporarily unavailable. Please retry in a few moments.',
      });
    }
    next();
  }
});

// High-Performance HTTP Cache Headers: Enable edge and browser caching for public movie catalog
app.use((req, res, next) => {
  if (req.method === 'GET') {
    if (req.path.startsWith('/api/movies') || req.path.startsWith('/api/cinepath')) {
      res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    } else {
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
  next();
});

// Health Check Route
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'CineVerse REST API is running smoothly',
    timestamp: new Date().toISOString(),
  });
});

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/movies', movieRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/lobby', lobbyRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api/cinepath', cinepathRoutes);

// Error Handling Middlewares
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Start server only when running locally (not in Vercel serverless environment)
if (!process.env.VERCEL && process.env.NODE_ENV !== 'test') {
  app.listen(PORT, async () => {
    console.log(`[CineVerse Server] running on port ${PORT}`);
    console.log(`[Health check] available at http://localhost:${PORT}/api/health`);
    warmMovieCaches();
    try {
      await connectDB();
    } catch (err) {
      console.warn('[DB Warmup] Deferred DB connection:', err.message);
    }
  });
}

module.exports = app;
