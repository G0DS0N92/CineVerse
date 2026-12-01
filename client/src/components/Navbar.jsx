import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import CinemaGlowSwitcher from './CinemaGlowSwitcher';
import API from '../services/api';
import { preloadRoute } from '../utils/routePreloaders';
import { isMovieUnreleased, formatToDDMMYYYY } from '../utils/releaseDateUtils';
import useIsMobile from '../hooks/useIsMobile';

const TMDB_THUMB_BASE = 'https://image.tmdb.org/t/p/w92';

const Navbar = () => {
  const isMobile = useIsMobile(768);
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [navSearch, setNavSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchWrapRef = useRef(null);

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef(null);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const navLinksRef = useRef(null);
  const [navSliderStyle, setNavSliderStyle] = useState({ opacity: 0 });

  const updateNavSlider = useCallback(() => {
    const container = navLinksRef.current;
    if (!container) return;

    const activeEl = container.querySelector('.nav-link.active, .nav-more-trigger.active');
    if (!activeEl) {
      setNavSliderStyle((prev) => ({ ...prev, opacity: 0 }));
      return;
    }

    const x = activeEl.offsetLeft;
    const y = activeEl.offsetTop;
    const width = activeEl.offsetWidth;
    const height = activeEl.offsetHeight;

    setNavSliderStyle({
      width: `${width}px`,
      height: `${height}px`,
      transform: `translate3d(${x}px, ${y}px, 0)`,
      opacity: 1,
    });
  }, []);

  useLayoutEffect(() => {
    if (isMobile) return;
    updateNavSlider();
    const rafId = requestAnimationFrame(updateNavSlider);
    return () => cancelAnimationFrame(rafId);
  }, [location.pathname, isAuthenticated, isMobile, updateNavSlider]);

  useEffect(() => {
    window.addEventListener('resize', updateNavSlider);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(updateNavSlider).catch(() => {});
    }
    return () => window.removeEventListener('resize', updateNavSlider);
  }, [updateNavSlider]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Close search dropdown and mobile drawer on route change
  useEffect(() => {
    setSearchDropdownOpen(false);
    setMobileSearchOpen(false);
    setMobileDrawerOpen(false);
  }, [location.pathname, location.search]);

  // Lock body scroll & handle Escape while mobile left drawer is open
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [mobileDrawerOpen]);

  // Close search dropdown on outside click or Escape key
  useEffect(() => {
    if (!searchDropdownOpen && !mobileSearchOpen) return;
    const handleOutsideClick = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setSearchDropdownOpen(false);
        setMobileSearchOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSearchDropdownOpen(false);
        setMobileSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [searchDropdownOpen, mobileSearchOpen]);

  // Debounced live autocomplete search in navbar
  useEffect(() => {
    const q = navSearch.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await API.get('/movies/search', {
          params: { query: q, page: 1 },
        });
        if (cancelled) return;
        const list = Array.isArray(data?.data) ? data.data : [];
        setSearchResults(list.slice(0, 6));
      } catch (err) {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [navSearch]);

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
      setSearchDropdownOpen(false);
      setMobileSearchOpen(false);
    }
  };

  const handleSelectSuggestion = (movieId) => {
    setNavSearch('');
    setSearchDropdownOpen(false);
    setMobileSearchOpen(false);
    navigate(`/movies/${movieId}`);
  };

  // Dedicated Mobile Top App Header, Left Slide-Out Drawer & Expandable Search
  if (isMobile) {
    return (
      <>
        <header className="navbar mobile-top-nav" ref={searchWrapRef}>
          <div className="mobile-top-bar">
            <div className="mobile-top-left">
              <button
                type="button"
                className={`mobile-drawer-toggle-btn ${mobileDrawerOpen ? 'active' : ''}`}
                onClick={() => setMobileDrawerOpen((prev) => !prev)}
                aria-label="Open navigation menu"
                aria-expanded={mobileDrawerOpen}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="15" y2="18" />
                </svg>
              </button>

              <Link to="/" className="brand-logo mobile-brand-logo">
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
            </div>

            <div className="mobile-top-actions">
              <button
                type="button"
                className={`mobile-icon-btn ${mobileSearchOpen ? 'active' : ''}`}
                onClick={() => setMobileSearchOpen((prev) => !prev)}
                aria-label="Search movies"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>

              <CinemaGlowSwitcher />

              {isAuthenticated ? (
                <Link to="/profile" className="mobile-avatar-btn" aria-label="Open profile">
                  {user?.avatar ? (
                    <img src={user.avatar} alt={user.name || 'Account'} className="mobile-avatar-img" />
                  ) : (
                    <span className="mobile-avatar-initial">
                      {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                    </span>
                  )}
                </Link>
              ) : (
                <Link to="/login" className="btn btn-primary btn-sm mobile-signup-btn">
                  Sign In
                </Link>
              )}
            </div>
          </div>

          {mobileSearchOpen && (
            <div className="mobile-search-panel">
              <form onSubmit={handleSearchSubmit} className="mobile-search-form">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="mobile-search-form-icon">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  placeholder="Search movies, actors, genres..."
                  value={navSearch}
                  onFocus={() => setSearchDropdownOpen(true)}
                  onChange={(e) => {
                    setNavSearch(e.target.value);
                    setSearchDropdownOpen(true);
                  }}
                  className="mobile-search-input"
                  autoFocus
                  aria-label="Search movies"
                />
                {navSearch && (
                  <button
                    type="button"
                    className="mobile-search-clear"
                    onClick={() => setNavSearch('')}
                    aria-label="Clear search"
                  >
                    &times;
                  </button>
                )}
              </form>

              {searchDropdownOpen && navSearch.trim().length >= 2 && (
                <div className="mobile-search-results" role="listbox">
                  {isSearching ? (
                    <div className="nav-search-dropdown-state">Searching movies...</div>
                  ) : searchResults.length === 0 ? (
                    <div className="nav-search-dropdown-state">No movies found for "{navSearch.trim()}"</div>
                  ) : (
                    <>
                      {searchResults.map((m) => {
                        const unreleased = isMovieUnreleased(m.release_date, m.title);
                        const thumbUrl = m.poster_path ? `${TMDB_THUMB_BASE}${m.poster_path}` : '/placeholder-poster.png';
                        const yearText = m.release_date ? m.release_date.split('-')[0] : 'TBD';
                        return (
                          <button
                            key={m.id}
                            type="button"
                            className="nav-search-suggestion"
                            onClick={() => handleSelectSuggestion(m.id)}
                          >
                            <img
                              src={thumbUrl}
                              alt={m.title}
                              className="nav-search-suggestion-thumb"
                              onError={(e) => {
                                e.target.src = '/placeholder-poster.png';
                              }}
                            />
                            <div className="nav-search-suggestion-info">
                              <div className="nav-search-suggestion-title">{m.title}</div>
                              <div className="nav-search-suggestion-meta">
                                <span>{unreleased ? `Premieres ${formatToDDMMYYYY(m.release_date, m.title)}` : yearText}</span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                      <button type="button" className="nav-search-view-all" onClick={handleSearchSubmit}>
                        See all results &rarr;
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </header>

        {/* Left-Side Mobile Navigation Drawer (Mobile Only) */}
        {mobileDrawerOpen &&
          createPortal(
            <div className="mobile-drawer-backdrop" onClick={() => setMobileDrawerOpen(false)}>
              <aside
                className="mobile-drawer-panel"
                role="dialog"
                aria-label="Mobile navigation drawer"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mobile-drawer-header">
                  <Link to="/" className="brand-logo mobile-brand-logo" onClick={() => setMobileDrawerOpen(false)}>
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

                  <button
                    type="button"
                    className="mobile-drawer-close"
                    onClick={() => setMobileDrawerOpen(false)}
                    aria-label="Close navigation menu"
                  >
                    &times;
                  </button>
                </div>

                {isAuthenticated ? (
                  <Link
                    to="/profile"
                    className="mobile-drawer-user"
                    onClick={() => setMobileDrawerOpen(false)}
                  >
                    {user?.avatar ? (
                      <img src={user.avatar} alt={user.name || 'Account'} className="mobile-drawer-avatar" />
                    ) : (
                      <div className="mobile-drawer-initial">
                        {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                      </div>
                    )}
                    <div className="mobile-drawer-user-info">
                      <div className="mobile-drawer-user-name">{user?.name || 'Account'}</div>
                      {user?.email && <div className="mobile-drawer-user-email">{user.email}</div>}
                    </div>
                  </Link>
                ) : (
                  <div className="mobile-drawer-auth-cta">
                    <Link to="/login" className="btn btn-outline btn-sm" onClick={() => setMobileDrawerOpen(false)}>
                      Sign In
                    </Link>
                    <Link to="/register" className="btn btn-primary btn-sm" onClick={() => setMobileDrawerOpen(false)}>
                      Get Started
                    </Link>
                  </div>
                )}

                <div className="mobile-drawer-scroll">
                  <div className="mobile-drawer-section-label">Explore</div>
                  <nav className="mobile-drawer-nav" aria-label="Primary categories">
                    <NavLink to="/" end className={({ isActive }) => `mobile-drawer-link ${isActive ? 'active' : ''}`}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                        <polyline points="9 22 9 12 15 12 15 22" />
                      </svg>
                      <span>Home</span>
                    </NavLink>

                    <NavLink
                      to="/discover"
                      className={({ isActive }) => `mobile-drawer-link ${isActive ? 'active' : ''}`}
                      onTouchStart={() => preloadRoute('/discover')}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
                      </svg>
                      <span>Discover</span>
                    </NavLink>

                    {!isAuthenticated && (
                      <NavLink
                        to="/lobby"
                        className={({ isActive }) => `mobile-drawer-link ${isActive ? 'active' : ''}`}
                        onTouchStart={() => preloadRoute('/lobby')}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                          <circle cx="9" cy="7" r="4" />
                          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                        <span>Movie Night</span>
                      </NavLink>
                    )}
                  </nav>

                  {isAuthenticated && (
                    <>
                      <div className="mobile-drawer-section-label">Library</div>
                      <nav className="mobile-drawer-nav" aria-label="Library categories">
                        <NavLink
                          to="/dashboard"
                          className={({ isActive }) => `mobile-drawer-link ${isActive ? 'active' : ''}`}
                          onTouchStart={() => preloadRoute('/dashboard')}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="3" width="7" height="7" />
                            <rect x="14" y="3" width="7" height="7" />
                            <rect x="14" y="14" width="7" height="7" />
                            <rect x="3" y="14" width="7" height="7" />
                          </svg>
                          <span>Dashboard</span>
                        </NavLink>

                        <NavLink
                          to="/watchlist"
                          className={({ isActive }) => `mobile-drawer-link ${isActive ? 'active' : ''}`}
                          onTouchStart={() => preloadRoute('/watchlist')}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                          </svg>
                          <span>Watchlist</span>
                        </NavLink>

                        <NavLink
                          to="/collections"
                          className={({ isActive }) => `mobile-drawer-link ${isActive ? 'active' : ''}`}
                          onTouchStart={() => preloadRoute('/collections')}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <polygon points="12 2 2 7 12 12 22 7 12 2" />
                            <polyline points="2 17 12 22 22 17" />
                            <polyline points="2 12 12 17 22 12" />
                          </svg>
                          <span>Collections</span>
                        </NavLink>
                      </nav>

                      <div className="mobile-drawer-section-label">More</div>
                      <nav className="mobile-drawer-nav" aria-label="More categories">
                        <NavLink
                          to="/reminders"
                          className={({ isActive }) => `mobile-drawer-link ${isActive ? 'active' : ''}`}
                          onTouchStart={() => preloadRoute('/reminders')}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                          </svg>
                          <span>Reminders</span>
                        </NavLink>

                        <NavLink
                          to="/lobby"
                          className={({ isActive }) => `mobile-drawer-link ${isActive ? 'active' : ''}`}
                          onTouchStart={() => preloadRoute('/lobby')}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                          </svg>
                          <span>Movie Night</span>
                        </NavLink>

                        <Link to="/watchlist?tab=Watched" className="mobile-drawer-link">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="2" y="2" width="20" height="20" rx="2" />
                            <line x1="7" y1="2" x2="7" y2="22" />
                            <line x1="17" y1="2" x2="17" y2="22" />
                            <line x1="2" y1="12" x2="22" y2="12" />
                          </svg>
                          <span>Ticket Passes</span>
                        </Link>

                        <NavLink
                          to="/profile"
                          className={({ isActive }) => `mobile-drawer-link ${isActive ? 'active' : ''}`}
                          onTouchStart={() => preloadRoute('/profile')}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                          </svg>
                          <span>Profile & Settings</span>
                        </NavLink>
                      </nav>
                    </>
                  )}
                </div>

                {isAuthenticated && (
                  <div className="mobile-drawer-footer">
                    <button
                      type="button"
                      className="mobile-drawer-signout"
                      onClick={() => {
                        setMobileDrawerOpen(false);
                        handleLogout();
                      }}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" y1="12" x2="9" y2="12" />
                      </svg>
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </aside>
            </div>,
            document.body
          )}
      </>
    );
  }

  return (
    <nav className="navbar">
      <div className="navbar-container">
        {/* Left Section: Brand Logo & Navigation Links */}
        <div className="navbar-left">
          <Link to="/" className="brand-logo">
            <span className="brand-icon" style={{ display: 'flex', alignItems: 'center' }}>
              <svg
                width="26"
                height="26"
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
          <ul
            ref={navLinksRef}
            className={`nav-links ${navSliderStyle.opacity === 1 ? 'has-slider' : ''}`}
          >
            <li
              className="nav-active-slider"
              aria-hidden="true"
              style={navSliderStyle}
            />
          <li>
            <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end>
              Home
            </NavLink>
          </li>
          <li>
            <NavLink
              to="/discover"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onMouseEnter={() => preloadRoute('/discover')}
              onFocus={() => preloadRoute('/discover')}
            >
              Discover
            </NavLink>
          </li>
          {!isAuthenticated && (
            <li>
              <NavLink
                to="/lobby"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onMouseEnter={() => preloadRoute('/lobby')}
                onFocus={() => preloadRoute('/lobby')}
              >
                Movie Night
              </NavLink>
            </li>
          )}

          {isAuthenticated && (
            <>
              <li>
                <NavLink
                  to="/dashboard"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  onMouseEnter={() => preloadRoute('/dashboard')}
                  onFocus={() => preloadRoute('/dashboard')}
                >
                  Dashboard
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/watchlist"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  onMouseEnter={() => preloadRoute('/watchlist')}
                  onFocus={() => preloadRoute('/watchlist')}
                >
                  Watchlist
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/collections"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  onMouseEnter={() => preloadRoute('/collections')}
                  onFocus={() => preloadRoute('/collections')}
                >
                  Collections
                </NavLink>
              </li>
              <li className="nav-more-dropdown-wrap" ref={moreMenuRef}>
                <button
                  type="button"
                  className={`nav-link nav-more-trigger ${moreMenuOpen ? 'open' : ''} ${
                    location.pathname.startsWith('/lobby') || location.pathname === '/reminders'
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
                      to="/reminders"
                      className={`nav-more-item ${location.pathname === '/reminders' ? 'active' : ''}`}
                      onMouseEnter={() => preloadRoute('/reminders')}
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
                      to="/lobby"
                      className={`nav-more-item ${location.pathname.startsWith('/lobby') ? 'active' : ''}`}
                      onMouseEnter={() => preloadRoute('/lobby')}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                      <div>
                        <div className="nav-more-item-title">Movie Night</div>
                        <div className="nav-more-item-sub">Group watch & voting lobby</div>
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
        {/* Navbar Live Search Form + Mobile Search Toggle */}
        <div ref={searchWrapRef} className={`nav-search-outer ${mobileSearchOpen ? 'mobile-open' : ''}`}>
          <button
            type="button"
            className="nav-mobile-search-btn"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            aria-label="Toggle movie search"
            title="Search movies"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </button>

          <form onSubmit={handleSearchSubmit} className={`nav-search-wrap ${mobileSearchOpen ? 'mobile-expanded' : ''}`}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="nav-search-icon">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder="Search movies, actors, genres..."
              value={navSearch}
              onFocus={() => setSearchDropdownOpen(true)}
              onChange={(e) => {
                setNavSearch(e.target.value);
                setSearchDropdownOpen(true);
              }}
              className="nav-search-input"
              aria-label="Search movies"
            />
          </form>

          {searchDropdownOpen && navSearch.trim().length >= 2 && (
            <div className="nav-search-dropdown" role="listbox">
              {isSearching ? (
                <div className="nav-search-dropdown-state">Searching movies...</div>
              ) : searchResults.length === 0 ? (
                <div className="nav-search-dropdown-state">No movies found for "{navSearch.trim()}"</div>
              ) : (
                <>
                  {searchResults.map((m) => {
                    const unreleased = isMovieUnreleased(m.release_date, m.title);
                    const thumbUrl = m.poster_path ? `${TMDB_THUMB_BASE}${m.poster_path}` : '/placeholder-poster.png';
                    const yearText = m.release_date ? m.release_date.split('-')[0] : 'TBD';
                    return (
                      <button
                        key={m.id}
                        type="button"
                        className="nav-search-suggestion"
                        onMouseEnter={() => {
                          preloadRoute(`/movies/${m.id}`);
                          API.prefetch(`/movies/${m.id}`);
                        }}
                        onClick={() => handleSelectSuggestion(m.id)}
                      >
                        <img
                          src={thumbUrl}
                          alt={m.title}
                          className="nav-search-suggestion-thumb"
                          onError={(e) => {
                            e.target.src = '/placeholder-poster.png';
                          }}
                        />
                        <div className="nav-search-suggestion-info">
                          <div className="nav-search-suggestion-title">{m.title}</div>
                          <div className="nav-search-suggestion-meta">
                            <span>{unreleased ? `Premieres ${formatToDDMMYYYY(m.release_date, m.title)}` : yearText}</span>
                            {!unreleased && m.vote_average > 0 && (
                              <span className="nav-search-suggestion-rating" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                </svg>
                                <span>{Number(m.vote_average).toFixed(1)}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="nav-search-view-all"
                    onClick={handleSearchSubmit}
                  >
                    See all results for "{navSearch.trim()}" &rarr;
                  </button>
                </>
              )}
            </div>
          )}
        </div>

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
                      <div className="nav-user-popover-name">{user?.name || 'Account'}</div>
                      {user?.email && <div className="nav-user-popover-email">{user.email}</div>}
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
