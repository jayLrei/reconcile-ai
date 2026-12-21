import type { CSSProperties } from 'react'
export function Wordmark() {
  return (
    <div className="wordmark">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
        <path fill="#7055F7" d="M1 16 13 3a3 3 0 0 1 2.25-1h17.6L21 15a3 3 0 0 1-2.25 1z" />
        <path fill="#4F39CD" d="M1 32 13 19a3 3 0 0 1 2.25-1h17.6L21 31a3 3 0 0 1-2.25 1z" />
        <path fill="#A395FE" d="m1 16 8 0 8-8-4-5z" />
      </svg>
      <span>
        Reconcile <em>AI</em>
      </span>
    </div>
  )
}
export function GithubIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 .65a11.65 11.65 0 0 0-3.69 22.7c.59.1.8-.26.8-.56l-.02-2.18c-3.24.71-3.92-1.37-3.92-1.37-.53-1.35-1.3-1.71-1.3-1.71-1.05-.73.08-.71.08-.71 1.16.08 1.78 1.2 1.78 1.2 1.04 1.79 2.72 1.27 3.39.98.11-.75.41-1.27.74-1.56-2.59-.29-5.3-1.29-5.3-5.76 0-1.27.45-2.31 1.19-3.13-.12-.3-.51-1.48.12-3.09 0 0 .98-.31 3.2 1.2a11.46 11.46 0 0 1 5.83 0c2.22-1.51 3.19-1.2 3.19-1.2.64 1.61.24 2.79.12 3.09a4.5 4.5 0 0 1 1.2 3.13c0 4.48-2.73 5.46-5.32 5.75.42.36.79 1.07.79 2.16l-.02 3.2c0 .31.21.67.8.56A11.65 11.65 0 0 0 12 .65Z" />
    </svg>
  )
}
const palette = [
  '#5939ed',
  '#141823',
  '#138767',
  '#f47735',
  '#426df3',
  '#db4574',
  '#483ac5',
  '#307d96',
  '#283044',
  '#a043c1',
]
const patterns = [
  <g key="a" fill="none" stroke="white" strokeWidth="2.3">
    <ellipse cx="16" cy="16" rx="12" ry="5.8" transform="rotate(-42 16 16)" />
    <circle cx="16" cy="16" r="7.4" />
  </g>,
  <path
    key="b"
    d="m4 11 12-6 12 6-12 6zM4 16l3-1.5L16 19l9-4.5 3 1.5-12 6zm0 5 3-1.5L16 24l9-4.5 3 1.5-12 6z"
  />,
  <path key="c" d="M16 2q1 12 13 14-12 1-13 14Q14 17 3 16 14 14 16 2" />,
  <g key="d">
    {[0, 60, 120].map((r) => (
      <rect
        key={r}
        x="13.6"
        y="4"
        width="4.8"
        height="24"
        rx="2"
        transform={'rotate(' + r + ' 16 16)'}
      />
    ))}
  </g>,
  <g key="e" transform="rotate(-30 16 16)">
    {[8, 12, 16, 20, 24].map((y) => (
      <rect
        key={y}
        y={y - 1.4}
        x={5 + (y - 16) ** 2 * 0.055}
        width={22 - (y - 16) ** 2 * 0.11}
        height="2.8"
        rx="1.4"
      />
    ))}
  </g>,
  <g key="f" transform="rotate(40 16 16)">
    <rect x="9" y="4" width="14" height="24" rx="7" />
    <path d="M9 16h14" stroke="#db4574" strokeWidth="2" />
  </g>,
  <g key="g" transform="skewX(-18)">
    <path d="M11 6h6v20h-6zM19 6h6v20h-6zM27 6h4v20h-4z" />
  </g>,
  <path
    key="h"
    fillRule="evenodd"
    d="M5 16a11 11 0 1 1 22 0 11 11 0 0 1-22 0m6 0a5 5 0 1 0 10 0 5 5 0 0 0-10 0M17 20l4-4 8 10-4 3z"
  />,
]
export function Mark({ n, name, demo }: { n: number; name: string; demo: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="mark"
      style={{ background: palette[n % palette.length] } as CSSProperties}
    >
      {demo && n < patterns.length ? (
        <svg width="28" height="28" viewBox="0 0 32 32" fill="white">
          {patterns[n]}
        </svg>
      ) : (
        name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((x) => x[0])
          .join('')
          .toUpperCase()
      )}
    </span>
  )
}
