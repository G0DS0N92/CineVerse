import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import CinemaGlowSwitcher from './CinemaGlowSwitcher';

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [navSearch, setNavSearch] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef(null);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Close more menu on outside click or Escape key
  useEffect(() => {
    if (!moreMenuOpen) return;
    const handleOutsideClick = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setMoreMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreMenuOpen]);

  // Close user dropdown menu on outside click or Escape key
  useEffect(() => {
    if (!userMenuOpen) return;
    const handleOutsideClick = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (navSearch.trim()) {
      navigate(`/discover?search=${encodeURIComponent(navSearch.trim())}`);
      setNavSearch('');
    }
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        {/* Left Section: Brand Logo & Navigation Links */}
        <div className="navbar-left">
          <Link to="/" className="brand-logo">
            <span className="brand-icon" style={{ display: 'flex', alignItems: 'center' }}>
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18" />
                <line x1="7" y1="2" x2="7" y2="22" />
                <line x1="17" y1="2" x2="17" y2="22" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <line x1="2" y1="7" x2="7" y2="7" />
                <line x1="2" y1="17" x2="7" y2="17" />
                <line x1="17" y1="17" x2="22" y2="17" />
                <line x1="17" y1="7" x2="22" y2="7" />
              </svg>
            </span>
            <span>Cine<span className="brand-highlight">Verse</span></span>
          </Link>

          {/* Navigation Links */}
          <ul className="nav-links">
          <li>
            <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end>
              Home
            </NavLink>
          </li>
          <li>
            <NavLink to="/discover" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Discover
            </NavLink>
          </li>
          <li>
            <NavLink to="/lobby" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Movie Night
            </NavLink>
          </li>

          {isAuthenticated && (
            <>
              <li>
                <NavLink to="/watchlist" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  Watchlist
                </NavLink>
              </li>
              <li>
                <NavLink to="/collections" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  Collections
                </NavLink>
              </li>
              <li className="nav-more-dropdown-wrap" ref={moreMenuRef}>
                <button
                  type="button"
                  className={`nav-link nav-more-trigger ${moreMenuOpen ? 'open' : ''} ${
                    location.pathname === '/dashboard' || location.pathname === '/reminders'
                      ? 'active'
                      : ''
                  }`}
                  onClick={() => setMoreMenuOpen((prev) => !prev)}
                  title="More Features"
                  aria-haspopup="true"
                  aria-expanded={moreMenuOpen}
                >
                  <span>More</span>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      transform: moreMenuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s ease',
                    }}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {moreMenuOpen && (
                  <div className="nav-more-popover" onClick={() => setMoreMenuOpen(false)}>
                    <Link
                      to="/dashboard"
                      className={`nav-more-item ${location.pathname === '/dashboard' ? 'active' : ''}`}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="7" height="7" />
                        <rect x="14" y="3" width="7" height="7" />
                        <rect x="14" y="14" width="7" height="7" />
                        <rect x="3" y="14" width="7" height="7" />
                      </svg>
                      <div>
                        <div className="nav-more-item-title">Dashboard</div>
                        <div className="nav-more-item-sub">Viewing statistics & habits</div>
                      </div>
                    </Link>

                    <Link
                      to="/reminders"
                      className={`nav-more-item ${location.pathname === '/reminders' ? 'active' : ''}`}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                      </svg>
                      <div>
                        <div className="nav-more-item-title">Reminders</div>
                        <div className="nav-more-item-sub">Scheduled premiere notifications</div>
                      </div>
                    </Link>

                    <Link
                      to="/watchlist?tab=Watched"
                      className="nav-more-item"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="2" width="20" height="20" rx="2" />
                        <line x1="7" y1="2" x2="7" y2="22" />
                        <line x1="17" y1="2" x2="17" y2="22" />
                        <line x1="2" y1="12" x2="22" y2="12" />
                      </svg>
                      <div>
                        <div className="nav-more-item-title">Ticket Passes</div>
                        <div className="nav-more-item-sub">Archived collectible passes</div>
                      </div>
                    </Link>
                  </div>
                )}
              </li>
            </>
          )}
        </ul>
      </div>

      {/* Right Section: Search Bar & Actions (Theme Switcher + Profile / Auth) */}
      <div className="navbar-right">
        {/* Navbar Search Form */}
        <form onSubmit={handleSearchSubmit} className="nav-search-wrap">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="nav-search-icon">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search movies, actors, genres..."
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            className="nav-search-input"
          />
        </form>

        {/* User Auth Actions & Glow Switcher */}
        <div className="nav-auth-buttons">
          <CinemaGlowSwitcher />

          {isAuthenticated ? (
            <div className="nav-user-dropdown-wrap" ref={userMenuRef}>
              <button
                type="button"
                className={`nav-user-pill-btn ${userMenuOpen ? 'active' : ''}`}
                onClick={() => setUserMenuOpen((prev) => !prev)}
                title="Account Details & Settings"
                aria-haspopup="true"
                aria-expanded={userMenuOpen}
              >
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name || 'Account'}
                    className="nav-user-pill-avatar"
                  />
                ) : (
                  <span className="nav-user-pill-initial">
                    {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                  </span>
                )}
                <span className="nav-user-pill-name">{user?.name || 'Account'}</span>
                <svg
                  className={`nav-user-chevron ${userMenuOpen ? 'open' : ''}`}
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {userMenuOpen && (
                <div className="nav-user-popover">
                  {/* Popover Header with User Credentials */}
                  <div className="nav-user-popover-header">
                    <div className="nav-user-popover-avatar-wrap">
                      {user?.avatar ? (
                        <img
                          src={user.avatar}
                          alt={user.name || 'Account'}
                          className="nav-user-popover-avatar"
                        />
                      ) : (
                        <div className="nav-user-popover-initial">
                          {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                        </div>
                      )}
                    </div>
                    <div className="nav-user-popover-info">
                      <div className="nav-user-popover-name">{user?.name || 'CineVerse Member'}</div>
                      <div className="nav-user-popover-email">{user?.email || 'member@cineverse.local'}</div>
                      <span className="nav-user-popover-badge">Verified Cinephile</span>
                    </div>
                  </div>

                  <div className="nav-user-popover-divider" />

                  {/* Quick Action Navigation Links */}
                  <div className="nav-user-popover-links">
                    <Link
                      to="/profile"
                      className="nav-user-popover-link"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                      <span>Profile & Settings</span>
                    </Link>

                    <Link
                      to="/dashboard"
                      className="nav-user-popover-link"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="7" height="7" />
                        <rect x="14" y="3" width="7" height="7" />
                        <rect x="14" y="14" width="7" height="7" />
                        <rect x="3" y="14" width="7" height="7" />
                      </svg>
                      <span>Analytics Dashboard</span>
                    </Link>

                    <Link
                      to="/watchlist"
                      className="nav-user-popover-link"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                      </svg>
                      <span>Personal Watchlist</span>
                    </Link>

                    <Link
                      to="/collections"
                      className="nav-user-popover-link"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="12 2 2 7 12 12 22 7 12 2" />
                        <polyline points="2 17 12 22 22 17" />
                        <polyline points="2 12 12 17 22 12" />
                      </svg>
                      <span>CineCollections</span>
                    </Link>

                    <Link
                      to="/reminders"
                      className="nav-user-popover-link"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                      </svg>
                      <span>Premiere Reminders</span>
                    </Link>

                    <Link
                      to="/watchlist?tab=Watched"
                      className="nav-user-popover-link"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="2" width="20" height="20" rx="2" />
                        <line x1="7" y1="2" x2="7" y2="22" />
                        <line x1="17" y1="2" x2="17" y2="22" />
                        <line x1="2" y1="12" x2="22" y2="12" />
                      </svg>
                      <span>Cinema Ticket Passes</span>
                    </Link>
                  </div>

                  <div className="nav-user-popover-divider" />

                  {/* Sign Out Action Button */}
                  <div className="nav-user-popover-footer">
                    <button
                      type="button"
                      className="nav-user-popover-signout"
                      onClick={() => {
                        setUserMenuOpen(false);
                        handleLogout();
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" y1="12" x2="9" y2="12" />
                      </svg>
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline btn-sm">
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  </nav>
  );
};

export default Navbar;
