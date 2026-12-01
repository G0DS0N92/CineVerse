import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import API from '../services/api';
import MovieCard from '../components/MovieCard';
import Toast from '../components/Toast';
import ReminderModal from '../components/ReminderModal';
import { useAuth } from '../context/AuthContext';
import { resolveMovieGenres } from '../utils/genreMap';
import { isMovieUnreleased, formatToDDMMYYYY } from '../utils/releaseDateUtils';

const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';

// Curated high-res upcoming movies starting with Avengers: Doomsday as Slide #1
const DEFAULT_UPCOMING_SLIDES = [
  {
    id: 1003596,
    title: 'Avengers: Doomsday',
    backdrop_path: '/rObL4of4eFA8yWaN9pRFo9aOVNi.jpg',
    poster_path: '/rObL4of4eFA8yWaN9pRFo9aOVNi.jpg',
    release_date: '17/12/2026',
    tagline: 'A Multiverse on a collision course.',
    overview:
      "Beloved heroes from three distinct universes are set on a deadly collision course against Doctor Doom and face an existential threat unlike anything they've ever encountered.",
    vote_average: 0,
    genres: ['Action', 'Adventure', 'Sci-Fi'],
  },
  {
    id: 1170608,
    title: 'Dune: Part Three',
    backdrop_path: '/i5E9H7Ik0u61ylDDTbmUpTL3Yw.jpg',
    poster_path: '/i5E9H7Ik0u61ylDDTbmUpTL3Yw.jpg',
    release_date: '15/12/2026',
    tagline: 'The Holy War unfolds across the stars.',
    overview:
      'Paul Atreides faces the galactic fallout of the Holy War as he grapples with the terrifying destiny of his prescience and the fate of the known universe.',
    vote_average: 0,
    genres: ['Sci-Fi', 'Adventure', 'Drama'],
  },
  {
    id: 1003598,
    title: 'Avengers: Secret Wars',
    backdrop_path: '/rytc6Lf4447C0CDncwFa4gxe0vY.jpg',
    poster_path: '/rytc6Lf4447C0CDncwFa4gxe0vY.jpg',
    release_date: '17/12/2027',
    tagline: 'The collapse of reality.',
    overview:
      'The ultimate culmination of the Multiverse Saga where realities clash and heroes from across all time fight for the survival of the cosmos.',
    vote_average: 0,
    genres: ['Action', 'Sci-Fi'],
  },
  {
    id: 1260649,
    title: 'Jumanji: Open World',
    backdrop_path: '/vaYfhMuwFwsMqyMnu9amtS9hUHE.jpg',
    poster_path: '/vaYfhMuwFwsMqyMnu9amtS9hUHE.jpg',
    release_date: '23/12/2026',
    tagline: 'The game enters reality.',
    overview:
      "The perils of Jumanji escape the jungle into the modern world, forcing unexpected heroes to team up and survive the game's deadliest levels.",
    vote_average: 0,
    genres: ['Adventure', 'Comedy', 'Fantasy'],
  },
];

