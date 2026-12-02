'use client';

import React, { useId } from 'react';

interface KuwiSparklineProps {
  values: number[];
  strokeColor?: string;
  height?: number;
}

export default function KuwiSparkline({
  values,
  strokeColor = '#C8FF2E',
  height = 36,
}: KuwiSparklineProps) {
  const gradId = useId().replace(/:/g, '');
  const clean = values.length > 1 ? values : [0, values[0] ?? 0];
  const minVal = Math.min(...clean);
  const maxVal = Math.max(...clean);
  const span = maxVal - minVal;

  const w = 120;
  const h = height;
  const padY = 5;
  const usableH = Math.max(8, h - padY * 2);

  const coords = clean.map((val, idx) => {
    const x = (idx / Math.max(1, clean.length - 1)) * w;
    const y =
      span === 0
        ? h - padY - 3
        : h - padY - ((val - minVal) / span) * usableH;
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const areaPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;
  const last = coords[coords.length - 1];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="w-full overflow-visible"
      style={{ height: `${height}px` }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r={2.5} fill={strokeColor} />
    </svg>
  );
}
