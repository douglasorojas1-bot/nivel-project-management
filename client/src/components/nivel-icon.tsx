// Nivel Icon - Apple-Quality Ascending Bars Design
const NivelIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 64 64"
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Three ascending bars with perfect Apple-style proportions */}
    <rect
      x="15"
      y="42"
      width="9"
      height="12"
      rx="1.5"
      fill="currentColor"
      opacity="0.40"
    />
    <rect
      x="27.5"
      y="32"
      width="9"
      height="22"
      rx="1.5"
      fill="currentColor"
      opacity="0.70"
    />
    <rect
      x="40"
      y="22"
      width="9"
      height="32"
      rx="1.5"
      fill="currentColor"
      opacity="1"
    />
  </svg>
);

export default NivelIcon;
