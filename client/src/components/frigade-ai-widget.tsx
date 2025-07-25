import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Bot, Sparkles, ChevronRight } from "lucide-react";

interface FrigadeAIWidgetProps {
  onClick: () => void;
  className?: string;
}

export function FrigadeAIWidget({ onClick, className = "" }: FrigadeAIWidgetProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div className={`fixed bottom-6 left-1/2 transform -translate-x-1/2 z-50 ${className}`}>
      <Button
        onClick={onClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`
          bg-slate-800 hover:bg-slate-700 text-white 
          shadow-lg hover:shadow-xl 
          rounded-lg px-4 py-3 
          transition-all duration-300 ease-out
          border border-slate-600/50
          backdrop-blur-sm
          flex items-center gap-3
          min-w-[280px] h-[52px]
          group
          ${isHovered ? 'scale-105 shadow-2xl shadow-slate-900/25' : ''}
        `}
      >
        {/* Icon */}
        <div className="flex-shrink-0">
          <div className="relative">
            <Bot className="h-5 w-5 text-blue-400" />
            <Sparkles className="h-3 w-3 text-blue-300 absolute -top-1 -right-1 opacity-75" />
          </div>
        </div>
        
        {/* Text */}
        <span className="flex-1 text-sm font-medium text-left">
          AI Project Analysis & Insights
        </span>
        
        {/* Arrow */}
        <div className="flex-shrink-0">
          <ChevronRight 
            className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
              isHovered ? 'translate-x-1' : ''
            }`} 
          />
        </div>
      </Button>
    </div>
  );
}