import { useState } from "react";
import { Bot, Sparkles, X } from "lucide-react";

interface FrigadeAIWidgetProps {
  onClick: () => void;
  className?: string;
}

export function FrigadeAIWidget({ onClick, className = "" }: FrigadeAIWidgetProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed) return null;

  return (
    <div className={`fixed bottom-6 right-6 z-50 ${className}`}>
      <div
        onClick={onClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`
          bg-white border border-gray-200 
          shadow-lg hover:shadow-xl 
          rounded-xl p-4 cursor-pointer
          transition-all duration-300 ease-out
          backdrop-blur-sm
          max-w-[320px] min-w-[280px]
          group
          ${isHovered ? 'transform -translate-y-1 shadow-2xl' : ''}
        `}
      >
        {/* Header with dismiss button */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="relative">
              <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
                <Bot className="h-4 w-4 text-blue-600" />
              </div>
              <Sparkles className="h-3 w-3 text-blue-500 absolute -top-1 -right-1" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900">AI Assistant</h3>
              <p className="text-xs text-gray-500">Ready to help</p>
            </div>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsDismissed(true);
            }}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
        
        {/* Content */}
        <div className="mb-4">
          <p className="text-sm text-gray-700 leading-relaxed">
            Get AI-powered insights on your project health, schedule performance, and risk assessment.
          </p>
        </div>
        
        {/* Action button */}
        <div className="flex justify-end">
          <div className={`
            bg-blue-600 hover:bg-blue-700 text-white 
            text-xs font-medium py-2 px-3 rounded-lg
            transition-all duration-200
            ${isHovered ? 'bg-blue-700' : ''}
          `}>
            Analyze Project →
          </div>
        </div>
        
        {/* Subtle indicator dot */}
        <div className="absolute top-2 right-2 w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
      </div>
    </div>
  );
}