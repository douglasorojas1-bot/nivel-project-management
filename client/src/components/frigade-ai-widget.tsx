import { useState } from "react";
import { Bot, Sparkles } from "lucide-react";

interface FrigadeAIWidgetProps {
  onClick: () => void;
  className?: string;
}

export function FrigadeAIWidget({ onClick, className = "" }: FrigadeAIWidgetProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div className={`fixed bottom-8 right-8 z-50 ${className}`}>
      <button
        onClick={onClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`
          bg-gradient-to-r from-indigo-500 to-purple-600
          hover:from-indigo-600 hover:to-purple-700
          text-white font-medium
          shadow-lg hover:shadow-xl
          rounded-full px-6 py-4
          transition-all duration-300 ease-out
          flex items-center gap-3
          group
          transform
          ${isHovered ? 'scale-105 shadow-2xl' : 'hover:scale-105'}
        `}
      >
        {/* Icon with subtle animation */}
        <div className="relative">
          <Bot className="h-5 w-5" />
          <Sparkles 
            className={`h-3 w-3 absolute -top-1 -right-1 transition-transform duration-300 ${
              isHovered ? 'rotate-12 scale-110' : ''
            }`} 
          />
        </div>
        
        {/* Text that appears on hover */}
        <span className={`
          transition-all duration-300 ease-out overflow-hidden whitespace-nowrap
          ${isHovered ? 'max-w-[200px] opacity-100' : 'max-w-0 opacity-0'}
        `}>
          AI Project Analysis
        </span>
      </button>
      
      {/* Floating pulse indicator */}
      <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full animate-pulse shadow-lg"></div>
    </div>
  );
}