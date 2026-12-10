/** The AutoCare mark: a car front in a rounded square, as in the app. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="9" fill="#123B63" />
      <path
        d="M9.5 18.5v4M22.5 18.5v4M8 18.5h16v-2.6c0-.6-.2-1.2-.6-1.6l-1.7-1.9-1.3-3.1c-.3-.7-.9-1.1-1.7-1.1h-5.4c-.8 0-1.4.4-1.7 1.1l-1.3 3.1-1.7 1.9c-.4.4-.6 1-.6 1.6v2.6zM10.3 12.4h11.4M11.5 16h1.5M19 16h1.5"
        fill="none"
        stroke="#fff"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