const HomePage = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [trendingMovies, setTrendingMovies] = useState([]);
  const [upcomingSlides, setUpcomingSlides] = useState(DEFAULT_UPCOMING_SLIDES);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [watchlistIds, setWatchlistIds] = useState(new Set());
  const [selectedMovieForReminder, setSelectedMovieForReminder] = useState(null);
  const [vaultVisible, setVaultVisible] = useState(false);
  const vaultSectionRef = useRef(null);
  const heroTouchStartXRef = useRef(null);

  // Trigger staggered entrance reveal when Signature Cinema Experience scrolls into view
  useEffect(() => {
    const el = vaultSectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVaultVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVaultVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Helper: Stylize movie titles with highlighted subtitles
  const renderMovieTitle = (title) => {
    if (!title) return 'Featured Movie';
    if (title.includes(':')) {
      const [main, ...sub] = title.split(':');
      return (
        <>
          {main}: <span className="hero-title-highlight">{sub.join(':').trim()}</span>
        </>
      );
    }
    return title;
  };

  // Fetch Trending and Live Upcoming Movies in parallel
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [trendRes, upRes] = await Promise.allSettled([
          API.get('/movies/trending'),
          API.get('/movies/upcoming'),
        ]);

        if (trendRes.status === 'fulfilled' && trendRes.value.data.success) {
          setTrendingMovies(trendRes.value.data.data.slice(0, 6)); // Top 6 trending
        }

        // Silently warm Discover categories once Home renders
        API.prefetch('/movies/now-playing?page=1');
        API.prefetch('/movies/top-rated?page=1');

        if (upRes.status === 'fulfilled' && upRes.value.data.success && Array.isArray(upRes.value.data.data)) {
          const upList = upRes.value.data.data;
          // Filter to high-popularity blockbuster upcoming titles with backdrops
          const premierUpcoming = upList.filter(
            (m) => m.backdrop_path && (m.popularity >= 25 || m.vote_count > 0)
          );

          // Find Doomsday or keep curated Doomsday as #1
          const doomsday =
            premierUpcoming.find((m) => m.id === 1003596 || m.title.includes('Doomsday')) ||
            DEFAULT_UPCOMING_SLIDES[0];

          // Filter out doomsday from the others, prefer genuinely unreleased movies, and take top 3
          const candidateOthers = premierUpcoming.filter(
            (m) => m.id !== doomsday.id && m.id !== 1003596
          );
          const strictlyUnreleasedOthers = candidateOthers.filter((m) =>
            isMovieUnreleased(m.release_date, m.title)
          );
          const others = (strictlyUnreleasedOthers.length >= 2 ? strictlyUnreleasedOthers : candidateOthers)
            .slice(0, 3)
            .map((m) => ({
              ...m,
              release_date: formatToDDMMYYYY(m.release_date),
            }));

          const combined = [
            {
              ...DEFAULT_UPCOMING_SLIDES[0],
              ...doomsday,
              backdrop_path: DEFAULT_UPCOMING_SLIDES[0].backdrop_path,
              release_date: doomsday.release_date
                ? formatToDDMMYYYY(doomsday.release_date)
                : '17/12/2026',
            },
            ...others,
          ];

          if (combined.length >= 2) {
            setUpcomingSlides(combined);
          }
        }
      } catch (err) {
        console.error('Failed to load homepage movies', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Fetch user watchlist IDs for live toggle states (+ Watchlist vs Remove)
  useEffect(() => {
    const fetchUserWatchlist = async () => {
      if (!isAuthenticated) {
        setWatchlistIds(new Set());
        return;
      }
      try {
        const { data } = await API.get('/watchlist');
        if (data.success && Array.isArray(data.data)) {
          setWatchlistIds(new Set(data.data.map((item) => item.tmdbId)));
        }
      } catch (err) {
        console.error('Failed to load user watchlist status', err);
      }
    };

    fetchUserWatchlist();
  }, [isAuthenticated]);

  const handlePrevSlide = () => {
    setCurrentSlide((prev) => (prev === 0 ? upcomingSlides.length - 1 : prev - 1));
  };

  const handleNextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % upcomingSlides.length);
  };

  const handleHeroTouchStart = (e) => {
    heroTouchStartXRef.current = e.touches?.[0]?.clientX ?? null;
    setIsPaused(true);
  };

  const handleHeroTouchEnd = (e) => {
    const startX = heroTouchStartXRef.current;
    const endX = e.changedTouches?.[0]?.clientX ?? null;
    heroTouchStartXRef.current = null;
    setIsPaused(false);
    if (startX === null || endX === null) return;
    const delta = endX - startX;
    if (Math.abs(delta) > 45) {
      if (delta < 0) handleNextSlide();
      else handlePrevSlide();
    }
  };

  // Add Movie to Watchlist
  const handleAddToWatchlist = async (movie) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (isMovieUnreleased(movie.release_date, movie.title)) {
      setToast({
        message: `"${movie.title}" has not been released yet (Release date: ${formatToDDMMYYYY(movie.release_date, movie.title)}). Movies can only be added to your watchlist on or after their official release date. You can schedule a premiere reminder instead!`,
        type: 'info',
      });
      setSelectedMovieForReminder(movie);
      return;
    }

    try {
      const payload = {
        tmdbId: movie.id,
        title: movie.title,
        posterPath: movie.poster_path || movie.backdrop_path || '',
        backdropPath: movie.backdrop_path || '',
        overview: movie.overview || '',
        releaseDate: movie.release_date || '',
        voteAverage: movie.vote_average || 0,
        genres: resolveMovieGenres(movie),
        status: 'Planned to Watch',
        adult: movie.adult === true,
      };

      await API.post('/watchlist', payload);
      setWatchlistIds((prev) => new Set(prev).add(movie.id));
      setToast({
        message: `Added "${movie.title}" to your watchlist!`,
        type: 'success',
      });
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Could not add to watchlist',
        type: 'error',
      });
    }
  };

  // Remove Movie from Watchlist
  const handleRemoveFromWatchlist = async (movie) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    try {
      await API.delete(`/watchlist/movie/${movie.id}`);
      setWatchlistIds((prev) => {
        const next = new Set(prev);
        next.delete(movie.id);
        return next;
      });
      setToast({
        message: 'The Movie has been removed from watchlist',
        type: 'error',
      });
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Could not remove from watchlist',
        type: 'error',
      });
    }
  };

  // Open Reminder modal for movie
  const handleOpenReminder = (movie) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setSelectedMovieForReminder(movie);
  };

  // Save Reminder for movie
  const handleSaveReminder = async (reminderData) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    try {
      const payload = {
        tmdbId: selectedMovieForReminder.id,
        title: selectedMovieForReminder.title,
        posterPath:
          selectedMovieForReminder.poster_path || selectedMovieForReminder.backdrop_path || '',
        backdropPath: selectedMovieForReminder.backdrop_path || '',
        overview: selectedMovieForReminder.overview || '',
        releaseDate: selectedMovieForReminder.release_date || '',
        voteAverage: selectedMovieForReminder.vote_average || 0,
        genres: selectedMovieForReminder.genre_ids
          ? selectedMovieForReminder.genre_ids.map(String)
          : Array.isArray(selectedMovieForReminder.genres)
          ? selectedMovieForReminder.genres
          : [],
        status: 'Planned to Watch',
        ...reminderData,
      };

      await API.post('/watchlist', payload);
      setWatchlistIds((prev) => new Set(prev).add(selectedMovieForReminder.id));
      setSelectedMovieForReminder(null);
      window.dispatchEvent(new CustomEvent('cineverse_reminder_updated'));
      setToast({
        message: `Reminder scheduled for "${selectedMovieForReminder.title}"!`,
        type: 'success',
      });
    } catch (err) {
      setSelectedMovieForReminder(null);
      setToast({
        message: err.response?.data?.message || 'Failed to schedule reminder',
        type: 'error',
      });
    }
  };

  const activeSlide = upcomingSlides[currentSlide] || upcomingSlides[0];

  return (
    <div>
      {/* ========================================================
          HERO CAROUSEL SECTION (MATCHING CINEMATIC MOCKUP)
          ======================================================== */}
      <section
        className="hero-showcase-container"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={handleHeroTouchStart}
        onTouchEnd={handleHeroTouchEnd}
      >
        {/* Backdrop Artwork on the Right with Dark Fade */}
        <div className="hero-backdrop-wrap">
          <img
            key={activeSlide.id}
            src={`${TMDB_BACKDROP_BASE}${activeSlide.backdrop_path}`}
            alt={activeSlide.title}
            className="hero-backdrop-img"
            fetchPriority="high"
            decoding="async"
          />
          <div className="hero-backdrop-overlay" />
        </div>

        {/* Content on the Left (Directly Featuring the Active Movie) */}
        <div className="hero-content-left">
          {/* Movie Category & Premiere Badge */}
          <div className="hero-pill-badge">
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>
              {isMovieUnreleased(activeSlide.release_date, activeSlide.title)
                ? `Upcoming Premiere • ${formatToDDMMYYYY(activeSlide.release_date, activeSlide.title)}`
                : `In Theaters • ${formatToDDMMYYYY(activeSlide.release_date, activeSlide.title)}`}
            </span>
          </div>

          {/* Real Movie Title */}
          <h1 className="hero-main-title" title={activeSlide.title}>
            {renderMovieTitle(activeSlide.title)}
          </h1>

          {/* Movie Tagline / Meta Details */}
          <div className="hero-slide-preview-badge">
            {activeSlide.tagline ? (
              <span style={{ fontStyle: 'italic', color: '#e2e8f0' }}>"{activeSlide.tagline}"</span>
            ) : (
              <>
                <span>In Theaters:</span>
                <strong style={{ color: '#ffffff' }}>{formatToDDMMYYYY(activeSlide.release_date, activeSlide.title)}</strong>
                {!isMovieUnreleased(activeSlide.release_date, activeSlide.title) && activeSlide.vote_average > 0 ? (
                  <span style={{ color: 'var(--accent-gold)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                    <span>{Number(activeSlide.vote_average).toFixed(1)}</span>
                  </span>
                ) : (
                  <span
                    style={{
                      background: 'rgba(var(--accent-rgb), 0.2)',
                      color: 'var(--accent-primary)',
                      border: '1px solid rgba(var(--accent-rgb), 0.45)',
                      padding: '2px 8px',
                      borderRadius: '4px',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      letterSpacing: '0.5px',
                      marginLeft: '6px',
                    }}
                  >
                    Anticipated
                  </span>
                )}
              </>
            )}
          </div>

          {/* Real Movie Synopsis Description (TMDB / IMDB) */}
          <p className="hero-description" title={activeSlide.overview}>
            {activeSlide.overview || 'Synopsis coming soon for this upcoming cinematic release.'}
          </p>

          {/* Movie-Specific Action Options */}
          <div className="hero-actions-row">
            <Link to={`/movies/${activeSlide.id}`} className="hero-btn-primary">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <span>View Details</span>
            </Link>

            {watchlistIds.has(activeSlide.id) ? (
              <button
                type="button"
                className="hero-btn-secondary"
                style={{
                  background: '#dc2626',
                  borderColor: '#b91c1c',
                  color: '#ffffff',
                  fontWeight: 600,
                }}
                onClick={() => handleRemoveFromWatchlist(activeSlide)}
                title="Remove this movie from your watchlist"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
                <span>Remove</span>
              </button>
            ) : isMovieUnreleased(activeSlide.release_date, activeSlide.title) ? (
              <button
                type="button"
                className="hero-btn-secondary"
                onClick={() => {
                  setToast({
                    message: `"${activeSlide.title}" releases on ${formatToDDMMYYYY(activeSlide.release_date, activeSlide.title)}. Movies can only be added to your watchlist on or after release date.`,
                    type: 'info',
                  });
                  handleOpenReminder(activeSlide);
                }}
                title={`Releases on ${formatToDDMMYYYY(activeSlide.release_date, activeSlide.title)}. Cannot add to watchlist prior to release. Click to schedule reminder.`}
                style={{
                  opacity: 0.85,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>Releases {formatToDDMMYYYY(activeSlide.release_date, activeSlide.title)}</span>
              </button>
            ) : (
              <button
                type="button"
                className="hero-btn-secondary"
                onClick={() => handleAddToWatchlist(activeSlide)}
                title="Add this movie to your watchlist"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <span>Watchlist</span>
              </button>
            )}

            <button
              type="button"
              className={isMovieUnreleased(activeSlide.release_date, activeSlide.title) && !watchlistIds.has(activeSlide.id) ? 'hero-btn-primary' : 'hero-btn-secondary'}
              onClick={() => handleOpenReminder(activeSlide)}
              title="Set a watch reminder for this movie"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              <span>Remind Me</span>
            </button>
          </div>
        </div>

        {/* Carousel Navigation Arrows */}
        <button
          type="button"
          className="hero-nav-arrow left"
          onClick={handlePrevSlide}
          aria-label="Previous upcoming movie"
        >
          &#8249;
        </button>
        <button
          type="button"
          className="hero-nav-arrow right"
          onClick={handleNextSlide}
          aria-label="Next upcoming movie"
        >
          &#8250;
        </button>

        {/* Slide Indicator Dots with Animated Red Progress Fill in Active Pill */}
        <div className="hero-dots-row">
          {upcomingSlides.map((s, idx) => {
            const isActive = idx === currentSlide;
            return (
              <button
                key={s.id || idx}
                type="button"
                className={`hero-dot ${isActive ? 'active' : ''}`}
                onClick={() => setCurrentSlide(idx)}
                aria-label={`Jump to slide ${idx + 1}`}
              >
                {isActive && (
                  <span
                    key={`dot-fill-${currentSlide}`}
                    className={`hero-dot-fill ${isPaused ? 'paused' : ''}`}
                    onAnimationEnd={handleNextSlide}
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* ========================================================
          FIVE HORIZONTAL FEATURE TAGS (ALL IN ONE LINE)
          ======================================================== */}
      <section className="feature-cards-grid-modern">
        <Link to="/discover" className="feature-card-modern">
          <div className="feature-card-icon-box">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
          </div>
          <div className="feature-card-text">
            <h3>Discover Movies</h3>
          </div>
        </Link>

        <Link to="/watchlist" className="feature-card-modern">
          <div className="feature-card-icon-box">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <div className="feature-card-text">
            <h3>Curate Watchlists</h3>
          </div>
        </Link>

        <Link to="/lobby" className="feature-card-modern">
          <div className="feature-card-icon-box">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <div className="feature-card-text">
            <h3>Movie Night Lobby</h3>
          </div>
        </Link>

        <Link to="/reminders" className="feature-card-modern">
          <div className="feature-card-icon-box">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          </div>
          <div className="feature-card-text">
            <h3>Smart Reminders</h3>
          </div>
        </Link>

        <Link to="/dashboard" className="feature-card-modern">
          <div className="feature-card-icon-box">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
          </div>
          <div className="feature-card-text">
            <h3>Your Movie Stats</h3>
          </div>
        </Link>
      </section>

      {/* ========================================================
          TRENDING NOW SECTION (MATCHING REFERENCE MOCKUP)
          ======================================================== */}
      <section className="home-trending-section">
        <div className="section-header-modern">
          <div className="section-title-wrap">
            <div className="section-title-bar" />
            <div className="section-title-text">
              <h2>Trending Now</h2>
              <p>The most popular movies right now</p>
            </div>
          </div>

          <Link to="/discover" className="section-view-all-link">
            <span>View All</span>
            <span>&rarr;</span>
          </Link>
        </div>

        {loading ? (
          <div className="home-movies-grid">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="movie-card-skeleton">
                <div className="movie-card-skeleton-poster" />
                <div className="movie-card-skeleton-body">
                  <div className="movie-card-skeleton-line title" />
                  <div className="movie-card-skeleton-line sub" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="home-movies-grid">
            {trendingMovies.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                isInWatchlist={watchlistIds.has(movie.id)}
                onAddToWatchlist={handleAddToWatchlist}
                onRemoveFromWatchlist={handleRemoveFromWatchlist}
                onOpenReminder={handleOpenReminder}
              />
            ))}
          </div>
        )}
      </section>

      {/* ========================================================
          CINEMA VAULT SIGNATURE FEATURES SHOWCASE
          ======================================================== */}
      <section
        ref={vaultSectionRef}
        className={`home-vault-section ${vaultVisible ? 'vault-is-visible' : ''}`}
      >
        <div className="section-header-modern">
          <div className="section-title-wrap">
            <div className="section-title-bar" />
            <div className="section-title-text">
              <h2>Signature Cinema Experience</h2>
              <p>Cutting-edge tools crafted for true cinephiles</p>
            </div>
          </div>
        </div>

        <div className="vault-features-grid">
          <div className="vault-feature-card">
            <div className="vault-icon-badge glow-red">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="2" y="3" width="20" height="14" rx="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
            </div>
            <h3>Smart Ambilight Frame</h3>
            <p>Real-time edge color sampling casts dynamic ambient glow matching trailer previews on any screen.</p>
          </div>

          <div className="vault-feature-card">
            <div className="vault-icon-badge glow-gold">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="2" y="2" width="20" height="20" rx="2" />
                <line x1="7" y1="2" x2="7" y2="22" />
                <line x1="17" y1="2" x2="17" y2="22" />
                <line x1="2" y1="12" x2="22" y2="12" />
              </svg>
            </div>
            <h3>Collectible Ticket Passes</h3>
            <p>Perforated digital tickets for all watched films with seat assignments, gold seals, and 1-click PNG exports.</p>
          </div>

          <div className="vault-feature-card">
            <div className="vault-icon-badge glow-blue">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <h3>Movie Night Voting Lobby</h3>
            <p>Create real-time rooms with friends to nominate titles, vote simultaneously, and crown consensus winners.</p>
          </div>

          <div className="vault-feature-card">
            <div className="vault-icon-badge glow-green">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </div>
            <h3>Smart Premiere Reminders</h3>
            <p>Schedule alerts for theater premiers and streaming arrivals so you never miss what matters.</p>
          </div>
        </div>
      </section>

      {/* Reminder Schedule Modal for Hero & Trending Movies */}
      <ReminderModal
        isOpen={!!selectedMovieForReminder}
        onClose={() => setSelectedMovieForReminder(null)}
        movie={selectedMovieForReminder}
        onSave={handleSaveReminder}
      />

      {/* Center-Bottom Floating Toast Notification */}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};

export default HomePage;
