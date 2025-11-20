import type { SVGProps } from "react";

const NivelLogo = ({ className = "h-6 w-6", ...props }: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Nivel"
    {...props}
  >
    <rect x="3" y="12" width="5" height="9" rx="1.5" className="fill-slate-400/80" />
    <rect x="9.5" y="8" width="5" height="13" rx="1.5" className="fill-blue-500" />
    <rect x="16" y="3" width="5" height="18" rx="1.5" className="fill-slate-900" />
  </svg>
);

export default NivelLogo;

