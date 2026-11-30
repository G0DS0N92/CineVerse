import React, { useState } from 'react';

/**
 * Helper to resolve poster/backdrop paths:
 * Handles absolute URLs, data URIs (uploaded custom covers), and TMDB relative paths.
 */
export const resolveImageUrl = (path, size = 'w500') => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `https://image.tmdb.org/t/p/${size}${clean}`;
};

/**
 * CollectionCover Component
 * Renders either a custom uploaded/linked cover, or an Instagram/Spotify-style
 * multi-movie collage (2x2 grid of 4 recently added movies), or a clean empty placeholder.
 */
const CollectionCover = ({ collection, className = '' }) => {
  const [customCoverFailed, setCustomCoverFailed] = useState(false);

  const movies = collection?.movies || [];
  const validMovies = movies.filter((m) => m && (m.posterPath || m.backdropPath));
  const hasCustomCover = Boolean(collection?.coverImage && !customCoverFailed);

  // If a valid custom cover image is provided, display it directly
  if (hasCustomCover) {
    return (
      <div className={`collection-card-cover-wrap ${className}`}>
        <img
          src={resolveImageUrl(collection.coverImage, 'w780')}
          alt={collection.title || 'Collection Cover'}
          className="collection-card-cover custom"
          loading="lazy"
          decoding="async"
          onError={() => setCustomCoverFailed(true)}
        />
        <div className="collection-card-cover-overlay" />
      </div>
    );
  }

  // Case 0: Empty collection
  if (validMovies.length === 0) {
    return (
      <div className={`collection-card-cover-wrap ${className}`}>
        <div className="collection-empty-cover">
          <div className="empty-cover-icon-wrap">
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="12 2 2 7 12 12 22 7 12 2" />
              <polyline points="2 17 12 22 22 17" />
              <polyline points="2 12 12 17 22 12" />
            </svg>
          </div>
          <span className="empty-cover-label">Empty Collection</span>
        </div>
        <div className="collection-card-cover-overlay" />
      </div>
    );
  }

  // Case 1: Exactly 1 movie
  if (validMovies.length === 1) {
    const single = validMovies[0];
    const imgUrl = resolveImageUrl(single.backdropPath || single.posterPath, 'w780');

    return (
      <div className={`collection-card-cover-wrap ${className}`}>
        <div className="collection-collage-wrap count-1">
          <img
            src={imgUrl}
            alt={single.title}
            className="collection-card-cover single"
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.target.src = '/placeholder-poster.png';
            }}
          />
        </div>
        <div className="collection-card-cover-overlay" />
      </div>
    );
  }

  // Case 2: Exactly 2 movies (2 vertical columns side-by-side)
  if (validMovies.length === 2) {
    return (
      <div className={`collection-card-cover-wrap ${className}`}>
        <div className="collection-collage-wrap count-2">
          {validMovies.map((m, idx) => (
            <div key={m.tmdbId || idx} className="collage-cell">
              <img
                src={resolveImageUrl(m.posterPath || m.backdropPath, 'w342')}
                alt={m.title}
                className="collage-img"
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  e.target.src = '/placeholder-poster.png';
                }}
              />
            </div>
          ))}
        </div>
        <div className="collection-card-cover-overlay" />
      </div>
    );
  }

  // Case 3: Exactly 3 movies (3 vertical columns side-by-side)
  if (validMovies.length === 3) {
    return (
      <div className={`collection-card-cover-wrap ${className}`}>
        <div className="collection-collage-wrap count-3">
          {validMovies.map((m, idx) => (
            <div key={m.tmdbId || idx} className="collage-cell">
              <img
                src={resolveImageUrl(m.posterPath || m.backdropPath, 'w342')}
                alt={m.title}
                className="collage-img"
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  e.target.src = '/placeholder-poster.png';
                }}
              />
            </div>
          ))}
        </div>
        <div className="collection-card-cover-overlay" />
      </div>
    );
  }

  // Case 4+: 4 recently added movies in a 2x2 Instagram-style collage
  const recentFour = [...validMovies]
    .sort((a, b) => new Date(b.addedAt || 0) - new Date(a.addedAt || 0))
    .slice(0, 4);

  return (
    <div className={`collection-card-cover-wrap ${className}`}>
      <div className="collection-collage-wrap count-4">
        {recentFour.map((m, idx) => (
          <div key={m.tmdbId || idx} className="collage-cell">
            <img
              src={resolveImageUrl(m.posterPath || m.backdropPath, 'w342')}
              alt={m.title}
              className="collage-img"
              loading="lazy"
              decoding="async"
              onError={(e) => {
                e.target.src = '/placeholder-poster.png';
              }}
            />
          </div>
        ))}
      </div>
      <div className="collection-card-cover-overlay" />
    </div>
  );
};

export default CollectionCover;
