export function SkeletonLoader() {
  return (
    <div className="fixed inset-0 bg-background z-50 flex items-center justify-center">
      <div className="text-center">
        {/* Animated Nivel Logo */}
        <div className="mb-8 flex flex-col items-center">
          <svg
            viewBox="0 0 64 64"
            className="w-20 h-20 mb-4"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Three ascending bars with charging animation */}
            <rect
              x="15"
              y="42"
              width="9"
              height="12"
              rx="1.5"
              fill="#1e3a8a"
              className="animate-charge-1"
            />
            <rect
              x="27.5"
              y="32"
              width="9"
              height="22"
              rx="1.5"
              fill="#1e3a8a"
              className="animate-charge-2"
            />
            <rect
              x="40"
              y="22"
              width="9"
              height="32"
              rx="1.5"
              fill="#1e3a8a"
              className="animate-charge-3"
            />
          </svg>
          <h1 className="text-3xl font-semibold text-foreground mb-1">Nivel</h1>
          <p className="text-sm text-muted-foreground">Construction Intelligence at Every Level</p>
        </div>
        
        {/* Loading message */}
        <p className="text-muted-foreground text-sm">Loading project data...</p>
      </div>
      
      <style>{`
        @keyframes charge {
          0%, 20% {
            opacity: 0.2;
          }
          50% {
            opacity: 1;
          }
          80%, 100% {
            opacity: 0.2;
          }
        }
        
        .animate-charge-1 {
          animation: charge 1.8s ease-in-out infinite;
          animation-delay: 0s;
        }
        
        .animate-charge-2 {
          animation: charge 1.8s ease-in-out infinite;
          animation-delay: 0.3s;
        }
        
        .animate-charge-3 {
          animation: charge 1.8s ease-in-out infinite;
          animation-delay: 0.6s;
        }
      `}</style>
    </div>
  );
}
