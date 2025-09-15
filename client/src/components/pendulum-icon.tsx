// Modern Pendulum Icon Component - Clean and Contemporary
const PendulumIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 64 64"
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Pivot point - solid and modern */}
    <circle
      cx="32"
      cy="8"
      r="3"
      fill="currentColor"
      opacity="1"
    />
    
    {/* Support structure - clean lines */}
    <path
      d="M20 8 L44 8 M28 6 L28 10 M36 6 L36 10"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.8"
    />

    {/* Pendulum rod - sleek and precise */}
    <line
      x1="32"
      y1="11"
      x2="32"
      y2="48"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.9"
    />

    {/* Pendulum bob - weighted and modern */}
    <circle
      cx="32"
      cy="52"
      r="6"
      fill="currentColor"
      opacity="0.95"
    />
    
    {/* Inner detail on bob */}
    <circle
      cx="32"
      cy="52"
      r="3"
      fill="none"
      stroke="currentColor"
      strokeWidth="0.8"
      opacity="0.6"
    />

    {/* Motion arc indicators - suggesting movement */}
    <path
      d="M18 45 Q32 40 46 45"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      fill="none"
      opacity="0.4"
      strokeDasharray="2,3"
    />
    
    <path
      d="M22 48 Q32 44 42 48"
      stroke="currentColor"
      strokeWidth="0.8"
      strokeLinecap="round"
      fill="none"
      opacity="0.3"
      strokeDasharray="1,2"
    />
  </svg>
);

export default PendulumIcon;