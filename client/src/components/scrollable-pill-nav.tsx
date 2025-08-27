import React, { useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PillNavItem {
  id: string;
  label: string;
  count?: number;
  active?: boolean;
}

interface ScrollablePillNavProps {
  items: PillNavItem[];
  onItemClick: (itemId: string) => void;
  className?: string;
}

export const ScrollablePillNav: React.FC<ScrollablePillNavProps> = ({
  items,
  onItemClick,
  className = ""
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  
  const updateScrollButtons = () => {
    if (scrollContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 1);
    }
  };

  useEffect(() => {
    updateScrollButtons();
    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener('scroll', updateScrollButtons);
      return () => container.removeEventListener('scroll', updateScrollButtons);
    }
  }, [items]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const scrollAmount = 200;
      const newScrollLeft = scrollContainerRef.current.scrollLeft + 
        (direction === 'right' ? scrollAmount : -scrollAmount);
      
      scrollContainerRef.current.scrollTo({
        left: newScrollLeft,
        behavior: 'smooth'
      });
    }
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      {/* Left scroll button */}
      {canScrollLeft && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => scroll('left')}
          className="absolute left-0 z-10 h-8 w-8 p-0 bg-white/90 backdrop-blur-sm shadow-sm hover:bg-white"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
      )}

      {/* Scrollable container */}
      <div
        ref={scrollContainerRef}
        className="flex overflow-x-auto scrollbar-hide space-x-2 px-8 py-2"
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none'
        }}
      >
        {items.map((item) => (
          <Button
            key={item.id}
            variant="outline"
            size="sm"
            onClick={() => onItemClick(item.id)}
            className={`
              flex-shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition-all duration-200
              ${item.active 
                ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700' 
                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300'
              }
            `}
          >
            {item.label}
            {item.count && (
              <span className={`ml-1.5 text-xs ${
                item.active ? 'text-blue-100' : 'text-gray-500'
              }`}>
                ({item.count})
              </span>
            )}
          </Button>
        ))}
      </div>

      {/* Right scroll button */}
      {canScrollRight && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => scroll('right')}
          className="absolute right-0 z-10 h-8 w-8 p-0 bg-white/90 backdrop-blur-sm shadow-sm hover:bg-white"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      )}

      {/* Fade gradients */}
      {canScrollLeft && (
        <div className="absolute left-8 top-0 bottom-0 w-4 bg-gradient-to-r from-white to-transparent pointer-events-none z-5" />
      )}
      {canScrollRight && (
        <div className="absolute right-8 top-0 bottom-0 w-4 bg-gradient-to-l from-white to-transparent pointer-events-none z-5" />
      )}
    </div>
  );
};