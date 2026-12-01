// Shared lazy route import factories for code splitting and navbar hover preloading
export const loadDiscoveryPage = () => import('../pages/DiscoveryPage');
export const loadMovieDetailPage = () => import('../pages/MovieDetailPage');
export const loadDashboardPage = () => import('../pages/DashboardPage');
export const loadWatchlistPage = () => import('../pages/WatchlistPage');
export const loadSharedWatchlistPage = () => import('../pages/SharedWatchlistPage');
export const loadRemindersPage = () => import('../pages/RemindersPage');
export const loadProfilePage = () => import('../pages/ProfilePage');
export const loadMovieNightLobbyPage = () => import('../pages/MovieNightLobbyPage');
export const loadCineCollectionsPage = () => import('../pages/CineCollectionsPage');
export const loadCollectionDetailPage = () => import('../pages/CollectionDetailPage');
export const loadSharedCollectionPage = () => import('../pages/SharedCollectionPage');

const preloaded = new Set();

export const preloadRoute = (path) => {
  if (!path || preloaded.has(path)) return;
  preloaded.add(path);

  if (path.startsWith('/discover')) loadDiscoveryPage().catch(() => {});
  else if (path.startsWith('/movies/')) loadMovieDetailPage().catch(() => {});
  else if (path.startsWith('/lobby')) loadMovieNightLobbyPage().catch(() => {});
  else if (path.startsWith('/watchlist')) loadWatchlistPage().catch(() => {});
  else if (path.startsWith('/collections')) loadCineCollectionsPage().catch(() => {});
  else if (path.startsWith('/dashboard')) loadDashboardPage().catch(() => {});
  else if (path.startsWith('/reminders')) loadRemindersPage().catch(() => {});
  else if (path.startsWith('/profile')) loadProfilePage().catch(() => {});
};
