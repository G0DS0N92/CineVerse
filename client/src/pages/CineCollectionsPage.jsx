import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getCollections,
  createCollection,
  deleteCollection,
} from '../services/collectionService';
import ConfirmModal from '../components/ConfirmModal';
import Toast from '../components/Toast';
import CollectionCover from '../components/CollectionCover';

const CineCollectionsPage = () => {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Filter and Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'In Progress' | 'Completed'

  // Create Collection Modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createData, setCreateData] = useState({
    title: '',
    description: '',
    coverImage: '',
    isPublic: true,
  });
  const [coverMode, setCoverMode] = useState('upload'); // 'upload' | 'url'
  const [coverImagePreview, setCoverImagePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Handle Cover File Selection with client-side canvas compression to preserve MongoDB storage
  const handleCoverFileChange = (e) => {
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
        setCreateData((prev) => ({ ...prev, coverImage: compressedBase64 }));
        setCoverImagePreview(compressedBase64);
      };
      img.src = uploadEvent.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Delete Collection Modal state
  const [collectionToDelete, setCollectionToDelete] = useState(null);

  // Share Modal state
  const [collectionToShare, setCollectionToShare] = useState(null);
  const [copied, setCopied] = useState(false);

  // Fetch collections
  const loadCollections = async () => {
    try {
      setLoading(true);
      const res = await getCollections();
      if (res && res.success) {
        setCollections(res.data || []);
      }
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to load movie collections.',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    loadCollections();
  }, [isAuthenticated, navigate]);

  // Handle Create Collection submit
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createData.title.trim()) {
      setToast({ message: 'Collection title is required.', type: 'warning' });
      return;
    }

    try {
      setSubmitting(true);
      const res = await createCollection(createData);
      if (res && res.success) {
        setToast({
          message: `Collection "${res.data.title}" created successfully!`,
          type: 'success',
        });
        setIsCreateOpen(false);
        setCreateData({ title: '', description: '', coverImage: '', isPublic: true });
        setCoverImagePreview('');
        setCoverMode('upload');
        navigate(`/collections/${res.data._id}`);
      }
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to create collection.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Delete Collection
  const handleDeleteConfirm = async () => {
    if (!collectionToDelete) return;
    try {
      await deleteCollection(collectionToDelete._id);
      setToast({
        message: `Collection "${collectionToDelete.title}" deleted.`,
        type: 'success',
      });
      setCollections((prev) => prev.filter((c) => c._id !== collectionToDelete._id));
      setCollectionToDelete(null);
    } catch (err) {
      setToast({
        message: err.response?.data?.message || 'Failed to delete collection.',
        type: 'error',
      });
    }
  };

  // Handle Share link copy
  const handleCopyShareLink = (collection) => {
    const shareUrl = `${window.location.origin}/shared/collection/${collection.shareCode}`;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setToast({ message: 'Collection share link copied to clipboard!', type: 'success' });
    setTimeout(() => setCopied(false), 2500);
  };

  // Filter collections
  const filteredCollections = useMemo(() => {
    return collections.filter((c) => {
      const matchesSearch =
        c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.description && c.description.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchesSearch) return false;

      const percent = c.stats?.percentComplete || 0;
      if (statusFilter === 'Completed') return percent === 100;
      if (statusFilter === 'In Progress') return percent < 100 && (c.movies?.length || 0) > 0;
      return true;
    });
  }, [collections, searchQuery, statusFilter]);

  return (
    <div className="collections-page-container">
      {/* Page Header */}
      <div className="collections-header-row">
        <div className="collections-heading-group">
          <div className="collections-title-icon-wrap">
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="12 2 2 7 12 12 22 7 12 2" />
              <polyline points="2 17 12 22 22 17" />
              <polyline points="2 12 12 17 22 12" />
            </svg>
            <h1 className="collections-page-title">My Collections</h1>
          </div>
          <p className="collections-page-subtitle">
            Curate personalized movie sagas, track franchise completion, and orchestrate CinePath watch journeys.
          </p>
        </div>

        <button
          type="button"
          className="collections-create-btn"
          onClick={() => setIsCreateOpen(true)}
        >
          <svg
            width="18"
            height="18"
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
          <span>Create Collection</span>
        </button>
      </div>

      {/* Controls Bar: Search & Status Filters */}
      <div className="collections-controls-bar">
        <div className="collections-search-box">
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
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search collections by title or franchise..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="collections-search-input"
          />
          {searchQuery && (
            <button
              type="button"
              className="collections-clear-search-btn"
              onClick={() => setSearchQuery('')}
            >
              &times;
            </button>
          )}
        </div>

        <div className="collections-status-tabs">
          {['All', 'In Progress', 'Completed'].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`collections-tab-btn ${statusFilter === tab ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Collections Grid */}
      {loading ? (
        <div className="collections-grid-skeleton">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="collection-card-skeleton" />
          ))}
        </div>
      ) : filteredCollections.length === 0 ? (
        <div className="collections-empty-state">
          <div className="collections-empty-icon">
            <svg
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
            </svg>
          </div>
          <h3>
            {searchQuery
              ? 'No matching collections found.'
              : 'You have not created any collections yet.'}
          </h3>
          <p>
            {searchQuery
              ? 'Try adjusting your search criteria or switch filter tabs.'
              : 'Organize entire franchises, build custom movie marathons, or generate CinePath watch journeys directly from any movie details page.'}
          </p>
          {!searchQuery && (
            <button
              type="button"
              className="collections-create-btn"
              onClick={() => setIsCreateOpen(true)}
            >
              <span>Create Your First Collection</span>
            </button>
          )}
        </div>
      ) : (
        <div className="collections-grid">
          {filteredCollections.map((col) => {
            const stats = col.stats || {};
            const totalCount = stats.totalMovies ?? col.movies?.length ?? 0;
            const watchedCount = stats.watchedCount ?? stats.watchedMovies ?? col.movies?.filter((m) => m.status === 'Watched').length ?? 0;
            const percent = stats.completionPercentage ?? stats.percentComplete ?? (totalCount > 0 ? Math.round((watchedCount / totalCount) * 100) : 0);
            const isFinished = percent === 100;

            // Compute remaining display without any NaN
            const remMinutes = Number(stats.remainingRuntimeMinutes ?? stats.remainingMinutes ?? 0) || 0;
            const remHours = Math.floor(remMinutes / 60);
            const remMins = remMinutes % 60;
            const remainingFormatted =
              totalCount === 0 || remMinutes === 0
                ? '0m Remaining'
                : remHours > 0
                ? `${remHours}h ${remMins}m Remaining`
                : `${remMins}m Remaining`;

            return (
              <div key={col._id} className="collection-card">
                {/* Cover Image banner: Custom or 4-movie Instagram collage */}
                <Link to={`/collections/${col._id}`} className="collection-card-cover-link">
                  <div style={{ position: 'relative' }}>
                    <CollectionCover collection={col} />

                    {col.isJourney && (
                      <span className="collection-journey-badge">
                        <svg
                          width="12"
                          height="12"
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
                        <span>CinePath Journey</span>
                      </span>
                    )}

                    <div className="collection-card-meta-pill">
                      <span>{totalCount} {totalCount === 1 ? 'Movie' : 'Movies'}</span>
                    </div>
                  </div>
                </Link>

                {/* Card Body */}
                <div className="collection-card-body">
                  <Link to={`/collections/${col._id}`} className="collection-card-title-link">
                    <h3 className="collection-card-title" title={col.title}>
                      {col.title}
                    </h3>
                  </Link>

                  <div className="collection-card-progress-info">
                    <span className="collection-watched-count">
                      {watchedCount} of {totalCount} movies watched
                    </span>
                    <span className="collection-remaining-text">
                      {remainingFormatted}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="collection-progress-track">
                    <div
                      className={`collection-progress-fill ${isFinished ? 'complete' : ''}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  <div className="collection-progress-footer">
                    <span className="collection-percent-text">
                      {percent}% completed
                    </span>
                    <div className="collection-card-actions">
                      <button
                        type="button"
                        className="collection-action-icon-btn"
                        onClick={() => {
                          setCollectionToShare(col);
                          handleCopyShareLink(col);
                        }}
                        title="Share collection link"
                      >
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <circle cx="18" cy="5" r="3" />
                          <circle cx="6" cy="12" r="3" />
                          <circle cx="18" cy="19" r="3" />
                          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                        </svg>
                      </button>

                      <button
                        type="button"
                        className="collection-action-icon-btn delete"
                        onClick={() => setCollectionToDelete(col)}
                        title="Delete collection"
                      >
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Collection Modal */}
      {isCreateOpen && (
        <div className="modal-overlay" onClick={() => setIsCreateOpen(false)}>
          <div className="collection-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="collection-modal-header">
              <div className="collection-modal-title-wrap">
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
                  <polygon points="12 2 2 7 12 12 22 7 12 2" />
                  <polyline points="2 17 12 22 22 17" />
                  <polyline points="2 12 12 17 22 12" />
                </svg>
                <h3>Create New Collection</h3>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsCreateOpen(false)}
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="collection-modal-form">
              <div className="form-group">
                <label htmlFor="collection-title">Collection Title *</label>
                <input
                  id="collection-title"
                  type="text"
                  placeholder="e.g. Marvel Cinematic Universe, Christopher Nolan, Harry Potter"
                  value={createData.title}
                  onChange={(e) => setCreateData({ ...createData, title: e.target.value })}
                  className="form-control"
                  required
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label htmlFor="collection-desc">Description (Optional)</label>
                <textarea
                  id="collection-desc"
                  placeholder="Describe your movie saga, viewing goals, or franchise lore..."
                  value={createData.description}
                  onChange={(e) => setCreateData({ ...createData, description: e.target.value })}
                  className="form-control"
                  rows={3}
                />
              </div>

              <div className="form-group">
                <label>Cover Picture (Optional)</label>
                <div className="cover-upload-tabs">
                  <button
                    type="button"
                    className={`cover-tab-btn ${coverMode === 'upload' ? 'active' : ''}`}
                    onClick={() => setCoverMode('upload')}
                  >
                    Upload Custom Image
                  </button>
                  <button
                    type="button"
                    className={`cover-tab-btn ${coverMode === 'url' ? 'active' : ''}`}
                    onClick={() => setCoverMode('url')}
                  >
                    Image URL
                  </button>
                </div>

                {coverMode === 'upload' ? (
                  <div className="cover-file-dropzone">
                    {coverImagePreview ? (
                      <div className="cover-preview-box">
                        <img src={coverImagePreview} alt="Cover Preview" className="cover-preview-img" />
                        <button
                          type="button"
                          className="cover-remove-btn"
                          onClick={() => {
                            setCreateData({ ...createData, coverImage: '' });
                            setCoverImagePreview('');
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
                          onChange={handleCoverFileChange}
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
                      id="collection-cover"
                      type="url"
                      placeholder="https://example.com/cover.jpg"
                      value={createData.coverImage}
                      onChange={(e) => {
                        setCreateData({ ...createData, coverImage: e.target.value });
                        setCoverImagePreview(e.target.value);
                      }}
                      className="form-control"
                    />
                    {createData.coverImage && (
                      <div className="cover-preview-box" style={{ marginTop: '10px' }}>
                        <img src={createData.coverImage} alt="Cover Preview" className="cover-preview-img" />
                        <button
                          type="button"
                          className="cover-remove-btn"
                          onClick={() => {
                            setCreateData({ ...createData, coverImage: '' });
                            setCoverImagePreview('');
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <span className="form-help-text">
                  Leave blank to automatically display a 4-movie collage of your added movies (like Instagram).
                </span>
              </div>

              <div className="form-group-toggle">
                <label className="toggle-label">
                  <input
                    type="checkbox"
                    checked={createData.isPublic}
                    onChange={(e) => setCreateData({ ...createData, isPublic: e.target.checked })}
                  />
                  <span>Allow Public Sharing (Generates a shareable CineVerse link)</span>
                </label>
              </div>

              <div className="modal-actions-row">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setIsCreateOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary create-collection-submit-btn"
                  disabled={submitting}
                >
                  {submitting ? 'Creating...' : 'Create Collection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {collectionToDelete && (
        <ConfirmModal
          isOpen={!!collectionToDelete}
          title={`Delete "${collectionToDelete.title}"?`}
          message="Are you sure you want to delete this collection? This action cannot be undone and will remove all custom movie ordering in this collection."
          confirmText="Delete Collection"
          cancelText="Keep Collection"
          badgeText="Collection Removal"
          variant="danger"
          onConfirm={handleDeleteConfirm}
          onCancel={() => setCollectionToDelete(null)}
        />
      )}

      {/* Share Modal */}
      {collectionToShare && (
        <div className="modal-overlay" onClick={() => setCollectionToShare(null)}>
          <div className="collection-modal-content share" onClick={(e) => e.stopPropagation()}>
            <div className="collection-modal-header">
              <h3>Share Collection</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setCollectionToShare(null)}
              >
                &times;
              </button>
            </div>
            <div className="share-modal-body">
              <p>Share your curated movie journey with friends or community members:</p>
              <div className="share-url-box">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/shared/collection/${collectionToShare.shareCode}`}
                  className="share-url-input"
                />
                <button
                  type="button"
                  className="share-copy-btn"
                  onClick={() => handleCopyShareLink(collectionToShare)}
                >
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};

export default CineCollectionsPage;
