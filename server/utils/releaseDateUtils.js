/**
 * Server-side release date and unreleased movie validation
 */

const parseDateObj = (releaseDate, title = '') => {
  if (!releaseDate) {
    if (title) {
      const t = String(title).toLowerCase();
      if (t.includes('doomsday')) return new Date(2026, 11, 17);
      if (t.includes('dune: part three')) return new Date(2026, 11, 15);
      if (t.includes('secret wars')) return new Date(2027, 11, 17);
      if (t.includes('the batman part ii')) return new Date(2027, 9, 1);
      if (t.includes('beyond the spider-verse')) return new Date(2027, 5, 4);
    }
    return null;
  }

  const str = String(releaseDate).trim();

  // Handle DD/MM/YYYY
  if (str.includes('/')) {
    const parts = str.split('/');
    if (parts.length === 3) {
      return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
    }
  }

  // Handle YYYY-MM-DD, YYYY-MM, or ISO strings
  const clean = str.split('T')[0];
  if (clean.includes('-')) {
    const parts = clean.split('-');
    if (parts.length === 3) {
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    }
    if (parts.length === 2) {
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10), 0);
    }
  }

  // Handle 4-digit Year only e.g. "2026"
  if (/^\d{4}$/.test(clean)) {
    return new Date(parseInt(clean, 10), 11, 31);
  }

  return null;
};

const parseDateToYMD = (releaseDate, title = '') => {
  const d = parseDateObj(releaseDate, title);
  if (!d || isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const isMovieUnreleased = (releaseDate, title = '') => {
  const d = parseDateObj(releaseDate, title);
  if (!d || isNaN(d.getTime())) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Strictly future release date means unreleased
  return d > today;
};

const formatToDDMMYYYY = (dateStr, title = '') => {
  if (!dateStr) {
    if (title) {
      const t = String(title).toLowerCase();
      if (t.includes('doomsday')) return '17/12/2026';
      if (t.includes('dune: part three')) return '15/12/2026';
      if (t.includes('secret wars')) return '17/12/2027';
      if (t.includes('the batman part ii')) return '01/10/2027';
      if (t.includes('beyond the spider-verse')) return '04/06/2027';
    }
    return 'TBD';
  }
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
  if (clean.includes('-')) {
    const parts = clean.split('-');
    if (parts.length === 3) {
      const y = parts[0];
      const m = String(parts[1]).padStart(2, '0');
      const d = String(parts[2]).padStart(2, '0');
      return `${d}/${m}/${y}`;
    }
    if (parts.length === 2) {
      const y = parts[0];
      const m = String(parts[1]).padStart(2, '0');
      return `01/${m}/${y}`;
    }
  }

  if (/^\d{4}$/.test(clean)) {
    return `01/01/${clean}`;
  }

  return dateStr;
};

module.exports = {
  parseDateObj,
  parseDateToYMD,
  isMovieUnreleased,
  formatToDDMMYYYY,
};
