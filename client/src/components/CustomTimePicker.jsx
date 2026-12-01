import React, { useState, useRef, useEffect } from 'react';

const HOURS_12 = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const MINUTES_ALL = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const QUICK_TIMES = [
  { label: '6:00 PM', value: '18:00' },
  { label: '8:00 PM', value: '20:00' },
  { label: '9:30 PM', value: '21:30' },
];

// Convert 24h "HH:MM" -> { hour12, minute, period }
const parse24hTime = (value) => {
  const clean = typeof value === 'string' && value.includes(':') ? value : '20:00';
  const [rawH, rawM] = clean.split(':');
  let h = parseInt(rawH, 10);
  let m = parseInt(rawM, 10);
  if (Number.isNaN(h) || h < 0 || h > 23) h = 20;
  if (Number.isNaN(m) || m < 0 || m > 59) m = 0;

  const period = h >= 12 ? 'PM' : 'AM';
  const h12Num = h % 12 === 0 ? 12 : h % 12;
  return {
    hour12: String(h12Num).padStart(2, '0'),
    minute: String(m).padStart(2, '0'),
    period,
  };
};

// Convert { hour12, minute, period } -> 24h "HH:MM"
const formatTo24h = (hour12, minute, period) => {
  let h = parseInt(hour12, 10);
  if (period === 'AM') {
    h = h === 12 ? 0 : h;
  } else {
    h = h === 12 ? 12 : h + 12;
  }
  return `${String(h).padStart(2, '0')}:${minute}`;
};

const CustomTimePicker = ({ value = '20:00', onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapRef = useRef(null);
  const hourListRef = useRef(null);
  const minuteListRef = useRef(null);

  const { hour12, minute, period } = parse24hTime(value);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Center selected hour & minute inside scroll columns when opened
  useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(() => {
      const activeHour = hourListRef.current?.querySelector('.cinema-time-option.selected');
      const activeMin = minuteListRef.current?.querySelector('.cinema-time-option.selected');
      activeHour?.scrollIntoView({ block: 'center' });
      activeMin?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen]);

  const handleSelectHour = (nextHour) => {
    onChange?.(formatTo24h(nextHour, minute, period));
  };

  const handleSelectMinute = (nextMin) => {
    onChange?.(formatTo24h(hour12, nextMin, period));
  };

  const handleSelectPeriod = (nextPeriod) => {
    onChange?.(formatTo24h(hour12, minute, nextPeriod));
  };

  const handleSelectPreset = (presetValue) => {
    onChange?.(presetValue);
    setIsOpen(false);
  };

  return (
    <div className="cinema-time-picker-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`cinema-time-trigger ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <span className="cinema-time-trigger-value">
          <span>{hour12}:{minute}</span>
          <span className="cinema-time-trigger-period">{period}</span>
        </span>
        <svg
          className="cinema-time-trigger-icon"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      </button>

      {isOpen && (
        <div className="cinema-time-popover" role="dialog" aria-label="Select reminder time">
          <div className="cinema-time-popover-columns">
            {/* Hours */}
            <div className="cinema-time-col-wrap">
              <span className="cinema-time-col-label">HR</span>
              <div className="cinema-time-col-list" ref={hourListRef}>
                {HOURS_12.map((h) => (
                  <button
                    key={h}
                    type="button"
                    className={`cinema-time-option ${hour12 === h ? 'selected' : ''}`}
                    onClick={() => handleSelectHour(h)}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>

            {/* Minutes */}
            <div className="cinema-time-col-wrap">
              <span className="cinema-time-col-label">MIN</span>
              <div className="cinema-time-col-list" ref={minuteListRef}>
                {MINUTES_ALL.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`cinema-time-option ${minute === m ? 'selected' : ''}`}
                    onClick={() => handleSelectMinute(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* AM / PM */}
            <div className="cinema-time-col-wrap period-col">
              <span className="cinema-time-col-label">PERIOD</span>
              <div className="cinema-time-period-stack">
                {['AM', 'PM'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`cinema-time-period-btn ${period === p ? 'selected' : ''}`}
                    onClick={() => handleSelectPeriod(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="cinema-time-presets">
            {QUICK_TIMES.map((preset) => (
              <button
                key={preset.value}
                type="button"
                className={`preset-pill ${value === preset.value ? 'active' : ''}`}
                onClick={() => handleSelectPreset(preset.value)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomTimePicker;
