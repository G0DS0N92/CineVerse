import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useIsMobile from '../hooks/useIsMobile';
import { preloadRoute } from '../utils/routePreloaders';

const MobileBottomNav = () => {
  const isMobile = useIsMobile(768);
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);

  // Close action sheet automatically whenever the user navigates
  useEffect(() => {
    setSheetOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!sheetOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [sheetOpen]);

  if (!isMobile) return null;

  const isMoreRouteActive =
    location.pathname.startsWith('/lobby') ||
    location.pathname === '/reminders' ||
    location.pathname === '/dashboard' ||
    location.pathname === '/profile';

  const handleSignOut = () => {
    setSheetOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <>
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `mobile-bottom-tab ${isActive ? 'active' : ''}`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
          <span>Home</span>
        </NavLink>

        <NavLink
          to="/discover"
          className={({ isActive }) => `mobile-bottom-tab ${isActive ? 'active' : ''}`}
          onTouchStart={() => preloadRoute('/discover')}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
          </svg>
          <span>Discover</span>
        </NavLink>

        {isAuthenticated ? (
          <>
            <NavLink
              to="/watchlist"
              className={({ isActive }) => `mobile-bottom-tab ${isActive ? 'active' : ''}`}
              onTouchStart={() => preloadRoute('/watchlist')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
              <span>Watchlist</span>
            </NavLink>

            <NavLink
              to="/collections"
              className={({ isActive }) => `mobile-bottom-tab ${isActive ? 'active' : ''}`}
              onTouchStart={() => preloadRoute('/collections')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 2 2 7 12 12 22 7 12 2" />
                <polyline points="2 17 12 22 22 17" />
                <polyline points="2 12 12 17 22 12" />
              </svg>
              <span>Collections</span>
            </NavLink>

            <button
              type="button"
              className={`mobile-bottom-tab ${sheetOpen || isMoreRouteActive ? 'active' : ''}`}
              onClick={() => setSheetOpen((prev) => !prev)}
              aria-expanded={sheetOpen}
              aria-haspopup="dialog"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
              </svg>
              <span>More</span>
            </button>
          </>
        ) : (
          <>
            <NavLink
              to="/lobby"
              className={({ isActive }) => `mobile-bottom-tab ${isActive ? 'active' : ''}`}
              onTouchStart={() => preloadRoute('/lobby')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span>Movie Night</span>
            </NavLink>

            <NavLink
              to="/login"
              className={({ isActive }) => `mobile-bottom-tab ${isActive ? 'active' : ''}`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                <polyline points="10 17 15 12 10 7" />
                <line x1="15" y1="12" x2="3" y2="12" />
              </svg>
              <span>Sign In</span>
            </NavLink>
          </>
        )}
      </nav>

      {/* Dedicated Mobile More & Account Sheet */}
      {sheetOpen &&
        isAuthenticated &&
        createPortal(
          <div className="mobile-sheet-backdrop" onClick={() => setSheetOpen(false)}>
            <div
              className="mobile-sheet-panel"
              role="dialog"
              aria-label="More navigation options"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mobile-sheet-handle" />

              <div className="mobile-sheet-user-row">
                {user?.avatar ? (
                  <img src={user.avatar} alt={user.name || 'Account'} className="mobile-sheet-avatar" />
                ) : (
                  <div className="mobile-sheet-initial">
                    {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                )}
                <div className="mobile-sheet-user-meta">
                  <div className="mobile-sheet-user-name">{user?.name || 'Account'}</div>
                  {user?.email && <div className="mobile-sheet-user-email">{user.email}</div>}
                </div>
                <button
                  type="button"
                  className="mobile-sheet-close"
                  onClick={() => setSheetOpen(false)}
                  aria-label="Close menu"
                >
                  &times;
                </button>
              </div>

              <div className="mobile-sheet-grid">
                <Link to="/reminders" className={`mobile-sheet-card ${location.pathname === '/reminders' ? 'active' : ''}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  <div>
                    <div className="mobile-sheet-card-title">Reminders</div>
                    <div className="mobile-sheet-card-sub">Premiere alerts</div>
                  </div>
                </Link>

                <Link to="/lobby" className={`mobile-sheet-card ${location.pathname.startsWith('/lobby') ? 'active' : ''}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <div>
                    <div className="mobile-sheet-card-title">Movie Night</div>
                    <div className="mobile-sheet-card-sub">Voting lobby</div>
                  </div>
                </Link>

                <Link to="/watchlist?tab=Watched" className="mobile-sheet-card">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="2" width="20" height="20" rx="2" />
                    <line x1="7" y1="2" x2="7" y2="22" />
                    <line x1="17" y1="2" x2="17" y2="22" />
                    <line x1="2" y1="12" x2="22" y2="12" />
                  </svg>
                  <div>
                    <div className="mobile-sheet-card-title">Ticket Passes</div>
                    <div className="mobile-sheet-card-sub">Archived passes</div>
                  </div>
                </Link>

                <Link to="/dashboard" className={`mobile-sheet-card ${location.pathname === '/dashboard' ? 'active' : ''}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="7" height="7" />
                    <rect x="14" y="3" width="7" height="7" />
                    <rect x="14" y="14" width="7" height="7" />
                    <rect x="3" y="14" width="7" height="7" />
                  </svg>
                  <div>
                    <div className="mobile-sheet-card-title">Dashboard</div>
                    <div className="mobile-sheet-card-sub">Your analytics</div>
                  </div>
                </Link>

                <Link to="/profile" className={`mobile-sheet-card ${location.pathname === '/profile' ? 'active' : ''}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <div>
                    <div className="mobile-sheet-card-title">Profile</div>
                    <div className="mobile-sheet-card-sub">Account & theme</div>
                  </div>
                </Link>

                <button type="button" className="mobile-sheet-card signout" onClick={handleSignOut}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  <div>
                    <div className="mobile-sheet-card-title">Sign Out</div>
                    <div className="mobile-sheet-card-sub">End session</div>
                  </div>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default MobileBottomNav;
