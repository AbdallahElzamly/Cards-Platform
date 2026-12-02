'use client';

import React from 'react';

interface KuwiSwitchProps {
  id?: string;
  checked: boolean;
  onChange: (nextChecked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

export default function KuwiSwitch({
  id,
  checked,
  onChange,
  label,
  description,
  disabled = false,
  compact = false,
  className = '',
}: KuwiSwitchProps) {
  const handleToggle = () => {
    if (disabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore browsers blocking vibration
      }
    }
    onChange(!checked);
  };

  const track = (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 w-[52px] h-[30px] rounded-full border transition-colors duration-200 ease-out ${
        checked
          ? 'bg-[#C8FF2E] border-[#C8FF2E]'
          : 'bg-[#3A3A4A] border-white/15'
      }`}
    >
      <span
        className={`pointer-events-none absolute top-[2px] start-[2px] w-[24px] h-[24px] rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${
          checked
            ? 'rtl:-translate-x-[22px] ltr:translate-x-[22px]'
            : 'translate-x-0'
        }`}
      />
    </span>
  );

  if (compact) {
    return (
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={handleToggle}
        className={`min-h-[44px] min-w-[52px] inline-flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0F] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      >
        {track}
      </button>
    );
  }

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={handleToggle}
      className={`min-h-[52px] w-full px-4 py-2.5 rounded-2xl border text-right flex items-center justify-between gap-3 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0F] ${
        checked
          ? 'bg-white/[0.06] border-white/15 text-white'
          : 'bg-white/[0.02] border-white/10 text-[#9A9AB0]'
      } ${className}`}
    >
      <span className="min-w-0 flex-1 text-right">
        <span className="block text-xs sm:text-sm font-bold leading-snug">{label}</span>
        {description && (
          <span className="block text-[11px] text-[#9A9AB0] mt-0.5 leading-relaxed">
            {description}
          </span>
        )}
      </span>
      {track}
    </button>
  );
}
