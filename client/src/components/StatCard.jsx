import React, { useState, useEffect } from 'react';

const StatCard = ({ title, value, icon, color = 'var(--accent-primary)' }) => {
  const numericTarget = typeof value === 'number' && !Number.isNaN(value) ? value : null;
  const [displayValue, setDisplayValue] = useState(numericTarget !== null ? 0 : value);

  useEffect(() => {
    if (numericTarget === null) {
      setDisplayValue(value);
      return;
    }

    if (
      numericTarget === 0 ||
      (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    ) {
      setDisplayValue(numericTarget);
      return;
    }

    let frameId;
    const duration = 560;
    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Smooth ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(numericTarget * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [numericTarget, value]);

  return (
    <div className="stat-card">
      <div className="stat-info">
        <h3>{title}</h3>
        <div className="stat-value">{numericTarget !== null ? displayValue : value}</div>
      </div>
      <div className="stat-icon" style={{ color }}>
        {icon}
      </div>
    </div>
  );
};

export default StatCard;
