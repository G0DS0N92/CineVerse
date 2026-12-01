import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getCollectionById,
  updateCollection,
  deleteCollection,
  addMovieToCollection,
  removeMovieFromCollection,
  reorderMovies,
  updateMovieStatus,
} from '../services/collectionService';
import API from '../services/api';
import ConfirmModal from '../components/ConfirmModal';
import Toast from '../components/Toast';
import { isMovieUnreleased, formatToDDMMYYYY } from '../utils/releaseDateUtils';
import { resolveImageUrl } from '../components/CollectionCover';

const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w300';
const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';

const STATUS_OPTIONS = [
  { value: 'Planned to Watch', label: 'Unwatched', color: '#38bdf8' },
  { value: 'Currently Watching', label: 'Currently Watching', color: '#eab308' },
  { value: 'Watched', label: 'Watched', color: '#10b981' },
];

const CollectionDetailPage = () => {
  const { id } = useParams();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [collection, setCollection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Edit Collection state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editFormData, setEditFormData] = useState({
    title: '',
    description: '',
    coverImage: '',
    isPublic: true,
  });
  const [editCoverMode, setEditCoverMode] = useState('upload'); // 'upload' | 'url'
  const [editCoverPreview, setEditCoverPreview] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // Handle Cover File Selection in Edit Modal with canvas compression to keep DB lightweight
  const handleEditCoverFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setToast({ message: 'Please select a valid image file (PNG, JPG, WEBP).', type: 'error' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setToast({ message: 'Cover image size must be less than 5MB.', type: 'error' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxWidth = 640;
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.72);
        setEditFormData((prev) => ({ ...prev, coverImage: compressedBase64 }));
        setEditCoverPreview(compressedBase64);
      };
      img.src = uploadEvent.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Share state
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Delete Collection modal
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Add Movie search drawer state
  const [isAddMovieOpen, setIsAddMovieOpen] = useState(false);
  const [movieSearchQuery, setMovieSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [addingMovieId, setAddingMovieId] = useState(null);

  // Remove Movie modal
  const [movieToRemove, setMovieToRemove] = useState(null);

  // Drag-and-drop state
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [moviesList, setMoviesList] = useState([]);
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  const [openStatusDropdownId, setOpenStatusDropdownId] = useState(null);

  // Close status dropdown on outside click
  useEffect(() => {
    if (!openStatusDropdownId) return;
    const handleClickOutside = () => setOpenStatusDropdownId(null);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [openStatusDropdownId]);

  // Fetch collection
  const loadCollection = useCallback(async (showSkeleton = false) => {
    try {
      if (showSkeleton) setLoading(true);
      const res = await getCollectionById(id);
      if (res && res.success && res.data) {
        setCollection(res.data);
        setMoviesList(res.data.movies || []);
        setEditFormData({
          title: res.data.title || '',
          description: res.data.description || '',
          coverImage: res.data.coverImage || '',
          isPublic: res.data.isPublic !== false,
        });
        setEditCoverPreview(res.data.coverImage || '');
      }
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to load collection details.',
        type: 'error',
      });
    } finally {
      if (showSkeleton) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    loadCollection(true);
  }, [isAuthenticated, loadCollection, navigate]);

  // Handle Edit form submission
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editFormData.title.trim()) {
      setToast({ message: 'Collection title cannot be empty.', type: 'warning' });
      return;
    }

    try {
      setIsUpdating(true);
      const res = await updateCollection(id, editFormData);
      if (res && res.success) {
        setCollection((prev) => ({
          ...prev,
          title: res.data.title,
          description: res.data.description,
          coverImage: res.data.coverImage,
          isPublic: res.data.isPublic,
        }));
        setIsEditOpen(false);
        setToast({ message: 'Collection details updated.', type: 'success' });
      }
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to update collection.',
        type: 'error',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  // Handle Delete collection
  const handleDeleteCollection = async () => {
    try {
      await deleteCollection(id);
      setToast({ message: 'Collection deleted successfully.', type: 'success' });
      navigate('/collections');
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to delete collection.',
        type: 'error',
      });
    }
  };

  const executeMovieSearch = useCallback(async (searchTerm) => {
    const q = (searchTerm !== undefined ? searchTerm : movieSearchQuery).trim();
    if (!q) {
      setSearchResults([]);
      return;
    }

    try {
      setIsSearching(true);
      const { data } = await API.get('/movies/search', {
        params: { query: q, page: 1 },
      });
      const list = Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.results)
        ? data.results
        : [];
      setSearchResults(list.slice(0, 15));
    } catch (err) {
      console.error('Movie search error', err);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, [movieSearchQuery]);

  // Handle TMDB Movie Search with debounce
  useEffect(() => {
    const q = movieSearchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(() => {
      executeMovieSearch(q);
    }, 300);

    return () => clearTimeout(timer);
  }, [movieSearchQuery, executeMovieSearch]);

  // Handle Add Movie to collection
  const handleAddMovie = async (movie) => {
    try {
      setAddingMovieId(movie.id);
      const releaseDate = movie.release_date || '';
      const payload = {
        tmdbId: movie.id,
        title: movie.title,
        posterPath: movie.poster_path || '',
        backdropPath: movie.backdrop_path || '',
        releaseDate,
        runtime: movie.runtime || 120,
      };

      const res = await addMovieToCollection(id, payload);
      if (res && res.success) {
        setToast({ message: `Added "${movie.title}" to collection.`, type: 'success' });
        if (res.data) {
          setCollection(res.data);
          const sorted = (res.data.movies || []).sort((a, b) => a.order - b.order);
          setMoviesList(sorted);
        } else {
          await loadCollection(false);
        }
      }
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to add movie to collection.',
        type: 'error',
      });
    } finally {
      setAddingMovieId(null);
    }
  };

  // Handle Remove Movie from collection
  const handleRemoveMovie = async () => {
    if (!movieToRemove) return;
    try {
      const res = await removeMovieFromCollection(id, movieToRemove.tmdbId);
      if (res && res.success) {
        setToast({ message: `Removed "${movieToRemove.title}" from collection.`, type: 'success' });
        setMovieToRemove(null);
        if (res.data) {
          setCollection(res.data);
          const sorted = (res.data.movies || []).sort((a, b) => a.order - b.order);
          setMoviesList(sorted);
        } else {
          await loadCollection(false);
        }
      }
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to remove movie.',
        type: 'error',
      });
    }
  };

  // Handle Status Change for a movie
  const handleStatusChange = async (movieItem, newStatus) => {
    // Business rule: unreleased movies cannot be marked as Watched or Currently Watching
    if (
      (newStatus === 'Watched' || newStatus === 'Currently Watching') &&
      isMovieUnreleased(movieItem.releaseDate, movieItem.title)
    ) {
      setToast({
        message: `Cannot mark "${movieItem.title}" as ${newStatus} prior to its official release date (${formatToDDMMYYYY(movieItem.releaseDate, movieItem.title)}).`,
        type: 'error',
      });
      return;
    }

    try {
      const res = await updateMovieStatus(id, movieItem.tmdbId, newStatus);
      if (res && res.success) {
        setToast({
          message: `Updated "${movieItem.title}" status to ${newStatus}.`,
          type: 'success',
        });
        if (res.data) {
          setCollection(res.data);
          const sorted = (res.data.movies || []).sort((a, b) => a.order - b.order);
          setMoviesList(sorted);
        } else {
          await loadCollection(false);
        }
      }
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to update movie status.',
        type: 'error',
      });
    }
  };

  // Drag-and-Drop handlers & visual reorder feedback
  const latestMoviesRef = React.useRef(moviesList);
  const draggedMovieIdRef = React.useRef(null);
  const movedTimerRef = React.useRef(null);
  const [recentlyMovedId, setRecentlyMovedId] = useState(null);

  useEffect(() => {
    latestMoviesRef.current = moviesList;
  }, [moviesList]);

  useEffect(() => {
    return () => {
      if (movedTimerRef.current) clearTimeout(movedTimerRef.current);
    };
  }, []);

  const flashMovedRow = (tmdbId) => {
    if (!tmdbId) return;
    if (movedTimerRef.current) clearTimeout(movedTimerRef.current);
    setRecentlyMovedId(tmdbId);
    movedTimerRef.current = setTimeout(() => setRecentlyMovedId(null), 650);
  };

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    draggedMovieIdRef.current = moviesList[index]?.tmdbId || null;
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(index));
    } catch (err) {}
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;

    const base = [...latestMoviesRef.current];
    const [movedItem] = base.splice(draggedIndex, 1);
    base.splice(index, 0, movedItem);

    const reordered = base.map((m, idx) => ({ ...m, order: idx }));
    latestMoviesRef.current = reordered;
    setMoviesList(reordered);
    setDraggedIndex(index);
  };

  const handleDragEnd = async () => {
    setDraggedIndex(null);
    const movedId = draggedMovieIdRef.current;
    draggedMovieIdRef.current = null;
    flashMovedRow(movedId);
    const currentOrder = latestMoviesRef.current;
    try {
      setIsSavingOrder(true);
      const res = await reorderMovies(id, currentOrder);
      if (res && res.success && res.data) {
        setCollection(res.data);
        const sorted = [...(res.data.movies || [])].sort((a, b) => a.order - b.order);
        latestMoviesRef.current = sorted;
        setMoviesList(sorted);
      }
      setToast({ message: 'Movie order saved.', type: 'success' });
    } catch (err) {
      setToast({ message: err.response?.data?.message || 'Failed to persist movie order.', type: 'error' });
      await loadCollection(false);
    } finally {
      setIsSavingOrder(false);
    }
  };

  // Move single item up or down (mobile friendly)
  const handleMoveItem = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= moviesList.length) return;

    const updated = [...moviesList];
    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;

    flashMovedRow(temp?.tmdbId);

    const reordered = updated.map((m, idx) => ({ ...m, order: idx }));
    latestMoviesRef.current = reordered;
    setMoviesList(reordered);

    try {
      setIsSavingOrder(true);
      const res = await reorderMovies(id, reordered);
      if (res && res.success && res.data) {
        setCollection(res.data);
        const sorted = [...(res.data.movies || [])].sort((a, b) => a.order - b.order);
        latestMoviesRef.current = sorted;
        setMoviesList(sorted);
      }
      setToast({ message: 'Movie order saved.', type: 'success' });
    } catch (err) {
      setToast({ message: err.response?.data?.message || 'Failed to persist movie order.', type: 'error' });
      await loadCollection(false);
    } finally {
      setIsSavingOrder(false);
    }
  };

  // Share Link Copy
  const handleCopyShareLink = () => {
    const shareUrl = `${window.location.origin}/shared/collection/${collection.shareCode}`;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setToast({ message: 'Shareable collection URL copied to clipboard!', type: 'success' });
    setTimeout(() => setCopied(false), 2500);
  };

  if (loading) {
    return (
      <div className="collection-detail-page loading">
        <div className="collection-detail-skeleton-hero" />
        <div className="collection-detail-skeleton-stats" />
        <div className="collection-detail-skeleton-list" />
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="collection-detail-page not-found">
        <h2>Collection Not Found</h2>
        <p>The requested movie collection does not exist or has been removed.</p>
        <Link to="/collections" className="btn btn-primary" style={{ marginTop: '14px' }}>
          Return to My Collections
        </Link>
      </div>
    );
  }

  const { stats, nextMovie } = collection;
  const percent = stats?.completionPercentage ?? stats?.percentComplete ?? 0;
  const isFinished = percent === 100;

  // Runtime calculation without NaN
  const remMinutes = Number(stats?.remainingRuntimeMinutes ?? stats?.remainingMinutes ?? 0) || 0;
  const remHours = Math.floor(remMinutes / 60);
  const remMins = remMinutes % 60;
  const remainingFormatted =
    moviesList.length === 0 || remMinutes === 0
      ? 'All Watched!'
      : remHours > 0
      ? `${remHours}h ${remMins}m Remaining`
      : `${remMins}m Remaining`;

  const heroCover = collection.coverImage
    ? resolveImageUrl(collection.coverImage, 'w1280')
    : moviesList[0]?.backdropPath
    ? `https://image.tmdb.org/t/p/w1280${moviesList[0].backdropPath}`
    : moviesList[0]?.posterPath
    ? `https://image.tmdb.org/t/p/w780${moviesList[0].posterPath}`
    : '';

  return (
    <div className="collection-detail-page">
      {/* Hero Banner */}
      <div
        className="collection-hero-banner"
        style={{ backgroundImage: `url(${heroCover})` }}
      >
        <div className="collection-hero-overlay" />
        <div className="collection-hero-content">
          <div className="collection-hero-breadcrumbs">
            <Link to="/collections" className="collection-crumb-link">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              <span>My Collections</span>
            </Link>
            {collection.isJourney && (
              <span className="collection-hero-journey-badge">
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="6" cy="6" r="3" />
                  <circle cx="6" cy="18" r="3" />
                  <line x1="20" y1="4" x2="8.12" y2="15.88" />
                  <line x1="14.47" y1="14.48" x2="20" y2="20" />
                </svg>
                <span>CinePath Watch Journey</span>
              </span>
            )}
          </div>

          <h1 className="collection-hero-title">{collection.title}</h1>
          {collection.description && (
            <p className="collection-hero-description">{collection.description}</p>
          )}

          {/* Action Buttons Row */}
          <div className="collection-hero-actions">
            <button
              type="button"
              className="collection-hero-btn primary"
              onClick={() => setIsAddMovieOpen(true)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>Add Movies</span>
            </button>

            <button
              type="button"
              className="collection-hero-btn"
              onClick={() => setIsShareOpen(true)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
              <span>Share</span>
            </button>

            <button
              type="button"
              className="collection-hero-btn"
              onClick={() => setIsEditOpen(true)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              <span>Edit</span>
            </button>

            <button
              type="button"
              className="collection-hero-btn danger"
              onClick={() => setIsDeleteModalOpen(true)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>

      {/* Stats Ribbon (Matching Reference Diagram) */}
      <div className="collection-stats-ribbon">
        <div className="collection-stat-box">
          <div className="collection-stat-num">{stats?.totalMovies || 0}</div>
          <div className="collection-stat-label">Total Movies</div>
        </div>
        <div className="collection-stat-divider" />
        <div className="collection-stat-box">
          <div className="collection-stat-num">{stats?.watchedMovies || 0}</div>
          <div className="collection-stat-label">Watched</div>
        </div>
        <div className="collection-stat-divider" />
        <div className="collection-stat-box">
          <div className="collection-stat-num">{percent}%</div>
          <div className="collection-stat-label">Complete</div>
        </div>
        <div className="collection-stat-divider" />
        <div className="collection-stat-box">
          <div className="collection-stat-num highlight">{remainingFormatted}</div>
          <div className="collection-stat-label">Watch Time</div>
        </div>
      </div>

      {/* Progress Track */}
      <div className="collection-page-progress-track">
        <div
          className={`collection-page-progress-fill ${isFinished ? 'complete' : ''}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Next Unwatched Movie Spotlight (if available) */}
      {nextMovie && !isFinished && (
        <div className="collection-next-spotlight-card">
          <div className="next-spotlight-badge">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            <span>NEXT UP IN YOUR JOURNEY</span>
          </div>

          <div className="next-spotlight-body">
            <Link to={`/movie/${nextMovie.tmdbId}`} className="next-spotlight-poster-link">
              <img
                src={
                  nextMovie.posterPath
                    ? `${TMDB_POSTER_BASE}${nextMovie.posterPath}`
                    : '/placeholder-poster.png'
                }
                alt={nextMovie.title}
                className="next-spotlight-poster"
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  e.target.src = '/placeholder-poster.png';
                }}
              />
            </Link>

            <div className="next-spotlight-details">
              <Link to={`/movie/${nextMovie.tmdbId}`} className="next-spotlight-title-link">
                <h3>{nextMovie.title}</h3>
              </Link>
              <div className="next-spotlight-meta">
                {nextMovie.releaseDate && (
                  <span>Release: {formatToDDMMYYYY(nextMovie.releaseDate)}</span>
                )}
                {nextMovie.runtime ? <span>• {nextMovie.runtime}m</span> : null}
              </div>
              <p className="next-spotlight-hint">
                Pick up where you left off to progress through this collection in the intended order.
              </p>
            </div>

            <div className="next-spotlight-actions">
              <button
                type="button"
                className="btn-mark-watched-quick"
                onClick={() => handleStatusChange(nextMovie, 'Watched')}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>Mark as Watched</span>
              </button>

              <Link to={`/movie/${nextMovie.tmdbId}`} className="btn-view-details">
                <span>View Details</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Collection Completed Banner */}
      {isFinished && moviesList.length > 0 && (
        <div className="collection-completed-banner">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          <div>
            <h4>Collection Completed!</h4>
            <p>You have successfully watched all movies in this collection.</p>
          </div>
        </div>
      )}

      {/* Movies Table / List Section */}
      <div className="collection-movies-section">
        <div className="collection-movies-header">
          <div className="collection-movies-title-wrap">
            <h2>Movies in Sequence</h2>
            <span className="collection-movies-count-badge">
              {moviesList.length} {moviesList.length === 1 ? 'Movie' : 'Movies'}
            </span>
          </div>

          <div className="collection-order-tip">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <line x1="3" y1="6" x2="3.01" y2="6" />
              <line x1="3" y1="12" x2="3.01" y2="12" />
              <line x1="3" y1="18" x2="3.01" y2="18" />
            </svg>
            <span>Drag items or use arrows to rearrange watch order</span>
          </div>
        </div>

        {moviesList.length === 0 ? (
          <div className="collection-empty-movies">
            <div className="collection-empty-movies-icon">
              <svg
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18" />
                <line x1="7" y1="2" x2="7" y2="22" />
                <line x1="17" y1="2" x2="17" y2="22" />
                <line x1="2" y1="12" x2="22" y2="12" />
              </svg>
            </div>
            <h3>No movies added to this collection yet.</h3>
            <p>Search TMDB titles to start curating your watch sequence.</p>
            <button
              type="button"
              className="btn btn-primary collection-empty-add-btn"
              onClick={() => setIsAddMovieOpen(true)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>Add First Movie</span>
            </button>
          </div>
        ) : (
          <div className="collection-movies-draggable-list">
            {moviesList.map((movie, index) => {
              const isWatched = movie.status === 'Watched';
              const isWatching = movie.status === 'Currently Watching';
              const posterUrl = movie.posterPath
                ? `${TMDB_POSTER_BASE}${movie.posterPath}`
                : '/placeholder-poster.png';

              return (
                <div
                  key={movie.tmdbId}
                  className={`collection-movie-row ${isWatched ? 'watched' : ''} ${
                    draggedIndex === index ? 'dragging' : ''
                  } ${recentlyMovedId === movie.tmdbId ? 'just-moved' : ''} ${
                    openStatusDropdownId === movie.tmdbId ? 'dropdown-active' : ''
                  }`}
                  draggable
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDrop={(e) => e.preventDefault()}
                  onDragEnd={handleDragEnd}
                >
                  {/* Drag Handle & Mobile Order Arrows */}
                  <div className="row-order-controls">
                    <span className="row-drag-handle" title="Drag to reorder">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="9" cy="5" r="1" />
                        <circle cx="9" cy="12" r="1" />
                        <circle cx="9" cy="19" r="1" />
                        <circle cx="15" cy="5" r="1" />
                        <circle cx="15" cy="12" r="1" />
                        <circle cx="15" cy="19" r="1" />
                      </svg>
                    </span>

                    <div className="row-arrow-buttons">
                      <button
                        type="button"
                        className="row-arrow-btn"
                        disabled={index === 0}
                        onClick={() => handleMoveItem(index, -1)}
                        title="Move Up"
                      >
                        &#9650;
                      </button>
                      <button
                        type="button"
                        className="row-arrow-btn"
                        disabled={index === moviesList.length - 1}
                        onClick={() => handleMoveItem(index, 1)}
                        title="Move Down"
                      >
                        &#9660;
                      </button>
                    </div>

                    <span className="row-index-badge">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>

                  {/* Poster Thumbnail */}
                  <Link to={`/movie/${movie.tmdbId}`} className="row-poster-link">
                    <img
                      src={posterUrl}
                      alt={movie.title}
                      className="row-poster-thumb"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.target.src = '/placeholder-poster.png';
                      }}
                    />
                  </Link>

                  {/* Movie Info */}
                  <div className="row-movie-info">
                    <Link to={`/movie/${movie.tmdbId}`} className="row-title-link">
                      <h4 className="row-movie-title">{movie.title}</h4>
                    </Link>
                    <div className="row-movie-meta">
                      {movie.releaseDate && (
                        <span>{formatToDDMMYYYY(movie.releaseDate)}</span>
                      )}
                      {movie.runtime ? <span>• {movie.runtime}m</span> : null}
                    </div>
                  </div>

                  {/* Cinema Glow Themed Status Dropdown */}
                  <div className="row-status-wrapper" style={{ position: 'relative' }}>
                    <button
                      type="button"
                      className={`row-status-trigger-btn ${
                        isWatched ? 'watched' : isWatching ? 'watching' : 'planned'
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenStatusDropdownId(openStatusDropdownId === movie.tmdbId ? null : movie.tmdbId);
                      }}
                      title="Update watching status"
                    >
                      <span
                        className="status-pill-dot"
                        style={{
                          backgroundColor: isWatched ? '#10b981' : isWatching ? '#eab308' : '#38bdf8',
                          boxShadow: `0 0 8px ${isWatched ? '#10b981' : isWatching ? '#eab308' : '#38bdf8'}99`,
                        }}
                      />
                      <span>{STATUS_OPTIONS.find((o) => o.value === movie.status)?.label || 'Unwatched'}</span>
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{
                          transform: openStatusDropdownId === movie.tmdbId ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 0.2s ease',
                          marginLeft: '4px',
                        }}
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>

                    {openStatusDropdownId === movie.tmdbId && (
                      <div className="collection-status-popover" onClick={(e) => e.stopPropagation()}>
                        {STATUS_OPTIONS.map((opt) => {
                          const isSelected = (movie.status || 'Planned to Watch') === opt.value;
                          const isOptionDisabled =
                            (opt.value === 'Watched' || opt.value === 'Currently Watching') &&
                            isMovieUnreleased(movie.releaseDate, movie.title);

                          return (
                            <div
                              key={opt.value}
                              className={`collection-status-popover-item ${isSelected ? 'selected' : ''}`}
                              style={{
                                opacity: isOptionDisabled ? 0.35 : 1,
                                cursor: isOptionDisabled ? 'not-allowed' : 'pointer',
                              }}
                              title={
                                isOptionDisabled
                                  ? `Cannot mark as ${opt.label} prior to release (${formatToDDMMYYYY(movie.releaseDate)})`
                                  : opt.label
                              }
                              onClick={() => {
                                if (isOptionDisabled) return;
                                handleStatusChange(movie, opt.value);
                                setOpenStatusDropdownId(null);
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span
                                  className="status-pill-dot"
                                  style={{
                                    backgroundColor: opt.color,
                                    boxShadow: `0 0 6px ${opt.color}88`,
                                  }}
                                />
                                <span>{opt.label}</span>
                              </div>
                              {isSelected && (
                                <svg
                                  width="13"
                                  height="13"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="var(--accent-primary)"
                                  strokeWidth="3"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Remove Button */}
                  <button
                    type="button"
                    className="row-remove-btn"
                    onClick={() => setMovieToRemove(movie)}
                    title="Remove from collection"
                  >
                    &times;
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Collection Modal */}
      {isEditOpen && (
        <div className="modal-overlay" onClick={() => setIsEditOpen(false)}>
          <div className="collection-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="collection-modal-header">
              <h3>Edit Collection Details</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsEditOpen(false)}
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="collection-modal-form">
              <div className="form-group">
                <label htmlFor="edit-title">Collection Title *</label>
                <input
                  id="edit-title"
                  type="text"
                  value={editFormData.title}
                  onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                  className="form-control"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="edit-desc">Description</label>
                <textarea
                  id="edit-desc"
                  value={editFormData.description}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, description: e.target.value })
                  }
                  className="form-control"
                  rows={3}
                />
              </div>

              <div className="form-group">
                <label>Custom Cover Picture</label>
                <div className="cover-upload-tabs">
                  <button
                    type="button"
                    className={`cover-tab-btn ${editCoverMode === 'upload' ? 'active' : ''}`}
                    onClick={() => setEditCoverMode('upload')}
                  >
                    Upload Image
                  </button>
                  <button
                    type="button"
                    className={`cover-tab-btn ${editCoverMode === 'url' ? 'active' : ''}`}
                    onClick={() => setEditCoverMode('url')}
                  >
                    Image URL
                  </button>
                </div>

                {editCoverMode === 'upload' ? (
                  <div className="cover-file-dropzone">
                    {editCoverPreview ? (
                      <div className="cover-preview-box">
                        <img src={editCoverPreview} alt="Cover Preview" className="cover-preview-img" />
                        <button
                          type="button"
                          className="cover-remove-btn"
                          onClick={() => {
                            setEditFormData({ ...editFormData, coverImage: '' });
                            setEditCoverPreview('');
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <label className="cover-file-label">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleEditCoverFileChange}
                          className="cover-file-input"
                        />
                        <svg
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                          <circle cx="8.5" cy="8.5" r="1.5" />
                          <polyline points="21 15 16 10 5 21" />
                        </svg>
                        <span className="cover-upload-text">Upload Custom Cover Image</span>
                        <span className="cover-upload-hint">PNG, JPG, WEBP up to 5MB</span>
                      </label>
                    )}
                  </div>
                ) : (
                  <div>
                    <input
                      id="edit-cover"
                      type="url"
                      placeholder="Image URL"
                      value={editFormData.coverImage}
                      onChange={(e) => {
                        setEditFormData({ ...editFormData, coverImage: e.target.value });
                        setEditCoverPreview(e.target.value);
                      }}
                      className="form-control"
                    />
                    {editFormData.coverImage && (
                      <div className="cover-preview-box" style={{ marginTop: '10px' }}>
                        <img src={editFormData.coverImage} alt="Cover Preview" className="cover-preview-img" />
                        <button
                          type="button"
                          className="cover-remove-btn"
                          onClick={() => {
                            setEditFormData({ ...editFormData, coverImage: '' });
                            setEditCoverPreview('');
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <span className="form-help-text">
                  Clear or leave blank to automatically use a 4-movie collage (like Instagram).
                </span>
              </div>

              <div className="form-group-toggle">
                <label className="toggle-label">
                  <input
                    type="checkbox"
                    checked={editFormData.isPublic}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, isPublic: e.target.checked })
                    }
                  />
                  <span>Allow Public Sharing</span>
                </label>
              </div>

              <div className="modal-actions-row">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setIsEditOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary create-collection-submit-btn"
                  disabled={isUpdating}
                >
                  {isUpdating ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Movie Search Drawer / Modal */}
      {isAddMovieOpen && (
        <div className="modal-overlay" onClick={() => setIsAddMovieOpen(false)}>
          <div className="collection-modal-content search-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="collection-modal-header">
              <div className="collection-modal-title-wrap">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <h3>Add Movies to Collection</h3>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsAddMovieOpen(false)}
              >
                &times;
              </button>
            </div>

            <div className="search-drawer-input-wrap">
              <input
                type="text"
                placeholder="Search TMDB for movies by title..."
                value={movieSearchQuery}
                onChange={(e) => setMovieSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    executeMovieSearch(movieSearchQuery);
                  }
                }}
                className="form-control search-input"
                autoFocus
              />
            </div>

            <div className="search-drawer-results">
              {isSearching ? (
                <div className="search-drawer-loading">
                  <span>Searching TMDB library...</span>
                </div>
              ) : searchResults.length === 0 ? (
                <div className="search-drawer-empty">
                  {movieSearchQuery
                    ? 'No matching movies found.'
                    : 'Type a movie title above to search.'}
                </div>
              ) : (
                searchResults.map((m) => {
                  const alreadyInCollection = moviesList.some((colM) => colM.tmdbId === m.id);
                  const posterUrl = m.poster_path
                    ? `${TMDB_POSTER_BASE}${m.poster_path}`
                    : '/placeholder-poster.png';

                  return (
                    <div key={m.id} className="search-result-row">
                      <img
                        src={posterUrl}
                        alt={m.title}
                        className="search-result-poster"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          e.target.src = '/placeholder-poster.png';
                        }}
                      />
                      <div className="search-result-info">
                        <h4>{m.title}</h4>
                        <span className="search-result-year">
                          {m.release_date ? formatToDDMMYYYY(m.release_date) : 'Release date TBD'}
                        </span>
                        {m.overview && (
                          <p className="search-result-snippet">{m.overview.slice(0, 110)}...</p>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn-add-result"
                        disabled={alreadyInCollection || addingMovieId === m.id}
                        onClick={() => handleAddMovie(m)}
                      >
                        {alreadyInCollection
                          ? 'Added'
                          : addingMovieId === m.id
                          ? 'Adding...'
                          : '+ Add'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {isShareOpen && (
        <div className="modal-overlay" onClick={() => setIsShareOpen(false)}>
          <div className="collection-modal-content share" onClick={(e) => e.stopPropagation()}>
            <div className="collection-modal-header">
              <h3>Share Collection</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsShareOpen(false)}
              >
                &times;
              </button>
            </div>
            <div className="share-modal-body">
              <p>Anyone with this link can view this curated collection in read-only mode:</p>
              <div className="share-url-box">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/shared/collection/${collection.shareCode}`}
                  className="share-url-input"
                />
                <button
                  type="button"
                  className="share-copy-btn"
                  onClick={handleCopyShareLink}
                >
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Collection Confirmation Modal */}
      {isDeleteModalOpen && (
        <ConfirmModal
          isOpen={isDeleteModalOpen}
          title={`Delete "${collection.title}"?`}
          message="Are you sure you want to delete this collection? All custom ordering and collection metadata will be permanently removed."
          confirmText="Delete Collection"
          cancelText="Cancel"
          badgeText="Collection Removal"
          variant="danger"
          onConfirm={handleDeleteCollection}
          onCancel={() => setIsDeleteModalOpen(false)}
        />
      )}

      {/* Remove Movie Confirmation Modal */}
      {movieToRemove && (
        <ConfirmModal
          isOpen={!!movieToRemove}
          title={`Remove "${movieToRemove.title}"?`}
          message="Are you sure you want to remove this movie from the collection?"
          confirmText="Remove Movie"
          cancelText="Keep"
          badgeText="Movie Removal"
          variant="danger"
          movieTitle={movieToRemove.title}
          posterPath={movieToRemove.posterPath}
          onConfirm={handleRemoveMovie}
          onCancel={() => setMovieToRemove(null)}
        />
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};

export default CollectionDetailPage;
