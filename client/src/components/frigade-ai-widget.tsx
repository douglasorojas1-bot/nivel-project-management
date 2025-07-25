import { useState } from "react";
import { Bot, ChevronRight } from "lucide-react";

interface FrigadeAIWidgetProps {
  onClick: () => void;
  className?: string;
}

export function FrigadeAIWidget({ onClick, className = "" }: FrigadeAIWidgetProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div className={`fixed bottom-8 left-1/2 transform -translate-x-1/2 z-50 ${className}`}>
      <button
        onClick={onClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`
          bg-gray-900 hover:bg-gray-800
          text-white
          shadow-2xl hover:shadow-3xl
          rounded-full px-6 py-2.5
          transition-all duration-300 ease-out
          flex items-center gap-4
          min-w-[280px] max-w-[320px]
          backdrop-blur-sm border border-gray-700
          ${isHovered ? 'transform scale-[1.02] shadow-gray-900/50' : ''}
        `}
      >
        {/* Icon with dark blue rounded square background */}
        <div className="bg-blue-600 rounded-lg p-1.5 flex items-center justify-center shadow-lg">
          <Bot className="h-3.5 w-3.5 text-white" />
        </div>
        
        {/* Main text */}
        <span className="text-sm font-semibold flex-1 text-left tracking-wide">
          AI Project Analysis
        </span>
        
        {/* Chevron arrow */}
        <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-white transition-colors duration-200" />
      </button>
    </div>
  );
}