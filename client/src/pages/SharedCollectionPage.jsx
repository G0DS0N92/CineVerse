import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getSharedCollection, createCollection } from '../services/collectionService';
import Toast from '../components/Toast';
import { formatToDDMMYYYY } from '../utils/releaseDateUtils';
import { resolveImageUrl } from '../components/CollectionCover';

const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w300';
const TMDB_BACKDROP_BASE = 'https://image.tmdb.org/t/p/w1280';

const SharedCollectionPage = () => {
  const { shareCode } = useParams();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [collection, setCollection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [cloning, setCloning] = useState(false);

  useEffect(() => {
    const fetchShared = async () => {
      try {
        setLoading(true);
        const res = await getSharedCollection(shareCode);
        if (res && res.success && res.data) {
          setCollection(res.data);
        } else {
          setCollection(null);
        }
      } catch (err) {
        setCollection(null);
      } finally {
        setLoading(false);
      }
    };

    if (shareCode) {
      fetchShared();
    }
  }, [shareCode]);

  // Handle "Save to My Collections"
  const handleSaveToMyCollections = async () => {
    if (!isAuthenticated) {
      setToast({
        message: 'Please sign in or create a CineVerse account to import this collection.',
        type: 'warning',
      });
      navigate('/login');
      return;
    }

    try {
      setCloning(true);
      const moviesPayload = (collection.movies || []).map((m, idx) => ({
        tmdbId: m.tmdbId,
        title: m.title,
        posterPath: m.posterPath,
        backdropPath: m.backdropPath,
        releaseDate: m.releaseDate,
        runtime: m.runtime || 120,
        order: idx + 1,
        status: 'Planned to Watch', // Start clean in user's personal collection
      }));

      const res = await createCollection({
        title: `${collection.title} (Imported)`,
        description: collection.description || `Imported collection curated on CineVerse`,
        coverImage: collection.coverImage || '',
        isPublic: false,
        movies: moviesPayload,
      });

      if (res && res.success) {
        setToast({
          message: `Imported "${collection.title}" to your collections!`,
          type: 'success',
        });
        navigate(`/collections/${res.data._id}`);
      }
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to import collection.',
        type: 'error',
      });
    } finally {
      setCloning(false);
    }
  };

  if (loading) {
    return (
      <div className="shared-collection-page loading">
        <div className="shared-collection-skeleton-hero" />
        <div className="shared-collection-skeleton-list" />
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="shared-collection-page not-found">
        <div className="shared-not-found-card">
          <h2>Collection Not Available</h2>
          <p>This shared collection may be private or the share link has expired.</p>
          <Link to="/" className="btn btn-primary" style={{ marginTop: '14px' }}>
            Explore CineVerse
          </Link>
        </div>
      </div>
    );
  }

  const movies = collection.movies || [];
  const heroCover = collection.coverImage
    ? resolveImageUrl(collection.coverImage, 'w1280')
    : movies[0]?.backdropPath
    ? `https://image.tmdb.org/t/p/w1280${movies[0].backdropPath}`
    : movies[0]?.posterPath
    ? `https://image.tmdb.org/t/p/w780${movies[0].posterPath}`
    : '';

  const totalRuntimeMinutes = movies.reduce((acc, m) => acc + (m.runtime || 120), 0);
  const hours = Math.floor(totalRuntimeMinutes / 60);
  const minutes = totalRuntimeMinutes % 60;

  return (
    <div className="shared-collection-page">
      {/* Hero Banner */}
      <div
        className="shared-hero-banner"
        style={{ backgroundImage: `url(${heroCover})` }}
      >
        <div className="shared-hero-overlay" />
        <div className="shared-hero-content">
          <div className="shared-curator-tag">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="12 2 2 7 12 12 22 7 12 2" />
              <polyline points="2 17 12 22 22 17" />
              <polyline points="2 12 12 17 22 12" />
            </svg>
            <span>Shared CineVerse Collection</span>
          </div>

          <h1 className="shared-hero-title">{collection.title}</h1>

          {collection.description && (
            <p className="shared-hero-description">{collection.description}</p>
          )}

          <div className="shared-meta-row">
            <span className="shared-meta-stat">
              <strong>{movies.length}</strong> {movies.length === 1 ? 'Movie' : 'Movies'}
            </span>
            <span className="shared-meta-stat">
              <strong>{hours}h {minutes}m</strong> Total Runtime
            </span>
            {collection.isJourney && (
              <span className="shared-journey-tag">CinePath Journey</span>
            )}
          </div>

          <div className="shared-cta-actions">
            <button
              type="button"
              className="btn-import-collection"
              onClick={handleSaveToMyCollections}
              disabled={cloning}
            >
              {cloning ? (
                'Importing...'
              ) : (
                <>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                    <polyline points="17 21 17 13 7 13 7 21" />
                    <polyline points="7 3 7 8 15 8" />
                  </svg>
                  <span>Save to My Collections</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Movies in sequence */}
      <div className="shared-movies-container">
        <div className="shared-movies-heading">
          <h2>Viewing Sequence</h2>
          <span className="shared-count-badge">{movies.length} Movies</span>
        </div>

        <div className="shared-movies-grid">
          {movies.map((m, index) => {
            const posterUrl = m.posterPath
              ? `${TMDB_POSTER_BASE}${m.posterPath}`
              : '/placeholder-poster.png';

            return (
              <div key={m.tmdbId} className="shared-movie-card">
                <div className="shared-movie-order-pill">
                  {String(index + 1).padStart(2, '0')}
                </div>

                <Link to={`/movie/${m.tmdbId}`} className="shared-movie-poster-link">
                  <img
                    src={posterUrl}
                    alt={m.title}
                    className="shared-movie-poster"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.target.src = '/placeholder-poster.png';
                    }}
                  />
                </Link>

                <div className="shared-movie-body">
                  <Link to={`/movie/${m.tmdbId}`} className="shared-movie-title-link">
                    <h3 className="shared-movie-title">{m.title}</h3>
                  </Link>

                  <div className="shared-movie-info-row">
                    {m.releaseDate && (
                      <span>{formatToDDMMYYYY(m.releaseDate)}</span>
                    )}
                    {m.runtime ? <span>• {m.runtime}m</span> : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};

export default SharedCollectionPage;
