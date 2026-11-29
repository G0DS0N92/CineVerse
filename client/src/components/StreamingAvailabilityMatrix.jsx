import React, { useState, useRef, useEffect, useMemo } from 'react';
import StreamingProviderBadge, {
  renderOfficialLogo,
  getProviderRedirectUrl,
} from './StreamingProviderBadge';

const PRIMARY_REGIONS = [
  { code: 'IN', name: 'India', short: 'IN' },
  { code: 'US', name: 'United States', short: 'US' },
  { code: 'GB', name: 'United Kingdom', short: 'UK' },
  { code: 'CA', name: 'Canada', short: 'CA' },
  { code: 'AU', name: 'Australia', short: 'AU' },
  { code: 'DE', name: 'Germany', short: 'DE' },
  { code: 'FR', name: 'France', short: 'FR' },
  { code: 'JP', name: 'Japan', short: 'JP' },
];

const ALL_REGIONS = [
  ...PRIMARY_REGIONS,
  { code: 'BR', name: 'Brazil', short: 'BR' },
  { code: 'ES', name: 'Spain', short: 'ES' },
  { code: 'IT', name: 'Italy', short: 'IT' },
  { code: 'KR', name: 'South Korea', short: 'KR' },
  { code: 'MX', name: 'Mexico', short: 'MX' },
  { code: 'NL', name: 'Netherlands', short: 'NL' },
  { code: 'SE', name: 'Sweden', short: 'SE' },
  { code: 'NZ', name: 'New Zealand', short: 'NZ' },
];

const MAJOR_PLATFORMS = [
  { id: 'netflix', name: 'Netflix', keywords: ['netflix'] },
  { id: 'prime', name: 'Amazon Prime', keywords: ['amazon', 'prime video'] },
  { id: 'disney', name: 'Disney+ / Hotstar', keywords: ['disney', 'hotstar'] },
  { id: 'apple', name: 'Apple TV / Apple TV+', keywords: ['apple'] },
  { id: 'max', name: 'Max (HBO)', keywords: ['max', 'hbo'] },
  { id: 'google', name: 'Google TV / YouTube', keywords: ['google play', 'youtube'] },
  { id: 'regional', name: 'JioCinema / Zee5 / Local', keywords: ['jiocinema', 'zee5', 'sonyliv', 'paramount', 'peacock'] },
];

