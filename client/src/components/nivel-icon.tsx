// Modern Nivel Icon Component - Professional Levels Design
const NivelIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 64 64"
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Ascending levels - elevation and progress */}
    <rect
      x="12"
      y="42"
      width="14"
      height="12"
      stroke="currentColor"
      strokeWidth="2.5"
      fill="none"
      strokeLinejoin="round"
      opacity="0.85"
    />
    
    <rect
      x="25"
      y="32"
      width="14"
      height="22"
      stroke="currentColor"
      strokeWidth="2.5"
      fill="none"
      strokeLinejoin="round"
      opacity="0.9"
    />
    
    <rect
      x="38"
      y="22"
      width="14"
      height="32"
      stroke="currentColor"
      strokeWidth="2.5"
      fill="none"
      strokeLinejoin="round"
      opacity="0.95"
    />
    
    {/* Baseline - foundation */}
    <line
      x1="10"
      y1="56"
      x2="54"
      y2="56"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.7"
    />
    
    {/* Upward arrow - growth and elevation */}
    <path
      d="M48 18 L52 14 L56 18"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.9"
    />
    <line
      x1="52"
      y1="14"
      x2="52"
      y2="24"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      opacity="0.9"
    />
  </svg>
);

export default NivelIcon;
