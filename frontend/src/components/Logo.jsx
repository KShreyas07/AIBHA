// BizPulse mark: a heartbeat (business health) that climbs into a rising trend (growth).
// Keep in sync with public/favicon.svg.
export function LogoMark({ className = "h-8 w-8" }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="aibha-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#638BFA" />
          <stop offset="1" stopColor="#2448A8" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#aibha-logo-bg)" />
      <path
        d="M5.5 18.5h4l2.2-4.5 3.3 8 3.5-11 2.3 5.5 4.7-6"
        fill="none"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25.6" cy="10" r="2.3" fill="#F5B83D" />
    </svg>
  );
}

export default function Logo({ className = "", markClassName }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-display text-lg font-bold ${className}`}>
      <LogoMark className={markClassName} />
      BizPulse
    </span>
  );
}
