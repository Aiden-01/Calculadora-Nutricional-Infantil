export default function NutriCalcMark({ className = 'size-7' }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 28 28"
      fill="none"
      className={className}
    >
      <rect
        x="4.25"
        y="2.25"
        width="19.5"
        height="23.5"
        rx="5.25"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M7.75 10.25c1.65-.45 2.15-2.85 3.9-2.7 1.55.14 1.7 1.9 3.15 1.35 1.35-.5 1.9-2.75 4.45-3.05"
        stroke="#f5a27f"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m17.55 4.75 2 .85-.95 1.95"
        stroke="#f5a27f"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 12.75h13"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity=".8"
      />
      <circle cx="9" cy="16.5" r="1.25" fill="currentColor" />
      <circle cx="14" cy="16.5" r="1.25" fill="currentColor" />
      <circle cx="19" cy="16.5" r="1.25" fill="currentColor" />
      <circle cx="9" cy="21" r="1.25" fill="currentColor" />
      <circle cx="14" cy="21" r="1.25" fill="currentColor" />
      <path
        d="M18 21h2"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
    </svg>
  )
}
