interface OpenSidLogoProps {
  className?: string;
}

/**
 * Emblem generik default OpenSID berbasis SVG inline (palet MediCare+ Med Blue).
 */
export function OpenSidLogo({ className = 'h-14 w-14' }: OpenSidLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo default OpenSID"
      role="img"
    >
      {/* Shield base */}
      <path
        d="M32 4L54 12V30C54 44.5 44.4 55.3 32 60C19.6 55.3 10 44.5 10 30V12L32 4Z"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="2.5"
      />
      {/* Inner Med Blue field */}
      <path
        d="M32 9L49 15.2V29.6C49 41.2 41.5 50 32 54.2C22.5 50 15 41.2 15 29.6V15.2L32 9Z"
        fill="#0077B6"
      />
      {/* Stylized roof/balai desa silhouette */}
      <path
        d="M32 19L43 26.5H21L32 19Z"
        fill="#FFFFFF"
      />
      <rect x="24" y="28" width="16" height="10" rx="1" fill="#FFFFFF" />
      <rect x="29.5" y="31.5" width="5" height="6.5" fill="#0077B6" />
      {/* Base band in Light Blue */}
      <path
        d="M21 42.5H43C40.6 46 36.8 48.6 32 50.2C27.2 48.6 23.4 46 21 42.5Z"
        fill="#48CAE4"
      />
      {/* Subtle crest star in Pale Cyan */}
      <circle cx="32" cy="14.5" r="2" fill="#90E0EF" />
    </svg>
  );
}