const StreamingAvailabilityMatrix = ({
  watchProviders = {},
  movieTitle = '',
  releaseDate = '',
  isLoading = false,
  onSetReminder,
  defaultCountry = 'IN',
}) => {
  const [selectedCountry, setSelectedCountry] = useState(defaultCountry);
  const [activeView, setActiveView] = useState('cards'); // 'cards' | 'matrix'
  const [activeCategory, setActiveCategory] = useState('all'); // 'all' | 'flatrate' | 'rent' | 'buy' | 'free'
  const [searchQuery, setSearchQuery] = useState('');
  const [regionDropdownOpen, setRegionDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Sync defaultCountry if provided
  useEffect(() => {
    if (defaultCountry && (!watchProviders[selectedCountry] && watchProviders[defaultCountry])) {
      setSelectedCountry(defaultCountry);
    }
  }, [defaultCountry, watchProviders]);

  // Handle outside click for dropdown
  useEffect(() => {
    if (!regionDropdownOpen) return;
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setRegionDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [regionDropdownOpen]);

  // Provider data for current country
  const currentData = watchProviders[selectedCountry] || null;

  // Flattened lists with category tags
  const categorizedProviders = useMemo(() => {
    if (!currentData) return { all: [], flatrate: [], rent: [], buy: [], free: [] };

    const flatrate = (currentData.flatrate || []).map((p) => ({ ...p, category: 'flatrate', tier: 'Stream (Subscription)' }));
    const free = [
      ...(currentData.free || []).map((p) => ({ ...p, category: 'free', tier: 'Free Access' })),
      ...(currentData.ads || []).map((p) => ({ ...p, category: 'free', tier: 'Free with Ads' })),
    ];
    const rent = (currentData.rent || []).map((p) => ({ ...p, category: 'rent', tier: 'Rent Digital' }));
    const buy = (currentData.buy || []).map((p) => ({ ...p, category: 'buy', tier: 'Buy Digital' }));

    // Combined unique providers for 'all' tab
    const all = [...flatrate, ...free, ...rent, ...buy];

    return { all, flatrate, rent, buy, free };
  }, [currentData]);

  // Filtered providers based on active category & search query
  const displayedProviders = useMemo(() => {
    const list = categorizedProviders[activeCategory] || categorizedProviders.all;
    if (!searchQuery.trim()) return list;

    const q = searchQuery.toLowerCase().trim();
    return list.filter((p) => (p.provider_name || '').toLowerCase().includes(q));
  }, [categorizedProviders, activeCategory, searchQuery]);

  // Matrix lookup helper: for a given platform and country, returns availability status
  const getMatrixStatus = (platform, countryCode) => {
    const countryData = watchProviders[countryCode];
    if (!countryData) return { type: 'none', label: 'Unavailable' };

    const matchesKeyword = (name) => {
      const lower = (name || '').toLowerCase();
      return platform.keywords.some((kw) => lower.includes(kw));
    };

    // Check flatrate
    const streamMatch = (countryData.flatrate || []).find((p) => matchesKeyword(p.provider_name));
    if (streamMatch) {
      return {
        type: 'stream',
        label: 'Stream',
        provider: streamMatch,
        link: getProviderRedirectUrl(streamMatch.provider_name, movieTitle, countryCode, countryData.link),
      };
    }

    // Check free / ads
    const freeMatch = [...(countryData.free || []), ...(countryData.ads || [])].find((p) => matchesKeyword(p.provider_name));
    if (freeMatch) {
      return {
        type: 'free',
        label: 'Free',
        provider: freeMatch,
        link: getProviderRedirectUrl(freeMatch.provider_name, movieTitle, countryCode, countryData.link),
      };
    }

    // Check rent / buy
    const rentMatch = (countryData.rent || []).find((p) => matchesKeyword(p.provider_name));
    const buyMatch = (countryData.buy || []).find((p) => matchesKeyword(p.provider_name));
    if (rentMatch || buyMatch) {
      const match = rentMatch || buyMatch;
      return {
        type: 'rent',
        label: rentMatch ? 'Rent' : 'Buy',
        provider: match,
        link: getProviderRedirectUrl(match.provider_name, movieTitle, countryCode, countryData.link),
      };
    }

    return { type: 'none', label: 'Not on service' };
  };

  const totalAvailableCount = categorizedProviders.all.length;

  return (
    <div
      id="where-to-watch-section"
      style={{
        marginTop: '36px',
        background: 'linear-gradient(160deg, #101726 0%, #0a0d14 100%)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid rgba(var(--accent-rgb), 0.28)',
        boxShadow: '0 12px 36px rgba(0, 0, 0, 0.45), 0 0 24px rgba(var(--accent-rgb), 0.08)',
        padding: '28px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Background Ambient Flare */}
      <div
        style={{
          position: 'absolute',
          top: '-80px',
          right: '-80px',
          width: '260px',
          height: '260px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(var(--accent-rgb), 0.12) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Header & Controls Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '20px',
          marginBottom: '24px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
          paddingBottom: '20px',
        }}
      >
        {/* Left: Title & Live Signal */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'rgba(var(--accent-rgb), 0.18)',
                border: '1px solid rgba(var(--accent-rgb), 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-primary)',
                boxShadow: '0 0 12px rgba(var(--accent-rgb), 0.25)',
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="15" rx="2" ry="2" />
                <polyline points="17 2 12 7 7 2" />
              </svg>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ fontSize: '1.45rem', fontWeight: 800, margin: 0, color: 'var(--text-main)', letterSpacing: '-0.3px' }}>
                Where to Watch
              </h2>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '3px 9px',
                  borderRadius: '20px',
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  color: '#10b981',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  letterSpacing: '0.3px',
                }}
                title="Live Streaming Data Active"
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: '#10b981',
                    boxShadow: '0 0 6px #10b981',
                  }}
                />
                Live Matrix
              </span>
            </div>
          </div>

          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Real-time streaming availability, digital rentals, and global market comparison for "{movieTitle}".
          </p>
        </div>

        {/* Right: View Mode Toggle Pill (Cards vs Global Matrix) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              display: 'flex',
              background: 'rgba(15, 23, 42, 0.8)',
              padding: '4px',
              borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              boxShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.5)',
            }}
          >
            <button
              type="button"
              onClick={() => setActiveView('cards')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '8px',
                border: 'none',
                background: activeView === 'cards' ? 'var(--accent-primary)' : 'transparent',
                color: activeView === 'cards' ? '#ffffff' : 'var(--text-muted)',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              title="Detailed Service Cards"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
              </svg>
              <span>Service Cards</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('matrix')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '8px',
                border: 'none',
                background: activeView === 'matrix' ? 'var(--accent-primary)' : 'transparent',
                color: activeView === 'matrix' ? '#ffffff' : 'var(--text-muted)',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              title="Global Multi-Region Availability Matrix"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
              <span>Global Matrix</span>
            </button>
          </div>
        </div>
      </div>

      {/* Region Selector Strip (Quick Country Pills + Dropdown) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          marginBottom: '22px',
        }}
      >
        {/* Fast Country Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Region:
          </span>

          {PRIMARY_REGIONS.map((region) => {
            const isSelected = selectedCountry === region.code;
            const hasData = !!watchProviders[region.code];

            return (
              <button
                key={region.code}
                type="button"
                onClick={() => setSelectedCountry(region.code)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '5px 12px',
                  borderRadius: '20px',
                  fontSize: '0.82rem',
                  fontWeight: isSelected ? 800 : 600,
                  border: isSelected
                    ? '1.5px solid var(--accent-primary)'
                    : '1px solid rgba(255, 255, 255, 0.1)',
                  background: isSelected
                    ? 'linear-gradient(135deg, rgba(var(--accent-rgb), 0.25), rgba(var(--accent-rgb), 0.08))'
                    : 'rgba(255, 255, 255, 0.03)',
                  color: isSelected ? '#ffffff' : 'var(--text-muted)',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: isSelected ? '0 0 12px rgba(var(--accent-rgb), 0.3)' : 'none',
                }}
                title={`${region.name} (${region.code})`}
              >
                <span>{region.short}</span>
                <span style={{ fontSize: '0.74rem', opacity: 0.85 }}>{region.name}</span>
                {hasData && (
                  <span
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: '#10b981',
                      boxShadow: '0 0 4px #10b981',
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* More Regions Dropdown */}
        <div style={{ position: 'relative' }} ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setRegionDropdownOpen((prev) => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              background: regionDropdownOpen ? 'rgba(20, 28, 44, 0.98)' : 'rgba(14, 20, 32, 0.95)',
              border: regionDropdownOpen ? '1px solid var(--accent-primary)' : '1px solid rgba(var(--accent-rgb), 0.35)',
              borderRadius: '8px',
              color: '#ffffff',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <span>More Countries</span>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              style={{
                transform: regionDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.2s ease',
              }}
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {regionDropdownOpen && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                right: 0,
                minWidth: '240px',
                background: 'linear-gradient(145deg, #131a28 0%, #0a0e17 100%)',
                border: '1px solid rgba(var(--accent-rgb), 0.45)',
                borderRadius: '10px',
                boxShadow: '0 16px 36px rgba(0, 0, 0, 0.85), 0 0 20px rgba(var(--accent-rgb), 0.2)',
                padding: '6px',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
                zIndex: 300,
                maxHeight: '280px',
                overflowY: 'auto',
                backdropFilter: 'blur(16px)',
              }}
            >
              {ALL_REGIONS.map((r) => {
                const isSelected = selectedCountry === r.code;
                const hasData = !!watchProviders[r.code];

                return (
                  <div
                    key={r.code}
                    onClick={() => {
                      setSelectedCountry(r.code);
                      setRegionDropdownOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      fontSize: '0.84rem',
                      fontWeight: isSelected ? 700 : 500,
                      color: isSelected ? '#ffffff' : '#cbd5e1',
                      background: isSelected ? 'rgba(var(--accent-rgb), 0.2)' : 'transparent',
                      cursor: 'pointer',
                      border: isSelected ? '1px solid rgba(var(--accent-rgb), 0.4)' : '1px solid transparent',
                    }}
                  >
                    <span>{r.name} ({r.code})</span>
                    {hasData && (
                      <span style={{ fontSize: '0.7rem', color: '#10b981', background: 'rgba(16, 185, 129, 0.12)', padding: '2px 6px', borderRadius: '4px' }}>
                        Available
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <div style={{ display: 'inline-block', width: '28px', height: '28px', border: '3px solid rgba(var(--accent-rgb), 0.2)', borderTopColor: 'var(--accent-primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', marginBottom: '12px' }} />
          <div>Checking live streaming availability matrix...</div>
        </div>
      ) : activeView === 'matrix' ? (
        /* ========================================================
           MODE B: GLOBAL MULTI-REGION AVAILABILITY MATRIX
           ======================================================== */
        <div style={{ marginTop: '10px' }}>
          <div style={{ overflowX: 'auto', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '12px', background: 'rgba(10, 14, 22, 0.6)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '700px' }}>
              <thead>
                <tr style={{ background: 'rgba(255, 255, 255, 0.04)', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
                  <th style={{ padding: '14px 16px', fontSize: '0.82rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--text-muted)' }}>
                    Platform / Service
                  </th>
                  {PRIMARY_REGIONS.slice(0, 6).map((reg) => (
                    <th
                      key={reg.code}
                      onClick={() => setSelectedCountry(reg.code)}
                      style={{
                        padding: '14px 14px',
                        fontSize: '0.82rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.6px',
                        color: selectedCountry === reg.code ? 'var(--accent-primary)' : 'var(--text-main)',
                        cursor: 'pointer',
                        textAlign: 'center',
                        background: selectedCountry === reg.code ? 'rgba(var(--accent-rgb), 0.12)' : 'transparent',
                        borderLeft: '1px solid rgba(255, 255, 255, 0.05)',
                        transition: 'background 0.15s ease',
                      }}
                      title={`Click to focus on ${reg.name}`}
                    >
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <span>{reg.short}</span>
                        {selectedCountry === reg.code && (
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: 'var(--accent-primary)' }} />
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MAJOR_PLATFORMS.map((platform, idx) => (
                  <tr
                    key={platform.id}
                    style={{
                      borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                      background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.015)' : 'transparent',
                      transition: 'background 0.15s ease',
                    }}
                  >
                    {/* Platform Title */}
                    <td style={{ padding: '14px 16px', fontWeight: 700, fontSize: '0.9rem', color: '#ffffff' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {renderOfficialLogo(platform.name, null)}
                        <span>{platform.name}</span>
                      </div>
                    </td>

                    {/* Regional Matrix Cells */}
                    {PRIMARY_REGIONS.slice(0, 6).map((reg) => {
                      const status = getMatrixStatus(platform, reg.code);
                      const isCurrent = selectedCountry === reg.code;

                      return (
                        <td
                          key={reg.code}
                          style={{
                            padding: '12px 10px',
                            textAlign: 'center',
                            borderLeft: '1px solid rgba(255, 255, 255, 0.05)',
                            background: isCurrent ? 'rgba(var(--accent-rgb), 0.04)' : 'transparent',
                          }}
                        >
                          {status.type === 'stream' ? (
                            <a
                              href={status.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '4px 10px',
                                borderRadius: '16px',
                                background: 'rgba(16, 185, 129, 0.16)',
                                border: '1px solid rgba(16, 185, 129, 0.4)',
                                color: '#34d399',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                textDecoration: 'none',
                                transition: 'all 0.15s ease',
                              }}
                              title={`Watch on ${platform.name} in ${reg.name}`}
                            >
                              <span>Stream</span>
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <line x1="7" y1="17" x2="17" y2="7" />
                                <polyline points="7 7 17 7 17 17" />
                              </svg>
                            </a>
                          ) : status.type === 'free' ? (
                            <a
                              href={status.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '4px 10px',
                                borderRadius: '16px',
                                background: 'rgba(56, 189, 248, 0.16)',
                                border: '1px solid rgba(56, 189, 248, 0.4)',
                                color: '#38bdf8',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                textDecoration: 'none',
                              }}
                              title={`Free on ${platform.name} in ${reg.name}`}
                            >
                              <span>Free</span>
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <line x1="7" y1="17" x2="17" y2="7" />
                                <polyline points="7 7 17 7 17 17" />
                              </svg>
                            </a>
                          ) : status.type === 'rent' ? (
                            <a
                              href={status.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '4px 10px',
                                borderRadius: '16px',
                                background: 'rgba(234, 179, 8, 0.14)',
                                border: '1px solid rgba(234, 179, 8, 0.35)',
                                color: '#facc15',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                textDecoration: 'none',
                              }}
                              title={`Rent or Buy on ${platform.name} in ${reg.name}`}
                            >
                              <span>{status.label}</span>
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <line x1="7" y1="17" x2="17" y2="7" />
                                <polyline points="7 7 17 7 17 17" />
                              </svg>
                            </a>
                          ) : (
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)', opacity: 0.6 }}>
                              &mdash;
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ marginTop: '12px', fontSize: '0.78rem', color: 'var(--text-dim)', textAlign: 'right' }}>
            Click any active badge above to launch directly on that service in that region.
          </div>
        </div>
      ) : (
        /* ========================================================
           MODE A: DETAILED PROVIDER SERVICE CARDS
           ======================================================== */
        <div>
          {/* Category Tabs & Search Bar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '14px',
              marginBottom: '20px',
            }}
          >
            {/* Category Tabs */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {[
                { id: 'all', label: 'All Options', count: categorizedProviders.all.length },
                { id: 'flatrate', label: 'Streaming', count: categorizedProviders.flatrate.length },
                { id: 'rent', label: 'Rent', count: categorizedProviders.rent.length },
                { id: 'buy', label: 'Buy', count: categorizedProviders.buy.length },
                { id: 'free', label: 'Free / Ads', count: categorizedProviders.free.length },
              ].map((tab) => {
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '7px 14px',
                      borderRadius: '8px',
                      border: isActive
                        ? '1px solid var(--accent-primary)'
                        : '1px solid rgba(255, 255, 255, 0.08)',
                      background: isActive
                        ? 'linear-gradient(135deg, rgba(var(--accent-rgb), 0.22), rgba(var(--accent-rgb), 0.08))'
                        : 'rgba(255, 255, 255, 0.03)',
                      color: isActive ? '#ffffff' : 'var(--text-muted)',
                      fontSize: '0.82rem',
                      fontWeight: isActive ? 700 : 500,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <span>{tab.label}</span>
                    <span
                      style={{
                        padding: '1px 6px',
                        borderRadius: '10px',
                        background: isActive ? 'var(--accent-primary)' : 'rgba(255, 255, 255, 0.1)',
                        color: '#ffffff',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                      }}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Provider Search Filter */}
            {totalAvailableCount > 4 && (
              <div style={{ position: 'relative', width: '220px' }}>
                <input
                  type="text"
                  placeholder="Filter service..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '7px 12px 7px 32px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    background: 'rgba(15, 21, 33, 0.85)',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    outline: 'none',
                  }}
                />
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="var(--text-dim)"
                  strokeWidth="2.2"
                  style={{ position: 'absolute', left: '10px', top: '9px' }}
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>
            )}
          </div>

          {/* Cards Grid or Theatrical / OTT Pending Radar */}
          {displayedProviders.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '14px' }}>
              {displayedProviders.map((provider) => (
                <StreamingProviderBadge
                  key={`${provider.category}-${provider.provider_id}`}
                  provider={provider}
                  movieTitle={movieTitle}
                  categoryType={provider.category}
                  countryCode={selectedCountry}
                  justWatchLink={currentData?.link}
                />
              ))}
            </div>
          ) : (
            /* ========================================================
               CINEMA OTT RELEASE RADAR (NO STREAM / THEATRICAL RUN)
               ======================================================== */
            <div
              style={{
                padding: '36px 24px',
                textAlign: 'center',
                background: 'linear-gradient(145deg, rgba(20, 28, 44, 0.6) 0%, rgba(10, 14, 22, 0.85) 100%)',
                borderRadius: '14px',
                border: '1px dashed rgba(var(--accent-rgb), 0.35)',
                boxShadow: 'inset 0 0 24px rgba(0, 0, 0, 0.5)',
              }}
            >
              {/* Radar Icon */}
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  background: 'rgba(var(--accent-rgb), 0.15)',
                  border: '1.5px solid rgba(var(--accent-rgb), 0.45)',
                  color: 'var(--accent-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px',
                  boxShadow: '0 0 16px rgba(var(--accent-rgb), 0.25)',
                }}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a10 10 0 0 1 10 10" />
                  <path d="M12 6a6 6 0 0 1 6 6" />
                  <path d="M12 10a2 2 0 0 1 2 2" />
                  <line x1="12" y1="12" x2="21" y2="12" />
                  <circle cx="12" cy="12" r="10" strokeDasharray="3 3" opacity="0.4" />
                </svg>
              </div>

              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 8px', color: '#ffffff' }}>
                Theatrical Window • Digital Streaming Pending
              </h3>

              <p style={{ margin: '0 auto 18px', maxWidth: '540px', color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.6 }}>
                "{movieTitle}" is not yet streaming in {ALL_REGIONS.find((r) => r.code === selectedCountry)?.name || selectedCountry}. Most studio releases arrive on digital and streaming platforms 45 to 90 days after theatrical premiere.
              </p>

              {/* Action: Switch to US/Worldwide or Set Streaming Alert */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
                {watchProviders.US && selectedCountry !== 'US' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCountry('US')}
                    className="btn btn-secondary"
                    style={{ padding: '8px 18px', fontSize: '0.86rem' }}
                  >
                    Check United States Catalog
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveView('matrix')}
                  className="btn btn-secondary"
                  style={{ padding: '8px 18px', fontSize: '0.86rem' }}
                >
                  View Global Matrix
                </button>

                {onSetReminder && (
                  <button
                    type="button"
                    onClick={onSetReminder}
                    className="btn btn-primary"
                    style={{ padding: '8px 20px', fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>
                    <span>Set Streaming Release Alert</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Footer Attribution & Live Status */}
      <div
        style={{
          marginTop: '22px',
          paddingTop: '16px',
          borderTop: '1px solid rgba(255, 255, 255, 0.06)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', color: 'var(--text-dim)' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
          <span>Availability updates dynamically based on regional distribution contracts.</span>
        </div>

        {currentData?.link && (
          <a
            href={currentData.link}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              fontSize: '0.8rem',
              color: 'var(--accent-primary)',
              textDecoration: 'none',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <span>Verified by JustWatch</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="7" y1="17" x2="17" y2="7" />
              <polyline points="7 7 17 7 17 17" />
            </svg>
          </a>
        )}
      </div>
    </div>
  );
};

export default StreamingAvailabilityMatrix;
