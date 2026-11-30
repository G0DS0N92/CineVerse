import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getMoviePrerequisites, createWatchJourney } from '../services/cinepathService';
import { isMovieUnreleased, formatToDDMMYYYY } from '../utils/releaseDateUtils';
import API from '../services/api';

const TMDB_POSTER_BASE = 'https://image.tmdb.org/t/p/w300';

const CinePathWatchGuide = ({
  movieId,
  movieTitle,
  moviePoster,
  movieYear,
  onNotification,
  initialData = null,
  isInitialLoading = false,
}) => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(isInitialLoading && !initialData);
  const [guideData, setGuideData] = useState(initialData);
  const [creatingJourney, setCreatingJourney] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [openDropdownMovieId, setOpenDropdownMovieId] = useState(null);

  // Close dropdown on outside click
  useEffect(() => {
    if (!openDropdownMovieId) return;
    const handleOutsideClick = () => setOpenDropdownMovieId(null);
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, [openDropdownMovieId]);

  useEffect(() => {
    if (initialData) {
      setGuideData(initialData);
      setLoading(false);
    }
  }, [initialData]);

  const fetchGuide = useCallback(async () => {
    if (!movieId) return;
    try {
      if (!guideData && !initialData) {
        setLoading(true);
      }
      const res = await getMoviePrerequisites(movieId);
      if (res && res.success && res.data) {
        setGuideData(res.data);
      } else {
        setGuideData(null);
      }
    } catch (err) {
      // Quiet fail if movie has no franchise dependencies or error
      setGuideData(null);
    } finally {
      setLoading(false);
    }
  }, [movieId, guideData, initialData]);

  useEffect(() => {
    // If initialData was already passed, don't refetch on initial mount
    if (!initialData) {
      fetchGuide();
    }
  }, [movieId]);

  // Handle setting watch status ('Watched' or 'Unwatched') from Cinema Glow dropdown
  const handleStatusSelect = async (item, selectedOption) => {
    setOpenDropdownMovieId(null);

    const willBeWatched = selectedOption === 'Watched';
    if (Boolean(item.isWatched) === willBeWatched) {
      return;
    }

    if (!isAuthenticated) {
      if (onNotification) {
        onNotification('Please log in to update your movie watch progress.', 'warning');
      }
      return;
    }

    if (willBeWatched && isMovieUnreleased(item.releaseDate, item.title)) {
      if (onNotification) {
        onNotification(
          `"${item.title}" has not been released yet (${formatToDDMMYYYY(item.releaseDate)}). It cannot be marked as Watched prior to release.`,
          'warning'
        );
      }
      return;
    }

    try {
      setUpdatingStatusId(item.tmdbId);
      const newStatus = willBeWatched ? 'Watched' : 'Planned to Watch';

      // Call watchlist API to update status with both tmdbId and movieId
      await API.post('/watchlist', {
        tmdbId: item.tmdbId,
        movieId: item.tmdbId,
        title: item.title,
        posterPath: item.posterPath,
        backdropPath: item.backdropPath,
        releaseDate: item.releaseDate || (item.year ? `${item.year}-01-01` : ''),
        status: newStatus,
        runtime: item.runtime || 120,
      });

      if (onNotification) {
        onNotification(
          willBeWatched
            ? `Marked "${item.title}" as Watched.`
            : `Marked "${item.title}" as Unwatched.`,
          'success'
        );
      }

      // Optimistic update of local guide data for instantaneous visual feedback
      setGuideData((prev) => {
        if (!prev || !prev.prerequisites) return prev;
        const updated = prev.prerequisites.map((p) =>
          p.tmdbId === item.tmdbId
            ? { ...p, isWatched: willBeWatched, userStatus: newStatus }
            : p
        );
        const watchedCount = updated.filter((p) => p.isWatched).length;
        const totalCount = updated.length;
        const percent = totalCount === 0 ? 100 : Math.round((watchedCount / totalCount) * 100);
        return {
          ...prev,
          prerequisites: updated,
          userProgress: {
            ...prev.userProgress,
            watchedCount,
            totalCount,
            percent,
            percentage: percent,
            isComplete: watchedCount === totalCount,
          },
        };
      });

      // Synchronize in background
      fetchGuide();
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to update watch status. Please retry.';
      if (onNotification) {
        onNotification(errMsg, 'error');
      }
    } finally {
      setUpdatingStatusId(null);
    }
  };

  // Handle "Create Watch Journey" CTA
  const handleCreateJourney = async () => {
    if (!isAuthenticated) {
      if (onNotification) {
        onNotification('Please log in to create and save a CinePath Watch Journey.', 'warning');
      }
      navigate('/login');
      return;
    }

    try {
      setCreatingJourney(true);
      const res = await createWatchJourney(movieId);
      if (res && res.success && res.data) {
        if (onNotification) {
          onNotification(
            `Watch Journey "${res.data.title}" created successfully!`,
            'success'
          );
        }
        navigate(`/collections/${res.data._id}`);
      }
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to create Watch Journey.';
      if (onNotification) {
        onNotification(errMsg, 'error');
      }
    } finally {
      setCreatingJourney(false);
    }
  };

  if (loading) {
    return (
      <div className="cinepath-guide-container cinepath-loading-skeleton">
        <div className="cinepath-skeleton-line title" />
        <div className="cinepath-skeleton-line subtitle" />
        <div className="cinepath-skeleton-cards">
          <div className="cinepath-skeleton-card" />
          <div className="cinepath-skeleton-card" />
        </div>
      </div>
    );
  }

  // If no prerequisites exist for this movie, do not clutter page
  if (!guideData || !guideData.prerequisites || guideData.prerequisites.length === 0) {
    return null;
  }

  const { targetMovie, tagline, prerequisites, userProgress, progress } = guideData;
  const progressData = userProgress || progress || {};
  const progressPercent = progressData.percent ?? progressData.percentage ?? 0;
  const isAllWatched = progressPercent === 100;
  const watchedCount = progressData.watchedCount ?? 0;
  const totalCount = progressData.totalCount ?? prerequisites.length;

  return (
    <section className="cinepath-guide-container" aria-label="CinePath Watch Guide">
      {/* Header Banner */}
      <div className="cinepath-header">
        <div className="cinepath-title-wrapper">
          <div className="cinepath-badge-icon">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="6" cy="6" r="3" />
              <circle cx="6" cy="18" r="3" />
              <line x1="20" y1="4" x2="8.12" y2="15.88" />
              <line x1="14.47" y1="14.48" x2="20" y2="20" />
              <line x1="8.12" y1="8.12" x2="12" y2="12" />
            </svg>
          </div>
          <div>
            <div className="cinepath-heading-row">
              <h2 className="cinepath-main-title">CinePath: Watch Guide</h2>
              <span className="cinepath-verified-tag">Intelligent Watch Order</span>
            </div>
            <p className="cinepath-tagline">
              {tagline || 'To fully understand this movie, we recommend watching the following first:'}
            </p>
          </div>
        </div>

        {/* Legend */}
        <div className="cinepath-legend">
          <div className="cinepath-legend-item">
            <span className="cinepath-legend-dot dot-essential" />
            <span className="cinepath-legend-label">Essential</span>
          </div>
          <div className="cinepath-legend-item">
            <span className="cinepath-legend-dot dot-recommended" />
            <span className="cinepath-legend-label">Recommended</span>
          </div>
          <div className="cinepath-legend-item">
            <span className="cinepath-legend-dot dot-optional" />
            <span className="cinepath-legend-label">Optional</span>
          </div>
        </div>
      </div>

      {/* Focus Backdrop Overlay when dropdown is open */}
      {openDropdownMovieId && (
        <div
          className="cinepath-dropdown-backdrop"
          onClick={() => setOpenDropdownMovieId(null)}
          aria-hidden="true"
        />
      )}

      {/* Prerequisite Movie Cards List */}
      <div className={`cinepath-prerequisites-list ${openDropdownMovieId ? 'has-dropdown-open' : ''}`}>
        {prerequisites.map((item, index) => {
          const typeClass =
            item.type === 'essential'
              ? 'type-essential'
              : item.type === 'recommended'
              ? 'type-recommended'
              : 'type-optional';

          const posterUrl = item.posterPath
            ? (item.posterPath.startsWith('http') ? item.posterPath : `${TMDB_POSTER_BASE}${item.posterPath}`)
            : null;

          const isDropdownActive = openDropdownMovieId === item.tmdbId;

          return (
            <div
              key={item.tmdbId}
              className={`cinepath-item-card ${typeClass} ${
                item.isWatched ? 'is-watched' : ''
              } ${isDropdownActive ? 'dropdown-active' : ''}`}
            >
              {/* Order index */}
              <div className="cinepath-order-num">
                {String(index + 1).padStart(2, '0')}
              </div>

              {/* Poster Thumbnail */}
              <Link
                to={`/movie/${item.tmdbId}`}
                className="cinepath-item-poster-link"
                title={item.title || 'Movie Details'}
              >
                {posterUrl ? (
                  <img
                    src={posterUrl}
                    alt={item.title || 'Movie Poster'}
                    className="cinepath-item-poster"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.target.style.display = 'none';
                      if (e.target.nextSibling) {
                        e.target.nextSibling.style.display = 'flex';
                      }
                    }}
                  />
                ) : null}
                <div
                  className="cinepath-poster-placeholder"
                  style={{ display: posterUrl ? 'none' : 'flex' }}
                >
                  <svg
                    width="22"
                    height="22"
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
                  <span className="cinepath-poster-placeholder-text">
                    {item.title ? item.title.slice(0, 8) : 'Movie'}
                  </span>
                </div>
              </Link>

              {/* Movie Info and Spoiler-free Rationale */}
              <div className="cinepath-item-content">
                <div className="cinepath-item-header">
                  <Link to={`/movie/${item.tmdbId}`} className="cinepath-item-title-link">
                    <h3 className="cinepath-item-title">{item.title || 'Prerequisite Movie'}</h3>
                  </Link>
                  <div className="cinepath-item-badges">
                    <span className={`cinepath-type-badge ${typeClass}`}>
                      {item.type ? item.type.toUpperCase() : 'RECOMMENDED'}
                    </span>
                    {(item.relationshipLabel || item.relationship) && (
                      <span className="cinepath-rel-badge">
                        {item.relationshipLabel || item.relationship}
                      </span>
                    )}
                  </div>
                </div>

                <div className="cinepath-item-meta">
                  {item.year && <span>{item.year}</span>}
                  {item.runtime ? <span>• {item.runtime}m</span> : null}
                </div>

                {item.note && (
                  <p className="cinepath-item-note">
                    {item.note}
                  </p>
                )}
              </div>

              {/* Single Cinema Glow Unified Status Dropdown */}
              <div className="cinepath-item-status-col">
                <div className="cinepath-status-dropdown-wrap">
                  <button
                    type="button"
                    className={`cinepath-dropdown-trigger ${item.isWatched ? 'watched' : 'unwatched'}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenDropdownMovieId(openDropdownMovieId === item.tmdbId ? null : item.tmdbId);
                    }}
                    disabled={updatingStatusId === item.tmdbId}
                    title={item.isWatched ? 'Status: Watched (Click to change)' : 'Status: Unwatched (Click to change)'}
                  >
                    <span
                      className="cinepath-dropdown-dot"
                      style={{
                        backgroundColor: item.isWatched ? '#10b981' : '#94a3b8',
                        boxShadow: item.isWatched ? '0 0 8px rgba(16, 185, 129, 0.7)' : 'none',
                      }}
                    />
                    <span className="cinepath-dropdown-label">
                      {updatingStatusId === item.tmdbId
                        ? 'Updating...'
                        : item.isWatched
                        ? 'Watched'
                        : 'Unwatched'}
                    </span>
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="cinepath-dropdown-chevron"
                      style={{
                        transform: openDropdownMovieId === item.tmdbId ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {openDropdownMovieId === item.tmdbId && (
                    <div className="cinepath-dropdown-popover" onClick={(e) => e.stopPropagation()}>
                      {/* Option 1: Watched */}
                      <div
                        className={`cinepath-dropdown-item ${item.isWatched ? 'selected' : ''}`}
                        onClick={() => {
                          const isUnreleased = isMovieUnreleased(item.releaseDate, item.title);
                          if (isUnreleased) {
                            if (onNotification) {
                              onNotification(
                                `"${item.title}" has not been released yet (${formatToDDMMYYYY(item.releaseDate)}). It cannot be marked as Watched prior to release.`,
                                'warning'
                              );
                            }
                            return;
                          }
                          handleStatusSelect(item, 'Watched');
                        }}
                        style={{
                          opacity: isMovieUnreleased(item.releaseDate, item.title) ? 0.35 : 1,
                          cursor: isMovieUnreleased(item.releaseDate, item.title) ? 'not-allowed' : 'pointer',
                        }}
                        title={
                          isMovieUnreleased(item.releaseDate, item.title)
                            ? `Cannot mark as Watched prior to official release (${formatToDDMMYYYY(item.releaseDate)})`
                            : 'Set as Watched'
                        }
                      >
                        <div className="cinepath-dropdown-item-left">
                          <span
                            className="cinepath-dropdown-dot"
                            style={{
                              backgroundColor: '#10b981',
                              boxShadow: '0 0 6px rgba(16, 185, 129, 0.6)',
                            }}
                          />
                          <span>Watched</span>
                        </div>
                        {item.isWatched && (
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

                      {/* Option 2: Unwatched */}
                      <div
                        className={`cinepath-dropdown-item ${!item.isWatched ? 'selected' : ''}`}
                        onClick={() => handleStatusSelect(item, 'Unwatched')}
                        title="Set as Unwatched"
                      >
                        <div className="cinepath-dropdown-item-left">
                          <span
                            className="cinepath-dropdown-dot"
                            style={{
                              backgroundColor: '#94a3b8',
                            }}
                          />
                          <span>Unwatched</span>
                        </div>
                        {!item.isWatched && (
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
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* User Story Progress Bar */}
      <div className="cinepath-progress-card">
        <div className="cinepath-progress-header">
          <div className="cinepath-progress-label-wrap">
            <span className="cinepath-progress-eyebrow">YOUR STORY PROGRESS</span>
            <div className="cinepath-progress-counts">
              <strong>{watchedCount}</strong> of{' '}
              <strong>{totalCount}</strong> recommended movies watched
            </div>
          </div>
          <div className="cinepath-progress-percentage">{progressPercent}%</div>
        </div>

        <div className="cinepath-progress-track">
          <div
            className={`cinepath-progress-fill ${isAllWatched ? 'complete' : ''}`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {isAllWatched && (
          <div className="cinepath-caught-up-banner">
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
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
            <span>You are completely up to date with the storyline for {targetMovie?.title || movieTitle}!</span>
          </div>
        )}
      </div>

      {/* Create Watch Journey CTA */}
      <div className="cinepath-journey-cta-box">
        <div className="cinepath-journey-cta-text">
          <h4>Experience the Complete Narrative Arc</h4>
          <p>
            Create an ordered CineCollection with all recommended prerequisites plus{' '}
            {targetMovie?.title || movieTitle} to track runtime, completion and optimal viewing order.
          </p>
        </div>
        <button
          type="button"
          className="cinepath-create-journey-btn"
          onClick={handleCreateJourney}
          disabled={creatingJourney}
        >
          {creatingJourney ? (
            <>
              <span className="cinepath-btn-spinner" />
              <span>Building Journey...</span>
            </>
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
                <polygon points="12 2 2 7 12 12 22 7 12 2" />
                <polyline points="2 17 12 22 22 17" />
                <polyline points="2 12 12 17 22 12" />
              </svg>
              <span>Create Watch Journey</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
};

export default CinePathWatchGuide;
