import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import ReminderNotificationListener from './components/ReminderNotificationListener';
import ErrorBoundary from './components/ErrorBoundary';
import {
  loadDiscoveryPage,
  loadMovieDetailPage,
  loadDashboardPage,
  loadWatchlistPage,
  loadSharedWatchlistPage,
  loadRemindersPage,
  loadProfilePage,
  loadMovieNightLobbyPage,
  loadCineCollectionsPage,
  loadCollectionDetailPage,
  loadSharedCollectionPage,
} from './utils/routePreloaders';

// Direct Core Entry Pages
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';

// Lazy Loaded Pages for Performance & Bundle Splitting
const DiscoveryPage = lazy(loadDiscoveryPage);
const MovieDetailPage = lazy(loadMovieDetailPage);
const DashboardPage = lazy(loadDashboardPage);
const WatchlistPage = lazy(loadWatchlistPage);
const SharedWatchlistPage = lazy(loadSharedWatchlistPage);
const RemindersPage = lazy(loadRemindersPage);
const ProfilePage = lazy(loadProfilePage);
const MovieNightLobbyPage = lazy(loadMovieNightLobbyPage);
const CineCollectionsPage = lazy(loadCineCollectionsPage);
const CollectionDetailPage = lazy(loadCollectionDetailPage);
const SharedCollectionPage = lazy(loadSharedCollectionPage);

const RouteLoadingFallback = () => (
  <div
    style={{
      minHeight: '60vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'column',
      gap: '16px',
    }}
  >
    <div
      style={{
        width: '40px',
        height: '40px',
        border: '3px solid rgba(var(--accent-rgb), 0.2)',
        borderTopColor: 'var(--accent-primary)',
        borderRadius: '50%',
        animation: 'spin 0.75s linear infinite',
      }}
    />
    <span
      style={{
        fontSize: '0.85rem',
        color: 'var(--text-muted)',
        letterSpacing: '0.04em',
      }}
    >
      Loading Premiere...
    </span>
  </div>
);

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <div className="app-layout">
            <ReminderNotificationListener />
            <Navbar />
            <main className="main-content">
              <ErrorBoundary>
                <Suspense fallback={<RouteLoadingFallback />}>
                  <Routes>
              {/* Public Routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/discover" element={<DiscoveryPage />} />
              <Route path="/movies/:id" element={<MovieDetailPage />} />
              <Route path="/movie/:id" element={<MovieDetailPage />} />
              <Route path="/lobby" element={<MovieNightLobbyPage />} />
              <Route path="/lobby/:code" element={<MovieNightLobbyPage />} />
              <Route path="/shared/watchlist/:userId" element={<SharedWatchlistPage />} />
              <Route path="/shared/collection/:shareCode" element={<SharedCollectionPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Protected User Routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/collections"
                element={
                  <ProtectedRoute>
                    <CineCollectionsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/collections/:id"
                element={
                  <ProtectedRoute>
                    <CollectionDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/watchlist"
                element={
                  <ProtectedRoute>
                    <WatchlistPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reminders"
                element={
                  <ProtectedRoute>
                    <RemindersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />

              {/* Catch-all Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
              </ErrorBoundary>
          </main>
          <Footer />
        </div>
      </Router>
    </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
