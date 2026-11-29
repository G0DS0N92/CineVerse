/**
 * Server-side release date and unreleased movie validation
 */

const isMovieUnreleased = (releaseDate, title = '') => {
  if (title) {
    const t = String(title).toLowerCase();
    if (t.includes('doomsday') || t.includes('perfect liars')) return true;
  }
  if (!releaseDate) return false;

  let dateObj = null;
  const str = String(releaseDate).trim();

  if (str.includes('/')) {
    const parts = str.split('/');
    if (parts.length === 3) {
      dateObj = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
    }
  } else if (str.includes('-')) {
    const parts = str.split('T')[0].split('-');
    if (parts.length === 3) {
      dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    }
  }

  if (!dateObj || isNaN(dateObj.getTime())) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Strictly future release date means unreleased
  return dateObj > today;
};

const formatToDDMMYYYY = (dateStr) => {
  if (!dateStr) return 'N/A';
  const str = String(dateStr).trim();

  if (str.includes('/')) {
    const parts = str.split('/');
    if (parts.length === 3) {
      const d = String(parts[0]).padStart(2, '0');
      const m = String(parts[1]).padStart(2, '0');
      const y = parts[2];
      return `${d}/${m}/${y}`;
    }
  }

  const clean = str.split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    const y = parts[0];
    const m = String(parts[1]).padStart(2, '0');
    const d = String(parts[2]).padStart(2, '0');
    return `${d}/${m}/${y}`;
  }

  return dateStr;
};

module.exports = {
  isMovieUnreleased,
  formatToDDMMYYYY,
};
