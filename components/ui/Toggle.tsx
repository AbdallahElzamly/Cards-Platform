'use client';

import React from 'react';

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
  id?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  className?: string;
  stopPropagation?: boolean;
  dataTestId?: string;
}

/**
 * Shared iOS-style pill switch with 44px minimum touch target,
 * 150ms sliding white knob, #A3E635 active track, and RTL-aware direction.
 */
export function Toggle({
  checked,
  onChange,
  disabled = false,
  size = 'md',
  id,
  ariaLabel,
  ariaLabelledBy,
  className = '',
  stopPropagation = false,
  dataTestId,
}: ToggleProps) {
  const isSmall = size === 'sm';

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (stopPropagation) {
      e.stopPropagation();
    }
    if (!disabled) {
      onChange(!checked);
    }
  };

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      data-testid={dataTestId}
      disabled={disabled}
      onClick={handleClick}
      className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center shrink-0 rounded-full cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0F] ${className}`}
    >
      <span
        className={`relative inline-flex shrink-0 items-center rounded-full transition-colors duration-150 ease-out motion-reduce:transition-none ${
          isSmall ? 'w-10 h-[22px]' : 'w-11 h-6'
        } ${
          checked
            ? 'bg-[#A3E635] ring-1 ring-inset ring-black/10'
            : 'bg-[#4B4B57] ring-1 ring-inset ring-white/15'
        }`}
      >
        <span
          aria-hidden="true"
          style={{
            insetInlineStart: checked ? (isSmall ? '20px' : '22px') : '2px',
          }}
          className={`pointer-events-none absolute top-0.5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.45)] transition-[inset-inline-start] duration-150 ease-out motion-reduce:transition-none ${
            isSmall ? 'w-[18px] h-[18px]' : 'w-5 h-5'
          }`}
        />
      </span>
    </button>
  );
}

export default Toggle;
