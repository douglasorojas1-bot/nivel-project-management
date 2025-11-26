import { ReactNode } from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  /** Icon to display - should be a Lucide icon component */
  icon: LucideIcon;
  /** Main title text */
  title: string;
  /** Descriptive text explaining the empty state */
  description: string;
  /** Optional action button or element */
  action?: ReactNode;
  /** Optional additional className for the container */
  className?: string;
  /** Size variant */
  size?: "default" | "compact";
}

/**
 * EmptyState - A standardized component for "zero data" scenarios
 * 
 * Displays a centered, visually appealing prompt when there's no data,
 * guiding users to take action instead of showing a blank page.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  size = "default",
}: EmptyStateProps) {
  const isCompact = size === "compact";
  
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        isCompact ? "py-8 px-4" : "py-16 px-6",
        className
      )}
    >
      {/* Icon with circular background */}
      <div
        className={cn(
          "flex items-center justify-center rounded-full bg-muted/50 mb-4",
          isCompact ? "h-12 w-12" : "h-16 w-16"
        )}
      >
        <Icon
          className={cn(
            "text-muted-foreground/70",
            isCompact ? "h-6 w-6" : "h-8 w-8"
          )}
        />
      </div>

      {/* Title */}
      <h3
        className={cn(
          "font-semibold text-foreground mb-2",
          isCompact ? "text-base" : "text-lg"
        )}
      >
        {title}
      </h3>

      {/* Description */}
      <p
        className={cn(
          "text-muted-foreground max-w-sm mb-6",
          isCompact ? "text-sm" : "text-sm"
        )}
      >
        {description}
      </p>

      {/* Action button/element */}
      {action && <div className="flex flex-col sm:flex-row gap-3">{action}</div>}
    </div>
  );
}

