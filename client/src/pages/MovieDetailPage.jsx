import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';
import ReminderModal from '../components/ReminderModal';
import TrailerModal from '../components/TrailerModal';
import CinePathWatchGuide from '../components/CinePathWatchGuide';
import StreamingAvailabilityMatrix from '../components/StreamingAvailabilityMatrix';
import MovieCard from '../components/MovieCard';
import CinemaTicketModal from '../components/CinemaTicketModal';
import Toast from '../components/Toast';
import { isMovieUnreleased, formatToDDMMYYYY } from '../utils/releaseDateUtils';

const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';
const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w500';
const TMDB_LOGO_BASE = 'https://image.tmdb.org/t/p/w500';

const MovieDetailPage = () => {
  const { id } = useParams();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isReminderOpen, setIsReminderOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [isInWatchlist, setIsInWatchlist] = useState(false);
  const [watchlistItem, setWatchlistItem] = useState(null);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);

  // Trailer modal state
  const [trailerKey, setTrailerKey] = useState(null);
  const [isTrailerOpen, setIsTrailerOpen] = useState(false);

  // Watch Providers states
  const [watchProviders, setWatchProviders] = useState({});
  const [selectedCountry, setSelectedCountry] = useState('IN');
  const [providersLoading, setProvidersLoading] = useState(true);

  // Cast & Director states
  const [credits, setCredits] = useState({ cast: [], directors: [], director: null });
  // Recommended movies states
  const [recommendations, setRecommendations] = useState([]);
  const [watchlistIds, setWatchlistIds] = useState(new Set());

  // CinePath state loaded concurrently
  const [cinepathData, setCinepathData] = useState(null);
  const [cinepathLoading, setCinepathLoading] = useState(true);

  // Scroll to top whenever movie ID changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [id]);

  // Helper: Format release date strictly to DD/MM/YYYY
  const formatToDDMMYYYY = (dateStr) => {
    if (!dateStr) return 'N/A';
    const clean = dateStr.split('T')[0];
    const parts = clean.split('-');
    if (parts.length === 3) {
      const [year, month, day] = parts;
      return `${day}/${month}/${year}`;
    }
    return dateStr;
  };

  useEffect(() => {
    let isCancelled = false;

    const fetchDetailsAndExtras = async () => {
      setLoading(true);
      setProvidersLoading(true);
      setCinepathLoading(true);

      // Fire movie details and CinePath in parallel, rendering movie details immediately on arrival
      const detailsPromise = API.get(`/movies/${id}`)
        .then((res) => {
          if (isCancelled) return;
          if (res?.data?.success) {
            const movieData = res.data.data;
            setMovie(movieData);

            if (movieData.creditsData) {
              setCredits(movieData.creditsData);
            }
            if (movieData.videosData && movieData.videosData.length > 0) {
              setTrailerKey(movieData.videosData[0].key);
            } else {
              setTrailerKey(null);
            }
            if (movieData.recommendationsData) {
              setRecommendations(movieData.recommendationsData);
            }
            if (movieData.watchProvidersData) {
              const allResults = movieData.watchProvidersData.results || {};
              setWatchProviders(allResults);
              if (!allResults.IN && allResults.US) {
                setSelectedCountry('US');
              }
              setProvidersLoading(false);
            }

            if (!movieData.creditsData || !movieData.watchProvidersData) {
              Promise.allSettled([
                API.get(`/movies/${id}/videos`),
                API.get(`/movies/${id}/watch-providers`),
                API.get(`/movies/${id}/credits`),
                API.get(`/movies/${id}/recommendations`),
              ]).then(([videosRes, providersRes, creditsRes, recsRes]) => {
                if (isCancelled) return;
                if (videosRes.status === 'fulfilled' && videosRes.value.data.success) {
                  const videos = videosRes.value.data.data || [];
                  setTrailerKey(videos.length > 0 ? videos[0].key : null);
                }
                if (providersRes.status === 'fulfilled' && providersRes.value.data.success) {
                  const allResults = providersRes.value.data.data?.results || {};
                  setWatchProviders(allResults);
                  if (!allResults.IN && allResults.US) {
                    setSelectedCountry('US');
                  }
                }
                if (creditsRes.status === 'fulfilled' && creditsRes.value.data.success) {
                  setCredits(creditsRes.value.data.data);
                }
                if (recsRes.status === 'fulfilled' && recsRes.value.data.success) {
                  setRecommendations(recsRes.value.data.data || []);
                }
                setProvidersLoading(false);
              });
            }
          }
        })
        .catch((err) => {
          console.error('Error fetching movie data', err);
        })
        .finally(() => {
          if (!isCancelled) {
            setLoading(false);
            setProvidersLoading(false);
          }
        });

      const cinepathPromise = API.get(`/cinepath/${id}`)
        .then((res) => {
          if (isCancelled) return;
          if (res?.data?.success) {
            setCinepathData(res.data.data);
          } else {
            setCinepathData(null);
          }
        })
        .catch(() => {
          if (!isCancelled) setCinepathData(null);
        })
        .finally(() => {
          if (!isCancelled) setCinepathLoading(false);
        });

      await Promise.allSettled([detailsPromise, cinepathPromise]);
    };

    fetchDetailsAndExtras();

    return () => {
      isCancelled = true;
    };
  }, [id]);

  // Check if current movie is already in user's watchlist
  useEffect(() => {
    const checkWatchlistStatus = async () => {
      if (!isAuthenticated) {
        setWatchlistIds(new Set());
        setIsInWatchlist(false);
        setWatchlistItem(null);
        return;
      }
      try {
        const { data } = await API.get('/watchlist');
        if (data.success && Array.isArray(data.data)) {
          const idSet = new Set(data.data.map((item) => item.tmdbId));
          setWatchlistIds(idSet);
          const currentTmdbId = Number(id);
          setIsInWatchlist(idSet.has(currentTmdbId));
          const match = data.data.find((item) => item.tmdbId === currentTmdbId);
          setWatchlistItem(match || null);
        }
      } catch (err) {
        console.error('Failed to check watchlist status', err);
      }
    };

    checkWatchlistStatus();
  }, [isAuthenticated, id]);

  // Add Recommended Movie to Watchlist
  const handleRecAddToWatchlist = async (recMovie) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    try {
      const payload = {
        tmdbId: recMovie.id,
        title: recMovie.title,
        posterPath: recMovie.poster_path,
        backdropPath: recMovie.backdrop_path,
        overview: recMovie.overview,
        releaseDate: recMovie.release_date,
        voteAverage: recMovie.vote_average,
        genres: recMovie.genre_ids ? recMovie.genre_ids.map(String) : [],
        status: 'Planned to Watch',
        adult: recMovie.adult === true,
      };

      await API.post('/watchlist', payload);
      setWatchlistIds((prev) => new Set(prev).add(recMovie.id));
      setToast({
        message: `Added "${recMovie.title}" to your watchlist!`,
        type: 'success',
      });
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Could not add to watchlist',
        type: 'error',
      });
    }
  };

  // Remove Recommended Movie from Watchlist
  const handleRecRemoveFromWatchlist = async (recMovie) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    try {
      await API.delete(`/watchlist/movie/${recMovie.id}`);
      setWatchlistIds((prev) => {
        const next = new Set(prev);
        next.delete(recMovie.id);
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

  const handleAddWatchlist = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (isUnreleased) {
      setToast({
        message: `"${movie.title}" has not been released yet (Release date: ${formatToDDMMYYYY(movie.release_date)}). Movies can only be added to your watchlist on or after their official release date. You can set a premiere reminder instead!`,
        type: 'info',
      });
      setIsReminderOpen(true);
      return;
    }

    try {
      const payload = {
        tmdbId: movie.id,
        title: movie.title,
        posterPath: movie.poster_path,
        backdropPath: movie.backdrop_path,
        overview: movie.overview,
        releaseDate: movie.release_date,
        voteAverage: movie.vote_average,
        genres: movie.genres ? movie.genres.map((g) => g.name) : [],
        status: 'Planned to Watch',
        certification: movie.certification || '',
        adult: movie.adult === true,
      };

      await API.post('/watchlist', payload);
      setIsInWatchlist(true);
      setToast({ message: `Added "${movie.title}" to your watchlist!`, type: 'success' });
    } catch (err) {
      setToast({ message: err.response?.data?.message || 'Could not add to watchlist', type: 'error' });
    }
  };

  const handleRemoveWatchlist = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    try {
      await API.delete(`/watchlist/movie/${movie.id}`);
      setIsInWatchlist(false);
      setToast({ message: 'The Movie has been removed from watchlist', type: 'error' });
    } catch (err) {
      setToast({ message: err.response?.data?.message || 'Could not remove from watchlist', type: 'error' });
    }
  };

  const handleSaveReminder = async (reminderData) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    try {
      const payload = {
        tmdbId: movie.id,
        title: movie.title,
        posterPath: movie.poster_path,
        backdropPath: movie.backdrop_path,
        overview: movie.overview,
        releaseDate: movie.release_date,
        voteAverage: movie.vote_average,
        genres: movie.genres ? movie.genres.map((g) => g.name) : [],
        status: 'Planned to Watch',
        certification: movie.certification || '',
        adult: movie.adult === true,
        ...reminderData,
      };

      await API.post('/watchlist', payload);
      setIsInWatchlist(true);
      setIsReminderOpen(false);
      window.dispatchEvent(new CustomEvent('cineverse_reminder_updated'));
      setToast({ message: `Reminder set for ${formatToDDMMYYYY(reminderData.reminderDate)}!`, type: 'success' });
    } catch (err) {
      setIsReminderOpen(false);
      setToast({ message: err.response?.data?.message || 'Failed to save reminder', type: 'error' });
    }
  };

  if (loading) {
    return (
      <div className="movie-detail-skeleton" aria-label="Loading movie details">
        <div className="movie-detail-skeleton-hero">
          <div className="movie-detail-skeleton-poster" />
          <div className="movie-detail-skeleton-info">
            <div className="movie-detail-skeleton-bar lg" />
            <div className="movie-detail-skeleton-bar md" />
            <div className="movie-detail-skeleton-bar sm" />
            <div className="movie-detail-skeleton-bar text" />
            <div className="movie-detail-skeleton-bar text short" />
          </div>
        </div>
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="empty-state">
        <h3>Movie not found</h3>
        <Link to="/discover" className="btn btn-primary" style={{ marginTop: '16px' }}>
          Back to Discovery
        </Link>
      </div>
    );
  }

  const backdropUrl = movie.backdrop_path ? `${TMDB_BACKDROP_BASE}${movie.backdrop_path}` : null;
  const posterUrl = movie.poster_path ? `${TMDB_POSTER_BASE}${movie.poster_path}` : null;
  const isUnreleased = movie ? isMovieUnreleased(movie.release_date, movie.title) : false;

  return (
    <div>
      {/* Back Button */}
      <Link to="/discover" className="btn btn-outline btn-sm" style={{ marginBottom: '20px' }}>
        &larr; Back to Movies
      </Link>

      {/* Main Details Hero Container */}
      <div
        style={{
          position: 'relative',
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
        }}
      >
        {/* Backdrop Banner Background */}
        {backdropUrl && (
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: '350px',
              backgroundImage: `linear-gradient(to bottom, rgba(10, 13, 20, 0.4), var(--bg-card)), url(${backdropUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center top',
              opacity: 0.7,
            }}
          />
        )}

        <div
          className="movie-detail-hero-inner"
          style={{
            position: 'relative',
            zIndex: 1,
            padding: '36px',
            display: 'flex',
            gap: '36px',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            marginTop: backdropUrl ? '140px' : '0',
          }}
        >
          {/* Movie Poster */}
          <div
            className="movie-detail-poster-box"
            style={{
              width: '260px',
              borderRadius: 'var(--radius-md)',
              overflow: 'hidden',
              boxShadow: 'var(--shadow-card)',
              border: '2px solid rgba(255, 255, 255, 0.1)',
              background: '#111622',
            }}
          >
            {posterUrl ? (
              <img
                src={posterUrl}
                alt={movie.title}
                decoding="async"
                style={{ width: '100%', display: 'block' }}
              />
            ) : (
              <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-dim)' }}>
                No Poster
              </div>
            )}
          </div>

          {/* Movie Info Details */}
          <div className="movie-detail-info-col" style={{ flex: '1 1 280px', minWidth: 0 }}>
            <h1 className="movie-detail-title" style={{ fontSize: '2.4rem', fontWeight: 800, lineHeight: 1.2, marginBottom: '8px' }}>
              {movie.title}
            </h1>

            {movie.tagline && (
              <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', marginBottom: '16px' }}>
                "{movie.tagline}"
              </p>
            )}

            {/* Meta Row: Rating, Year, Runtime, Age Rating */}
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap' }}>
              {isMovieUnreleased(movie.release_date, movie.title) ? (
                <span
                  className="movie-rating-badge"
                  style={{
                    position: 'static',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    background: 'rgba(var(--accent-rgb), 0.16)',
                    borderColor: 'rgba(var(--accent-rgb), 0.45)',
                    color: 'var(--accent-primary)',
                    fontWeight: 700,
                  }}
                  title={`Movie has not premiered yet. Official Release: ${formatToDDMMYYYY(movie.release_date, movie.title)}`}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  <span>Premieres {formatToDDMMYYYY(movie.release_date, movie.title)}</span>
                </span>
              ) : movie.vote_average > 0 ? (
                <span className="movie-rating-badge" style={{ position: 'static', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                  <span>{Number(movie.vote_average || 0).toFixed(1)} / 10</span>
                </span>
              ) : null}

              {movie.certification && (
                <span
                  style={{
                    background: 'rgba(var(--accent-rgb), 0.18)',
                    color: 'var(--accent-primary)',
                    border: '1px solid rgba(var(--accent-rgb), 0.45)',
                    padding: '3px 9px',
                    borderRadius: '6px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    letterSpacing: '0.5px',
                  }}
                  title={`Age Rating: ${movie.certification}`}
                >
                  {movie.certification}
                </span>
              )}

              <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                Release Date: {formatToDDMMYYYY(movie.release_date)}
              </span>

              {movie.runtime > 0 && (
                <span style={{ color: 'var(--text-muted)' }}>
                  {movie.runtime} min
                </span>
              )}
            </div>

            {/* Genres */}
            {movie.genres && movie.genres.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px' }}>
                {movie.genres.map((g) => (
                  <span
                    key={g.id || g.name}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      padding: '4px 12px',
                      borderRadius: 'var(--radius-full)',
                      fontSize: '0.85rem',
                      color: 'var(--text-muted)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    {g.name}
                  </span>
                ))}
              </div>
            )}

            {/* Plot Overview */}
            <h3 style={{ fontSize: '1.1rem', marginBottom: '8px', color: 'var(--text-main)' }}>Overview</h3>
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.7, marginBottom: '28px' }}>
              {movie.overview || 'No overview description available for this movie.'}
            </p>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
              {trailerKey ? (
                <button
                  type="button"
                  onClick={() => setIsTrailerOpen(true)}
                  className="btn"
                  style={{
                    padding: '10px 22px',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    background: 'linear-gradient(135deg, rgba(var(--accent-rgb), 0.25), rgba(var(--accent-rgb), 0.08))',
                    color: '#ffffff',
                    border: '1px solid rgba(var(--accent-rgb), 0.6)',
                    boxShadow: '0 0 16px rgba(var(--accent-rgb), 0.25)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    cursor: 'pointer',
                  }}
                  title="Watch official movie trailer preview"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                  Watch Trailer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsTrailerOpen(true)}
                  className="btn btn-secondary"
                  style={{
                    padding: '10px 22px',
                    fontSize: '0.95rem',
                    fontWeight: 500,
                    opacity: 0.7,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                  title="Check trailer preview"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                  Watch Trailer
                </button>
              )}

              {isInWatchlist ? (
                <button
                  type="button"
                  onClick={handleRemoveWatchlist}
                  className="btn btn-sm"
                  style={{
                    background: '#dc2626',
                    borderColor: '#b91c1c',
                    color: '#ffffff',
                    fontWeight: 600,
                    padding: '10px 22px',
                    fontSize: '0.95rem',
                  }}
                  title="Remove this movie from your watchlist"
                >
                  Remove from Watchlist
                </button>
              ) : isUnreleased ? (
                <button
                  type="button"
                  onClick={() => {
                    setToast({
                      message: `"${movie.title}" releases on ${formatToDDMMYYYY(movie.release_date)}. You can add it to your watchlist once released, or schedule a premiere reminder now!`,
                      type: 'info',
                    });
                    setIsReminderOpen(true);
                  }}
                  className="btn btn-secondary"
                  style={{
                    padding: '10px 20px',
                    fontSize: '0.95rem',
                    background: 'rgba(255, 255, 255, 0.05)',
                    borderColor: 'rgba(255, 255, 255, 0.16)',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                  title={`Releases on ${formatToDDMMYYYY(movie.release_date)}. Movies can only be added to your watchlist on or after release date. Click to schedule a reminder.`}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <span>Available {formatToDDMMYYYY(movie.release_date)}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleAddWatchlist}
                  className="btn btn-primary"
                  style={{ padding: '10px 22px', fontSize: '0.95rem' }}
                >
                  Add to Watchlist
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsReminderOpen(true)}
                className={isUnreleased && !isInWatchlist ? 'btn btn-primary' : 'btn btn-secondary'}
                style={{
                  padding: '10px 22px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span>{isUnreleased ? 'Set Premiere Reminder' : 'Schedule Reminder'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const elem = document.getElementById('where-to-watch-section');
                  if (elem) elem.scrollIntoView({ behavior: 'smooth' });
                }}
                className="btn btn-secondary"
                style={{
                  padding: '10px 20px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
                title="Scroll to Where to Watch Streaming Matrix"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="7" width="20" height="15" rx="2" ry="2" />
                  <polyline points="17 2 12 7 7 2" />
                </svg>
                <span>Where to Watch</span>
              </button>

              {watchlistItem?.status === 'Watched' && (
                <button
                  type="button"
                  onClick={() => setIsTicketModalOpen(true)}
                  className="btn"
                  style={{
                    padding: '10px 20px',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    background: 'linear-gradient(135deg, rgba(212, 175, 55, 0.22), rgba(212, 175, 55, 0.06))',
                    color: '#f3e5ab',
                    border: '1px solid rgba(212, 175, 55, 0.5)',
                    boxShadow: '0 0 16px rgba(212, 175, 55, 0.2)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    cursor: 'pointer',
                  }}
                  title="View Collectible Cinema Ticket Stub"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect x="2" y="2" width="20" height="20" rx="2" />
                    <line x1="7" y1="2" x2="7" y2="22" />
                    <line x1="17" y1="2" x2="17" y2="22" />
                    <line x1="2" y1="12" x2="22" y2="12" />
                  </svg>
                  <span>Admit One Pass</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* CinePath: Intelligent Story Prerequisite Watch Guide */}
      <CinePathWatchGuide
        movieId={movie.id}
        movieTitle={movie.title}
        moviePoster={movie.poster_path}
        movieYear={movie.release_date ? movie.release_date.split('-')[0] : ''}
        initialData={cinepathData}
        isInitialLoading={cinepathLoading}
        onNotification={(message, type) => setToast({ message, type })}
      />

      {/* "Where to Watch" Real-Time Streaming Availability Matrix */}
      <StreamingAvailabilityMatrix
        watchProviders={watchProviders}
        movieTitle={movie.title}
        releaseDate={movie.release_date}
        isLoading={providersLoading}
        defaultCountry={selectedCountry}
        onSetReminder={() => setIsReminderOpen(true)}
      />

      {/* Cast & Director Showcase Section */}
      {((credits.cast && credits.cast.length > 0) || credits.director) && (
        <div
          style={{
            marginTop: '32px',
            background: 'var(--bg-card)',
            borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--border-color)',
            padding: '28px 32px',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '16px',
              marginBottom: '20px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              paddingBottom: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '8px',
                  background: 'rgba(var(--accent-rgb), 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--accent-primary)',
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Cast & Director
                </h2>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Top billing cast members and directing crew
                </span>
              </div>
            </div>

            {/* Director Badge */}
            {credits.director && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '6px 14px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  borderRadius: '10px',
                  border: '1px solid rgba(var(--accent-rgb), 0.35)',
                }}
              >
                {credits.director.profile_path ? (
                  <img
                    src={`https://image.tmdb.org/t/p/w185${credits.director.profile_path}`}
                    alt={credits.director.name}
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '1px solid rgba(var(--accent-rgb), 0.5)',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      background: '#1e293b',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      color: '#ffffff',
                    }}
                  >
                    DIR
                  </div>
                )}
                <div>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.6px',
                      color: 'var(--accent-primary)',
                      display: 'block',
                    }}
                  >
                    Director
                  </span>
                  <span style={{ fontSize: '0.92rem', fontWeight: 700, color: '#ffffff' }}>
                    {credits.director.name}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Cast Horizontal Scroll Strip */}
          {credits.cast && credits.cast.length > 0 && (
            <div
              className="cinema-horizontal-scroll"
              style={{
                display: 'flex',
                gap: '16px',
                paddingBottom: '14px',
              }}
            >
              {credits.cast.map((actor) => (
                <div
                  key={actor.id}
                  style={{
                    flex: '0 0 135px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    borderRadius: '12px',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    transition: 'transform 0.2s ease, border-color 0.2s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-4px)';
                    e.currentTarget.style.borderColor = 'rgba(var(--accent-rgb), 0.5)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
                  }}
                >
                  <div style={{ width: '100%', height: '165px', background: '#111827', position: 'relative' }}>
                    {actor.profile_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w185${actor.profile_path}`}
                        alt={actor.name}
                        loading="lazy"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexDirection: 'column',
                          color: 'var(--text-dim)',
                          gap: '6px',
                          fontSize: '0.75rem',
                        }}
                      >
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                        <span>No Photo</span>
                      </div>
                    )}
                  </div>
                  <div style={{ padding: '10px 10px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <span
                      style={{
                        fontSize: '0.86rem',
                        fontWeight: 700,
                        color: '#f1f5f9',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={actor.name}
                    >
                      {actor.name}
                    </span>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={actor.character}
                    >
                      {actor.character || 'Cast'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* More Like This (Recommended Movies) Section */}
      {recommendations && recommendations.length > 0 && (
        <div style={{ marginTop: '36px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'rgba(var(--accent-rgb), 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-primary)',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18" />
                <line x1="7" y1="2" x2="7" y2="22" />
                <line x1="17" y1="2" x2="17" y2="22" />
                <line x1="2" y1="12" x2="22" y2="12" />
                <line x1="2" y1="7" x2="7" y2="7" />
                <line x1="2" y1="17" x2="7" y2="17" />
                <line x1="17" y1="17" x2="22" y2="17" />
                <line x1="17" y1="7" x2="22" y2="7" />
              </svg>
            </div>
            <div>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                More Like This
              </h2>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Handpicked titles with similar tone, themes, and genre
              </span>
            </div>
          </div>

          <div
            className="movie-detail-recs-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
              gap: '14px',
            }}
          >
            {recommendations.slice(0, 12).map((recMovie) => (
              <MovieCard
                key={recMovie.id}
                movie={recMovie}
                isInWatchlist={watchlistIds.has(recMovie.id)}
                onAddToWatchlist={() => handleRecAddToWatchlist(recMovie)}
                onRemoveFromWatchlist={() => handleRecRemoveFromWatchlist(recMovie)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Trailer In-App Player Modal with Integrated Ambient Theater Ambilight */}
      <TrailerModal
        isOpen={isTrailerOpen}
        onClose={() => setIsTrailerOpen(false)}
        videoKey={trailerKey}
        movie={movie}
        movieTitle={movie.title}
      />

      {/* Reminder Modal */}
      <ReminderModal
        isOpen={isReminderOpen}
        onClose={() => setIsReminderOpen(false)}
        movie={movie}
        onSave={handleSaveReminder}
      />

      {/* Collectible Cinema Ticket Stub Modal */}
      <CinemaTicketModal
        isOpen={isTicketModalOpen}
        onClose={() => setIsTicketModalOpen(false)}
        movie={movie}
        watchDate={watchlistItem?.watchedAt || watchlistItem?.updatedAt}
        userRating={movie.vote_average}
      />

      {/* Center-Bottom Floating Toast Notification */}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};

export default MovieDetailPage;
