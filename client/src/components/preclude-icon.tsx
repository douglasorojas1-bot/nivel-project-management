// Modern Preclude Icon Component - Professional Shield Design
const PrecludeIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 64 64"
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Shield outline - protection and security */}
    <path
      d="M32 6 L48 14 L48 28 Q48 42 32 56 Q16 42 16 28 L16 14 Z"
      stroke="currentColor"
      strokeWidth="2.5"
      fill="none"
      strokeLinejoin="round"
      opacity="0.95"
    />
    
    {/* Inner shield layer - depth and strength */}
    <path
      d="M32 12 L43 18 L43 28 Q43 38 32 48 Q21 38 21 28 L21 18 Z"
      stroke="currentColor"
      strokeWidth="1.5"
      fill="none"
      strokeLinejoin="round"
      opacity="0.6"
    />

    {/* Checkmark - prevention achieved */}
    <path
      d="M26 30 L30 36 L40 24"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.9"
    />
    
    {/* Subtle top accent - crown/authority */}
    <circle
      cx="32"
      cy="6"
      r="2"
      fill="currentColor"
      opacity="0.8"
    />
  </svg>
);

export default PrecludeIcon;
