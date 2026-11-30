import React, { useState, useEffect } from 'react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const CustomDatePicker = ({ selectedDate, onDateSelect, minDate }) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Compute effective minimum date (premiere date or today, whichever is later)
  const effectiveMinDate = (() => {
    if (!minDate) return today;
    const clean = String(minDate).split('T')[0];
    if (clean.includes('-')) {
      const parts = clean.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        if (!isNaN(d.getTime())) return d > today ? d : today;
      }
    }
    const parsed = new Date(minDate);
    parsed.setHours(0, 0, 0, 0);
    return !isNaN(parsed.getTime()) && parsed > today ? parsed : today;
  })();

  const isFuturePremiere = effectiveMinDate > today;

  // Format date helper: YYYY-MM-DD
  const formatYMD = (year, month, day) => {
    const m = String(month + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${year}-${m}-${d}`;
  };

  // Parse initial date supporting YYYY-MM-DD and DD/MM/YYYY
  const parseSelected = () => {
    if (!selectedDate) return effectiveMinDate;
    if (typeof selectedDate === 'string' && selectedDate.includes('/')) {
      const parts = selectedDate.split('/');
      if (parts.length === 3) {
        const [d, m, y] = parts;
        const parsed = new Date(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T00:00:00`);
        if (!isNaN(parsed.getTime())) return parsed >= effectiveMinDate ? parsed : effectiveMinDate;
      }
    }
    const clean = String(selectedDate).split('T')[0];
    const parsed = new Date(`${clean}T00:00:00`);
    if (!isNaN(parsed.getTime())) {
      return parsed >= effectiveMinDate ? parsed : effectiveMinDate;
    }
    return effectiveMinDate;
  };

  const initial = parseSelected();
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());

  useEffect(() => {
    const cur = parseSelected();
    setViewYear(cur.getFullYear());
    setViewMonth(cur.getMonth());
  }, [selectedDate, minDate]);

  // Navigate to previous month (disabled if already at or before effectiveMinDate)
  const canGoPrev =
    viewYear > effectiveMinDate.getFullYear() ||
    (viewYear === effectiveMinDate.getFullYear() && viewMonth > effectiveMinDate.getMonth());

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((prev) => prev - 1);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  // Navigate to next month
  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((prev) => prev + 1);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  // Preset handlers for standard or future premiere movies
  const handlePreset1 = () => {
    if (isFuturePremiere) {
      // Premiere Day
      onDateSelect(formatYMD(effectiveMinDate.getFullYear(), effectiveMinDate.getMonth(), effectiveMinDate.getDate()));
      setViewYear(effectiveMinDate.getFullYear());
      setViewMonth(effectiveMinDate.getMonth());
    } else {
      // Today
      const now = new Date();
      onDateSelect(formatYMD(now.getFullYear(), now.getMonth(), now.getDate()));
      setViewYear(now.getFullYear());
      setViewMonth(now.getMonth());
    }
  };

  const handlePreset2 = () => {
    if (isFuturePremiere) {
      // Opening Weekend: First Saturday on or after premiere
      const sat = new Date(effectiveMinDate);
      const dayOfWeek = sat.getDay();
      const diff = (6 - dayOfWeek + 7) % 7;
      sat.setDate(sat.getDate() + diff);
      onDateSelect(formatYMD(sat.getFullYear(), sat.getMonth(), sat.getDate()));
      setViewYear(sat.getFullYear());
      setViewMonth(sat.getMonth());
    } else {
      // Tomorrow
      const tmrw = new Date();
      tmrw.setDate(tmrw.getDate() + 1);
      onDateSelect(formatYMD(tmrw.getFullYear(), tmrw.getMonth(), tmrw.getDate()));
      setViewYear(tmrw.getFullYear());
      setViewMonth(tmrw.getMonth());
    }
  };

  const handlePreset3 = () => {
    if (isFuturePremiere) {
      // +1 Week after premiere
      const nextWeek = new Date(effectiveMinDate);
      nextWeek.setDate(nextWeek.getDate() + 7);
      onDateSelect(formatYMD(nextWeek.getFullYear(), nextWeek.getMonth(), nextWeek.getDate()));
      setViewYear(nextWeek.getFullYear());
      setViewMonth(nextWeek.getMonth());
    } else {
      // Upcoming Weekend
      const sat = new Date();
      const dayOfWeek = sat.getDay();
      const daysUntilSaturday = (6 - dayOfWeek + 7) % 7 || 7;
      sat.setDate(sat.getDate() + daysUntilSaturday);
      onDateSelect(formatYMD(sat.getFullYear(), sat.getMonth(), sat.getDate()));
      setViewYear(sat.getFullYear());
      setViewMonth(sat.getMonth());
    }
  };

  // Calendar calculations
  const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay();
  const daysInCurrentMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const days = [];
  // Empty padding slots for days before the 1st
  for (let i = 0; i < firstDayIndex; i++) {
    days.push({ day: null });
  }
  // Days of the month
  for (let d = 1; d <= daysInCurrentMonth; d++) {
    const thisDate = new Date(viewYear, viewMonth, d);
    thisDate.setHours(0, 0, 0, 0);

    const isPast = thisDate < effectiveMinDate;
    const isToday = thisDate.getTime() === today.getTime();
    const dateStr = formatYMD(viewYear, viewMonth, d);
    const isSelected = (() => {
      if (!selectedDate) return false;
      if (selectedDate === dateStr) return true;
      if (typeof selectedDate === 'string' && selectedDate.includes('/')) {
        const parts = selectedDate.split('/');
        if (parts.length === 3) {
          const formatted = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
          return formatted === dateStr;
        }
      }
      return false;
    })();

    days.push({
      day: d,
      dateStr,
      isPast,
      isToday,
      isSelected,
    });
  }

  return (
    <div className="custom-calendar-widget">
      {/* Calendar Header */}
      <div className="calendar-header">
        <div className="calendar-month-title">
          <span>{MONTH_NAMES[viewMonth]}</span>
          <span className="calendar-year-badge">{viewYear}</span>
        </div>

        <div className="calendar-nav-buttons">
          <button
            type="button"
            className="calendar-nav-btn"
            onClick={handlePrevMonth}
            disabled={!canGoPrev}
            style={{
              opacity: canGoPrev ? 1 : 0.25,
              cursor: canGoPrev ? 'pointer' : 'not-allowed',
            }}
            title={canGoPrev ? 'Previous Month' : 'Dates before release are disabled'}
          >
            &#8249;
          </button>
          <button
            type="button"
            className="calendar-nav-btn"
            onClick={handleNextMonth}
            title="Next Month"
          >
            &#8250;
          </button>
        </div>
      </div>

      {/* Weekdays Row */}
      <div className="calendar-weekdays-grid">
        {WEEKDAYS.map((w) => (
          <div key={w} className="calendar-weekday-cell">
            {w}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="calendar-days-grid">
        {days.map((item, index) => {
          if (!item.day) {
            return <div key={`empty-${index}`} className="calendar-day-empty" />;
          }

          return (
            <button
              key={item.dateStr}
              type="button"
              className={`calendar-day-btn ${item.isSelected ? 'selected' : ''} ${
                item.isToday ? 'today' : ''
              } ${item.isPast ? 'disabled' : ''}`}
              disabled={item.isPast}
              onClick={() => onDateSelect(item.dateStr)}
              title={item.isPast ? 'Cannot schedule before release date' : item.dateStr}
            >
              <span>{item.day}</span>
              {item.isToday && !item.isSelected && <span className="today-dot" />}
            </button>
          );
        })}
      </div>

      {/* Quick Presets */}
      <div className="calendar-quick-presets">
        <button type="button" className="preset-pill" onClick={handlePreset1}>
          {isFuturePremiere ? 'Premiere' : 'Today'}
        </button>
        <button type="button" className="preset-pill" onClick={handlePreset2}>
          {isFuturePremiere ? 'Opening Weekend' : 'Tomorrow'}
        </button>
        <button type="button" className="preset-pill" onClick={handlePreset3}>
          {isFuturePremiere ? '+1 Week' : 'Weekend'}
        </button>
      </div>
    </div>
  );
};

export default CustomDatePicker;
