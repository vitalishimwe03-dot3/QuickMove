import crypto from 'node:crypto';

const PALETTE = [
  ['#0d1f40', '#f96818'],
  ['#173a7a', '#fdb074'],
  ['#122c5c', '#fb863c'],
  ['#1d4796', '#ffe9d5'],
  ['#081427', '#f96818'],
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Deterministic branded SVG placeholder used for demo media and banners.
 * Always available offline: GET /api/placeholder/:seed.svg
 */
export function renderPlaceholder(seed: string, label?: string): string {
  const clean = seed.replace(/[^a-zA-Z0-9-_]/g, '').slice(0, 40) || 'qmr';
  const digest = crypto.createHash('md5').update(clean).digest();
  const [bg, accent] = PALETTE[digest[0]! % PALETTE.length]!;
  const x = digest[1]! % 60;
  const y = digest[2]! % 40;
  const text = escapeXml(label ?? clean.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600" role="img" aria-label="${text}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.85"/>
    </linearGradient>
  </defs>
  <rect width="800" height="600" fill="url(#g)"/>
  <circle cx="${120 + x * 8}" cy="${90 + y * 6}" r="${90 + (digest[3]! % 60)}" fill="#ffffff" fill-opacity="0.07"/>
  <circle cx="${640 - x * 5}" cy="${470 - y * 4}" r="${70 + (digest[4]! % 50)}" fill="#ffffff" fill-opacity="0.06"/>
  <g transform="translate(400 270)">
    <rect x="-46" y="-46" width="92" height="92" rx="22" fill="#ffffff" fill-opacity="0.14"/>
    <path d="M-26 6 L0 -20 L26 6 L26 30 L-26 30 Z" fill="#ffffff" fill-opacity="0.9"/>
    <rect x="-8" y="8" width="16" height="22" fill="${accent}"/>
  </g>
  <text x="400" y="380" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-size="30" font-weight="600" fill="#ffffff" fill-opacity="0.95">${text}</text>
  <text x="400" y="418" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-size="17" fill="#ffffff" fill-opacity="0.7">Quick Move Rwanda</text>
</svg>`;
}
