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
          bg-gray-800 hover:bg-gray-700
          text-white
          shadow-lg hover:shadow-xl
          rounded-xl px-4 py-3
          transition-all duration-200 ease-out
          flex items-center gap-3
          min-w-[200px]
          ${isHovered ? 'transform scale-105' : ''}
        `}
      >
        {/* Icon with dark blue rounded square background */}
        <div className="bg-blue-800 rounded-lg p-2 flex items-center justify-center">
          <Bot className="h-4 w-4 text-white" />
        </div>
        
        {/* Main text */}
        <span className="text-sm font-medium flex-1 text-left">
          AI Analysis
        </span>
        
        {/* Chevron arrow */}
        <ChevronRight className="h-4 w-4 text-gray-300" />
      </button>
    </div>
  );
}