import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Info, 
  Clock,
  TrendingUp,
  TrendingDown,
  Minus,
  type LucideIcon 
} from "lucide-react";

const statusIndicatorVariants = cva(
  "inline-flex items-center gap-1.5 font-medium transition-colors",
  {
    variants: {
      variant: {
        success: "status-success",
        warning: "status-warning", 
        error: "status-error",
        info: "status-info",
        neutral: "status-neutral",
        primary: "status-primary",
      },
      size: {
        sm: "text-xs px-2 py-0.5 rounded",
        md: "text-sm px-2.5 py-1 rounded-md",
        lg: "text-base px-3 py-1.5 rounded-lg",
      },
      shape: {
        pill: "rounded-full",
        rounded: "",
        square: "rounded-none",
      },
    },
    defaultVariants: {
      variant: "neutral",
      size: "md",
      shape: "pill",
    },
  }
);

const statusDotVariants = cva("status-dot", {
  variants: {
    variant: {
      success: "status-dot-success",
      warning: "status-dot-warning",
      error: "status-dot-error",
      info: "status-dot-info",
      neutral: "status-dot-neutral",
      primary: "status-dot-primary",
    },
    pulse: {
      true: "status-dot-pulse",
      false: "",
    },
  },
  defaultVariants: {
    variant: "neutral",
    pulse: false,
  },
});

export interface StatusIndicatorProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof statusIndicatorVariants> {
  showIcon?: boolean;
  showDot?: boolean;
  pulse?: boolean;
  icon?: LucideIcon;
}

const variantIcons: Record<string, LucideIcon> = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
  info: Info,
  neutral: Clock,
  primary: Info,
};

const StatusIndicator = React.forwardRef<HTMLDivElement, StatusIndicatorProps>(
  (
    {
      className,
      variant,
      size,
      shape,
      showIcon = false,
      showDot = false,
      pulse = false,
      icon,
      children,
      ...props
    },
    ref
  ) => {
    const IconComponent = icon || variantIcons[variant || "neutral"];
    const iconSizeClass = size === "sm" ? "h-3 w-3" : size === "lg" ? "h-5 w-5" : "h-4 w-4";

    return (
      <div
        ref={ref}
        className={cn(statusIndicatorVariants({ variant, size, shape }), className)}
        {...props}
      >
        {showDot && (
          <span className={cn(statusDotVariants({ variant, pulse }))} />
        )}
        {showIcon && IconComponent && (
          <IconComponent className={iconSizeClass} />
        )}
        {children}
      </div>
    );
  }
);
StatusIndicator.displayName = "StatusIndicator";

export interface StatusDotProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof statusDotVariants> {}

const StatusDot = React.forwardRef<HTMLSpanElement, StatusDotProps>(
  ({ className, variant, pulse, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(statusDotVariants({ variant, pulse }), className)}
        {...props}
      />
    );
  }
);
StatusDot.displayName = "StatusDot";

const trendIndicatorVariants = cva(
  "inline-flex items-center gap-1 font-medium",
  {
    variants: {
      trend: {
        up: "icon-success",
        down: "icon-error",
        neutral: "icon-muted",
      },
      size: {
        sm: "text-xs",
        md: "text-sm",
        lg: "text-base",
      },
    },
    defaultVariants: {
      trend: "neutral",
      size: "md",
    },
  }
);

export interface TrendIndicatorProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof trendIndicatorVariants> {
  value?: string | number;
  showIcon?: boolean;
}

const trendIcons: Record<string, LucideIcon> = {
  up: TrendingUp,
  down: TrendingDown,
  neutral: Minus,
};

const TrendIndicator = React.forwardRef<HTMLDivElement, TrendIndicatorProps>(
  ({ className, trend, size, value, showIcon = true, children, ...props }, ref) => {
    const IconComponent = trendIcons[trend || "neutral"];
    const iconSizeClass = size === "sm" ? "h-3 w-3" : size === "lg" ? "h-5 w-5" : "h-4 w-4";

    return (
      <div
        ref={ref}
        className={cn(trendIndicatorVariants({ trend, size }), className)}
        {...props}
      >
        {showIcon && IconComponent && (
          <IconComponent className={iconSizeClass} />
        )}
        {value !== undefined && <span>{value}</span>}
        {children}
      </div>
    );
  }
);
TrendIndicator.displayName = "TrendIndicator";

export function getStatusVariant(status: string): StatusIndicatorProps["variant"] {
  const statusMap: Record<string, StatusIndicatorProps["variant"]> = {
    complete: "success",
    completed: "success",
    done: "success",
    success: "success",
    ahead: "success",
    "on-track": "success",
    active: "primary",
    "in-progress": "primary",
    running: "primary",
    current: "primary",
    scheduled: "neutral",
    pending: "neutral",
    planned: "neutral",
    upcoming: "neutral",
    "at-risk": "warning",
    warning: "warning",
    watch: "warning",
    caution: "warning",
    error: "error",
    critical: "error",
    overdue: "error",
    failed: "error",
    behind: "error",
  };
  
  return statusMap[status.toLowerCase()] || "neutral";
}

export function getTrendDirection(value: number, threshold = 0): TrendIndicatorProps["trend"] {
  if (value > threshold) return "up";
  if (value < threshold) return "down";
  return "neutral";
}

export { 
  StatusIndicator, 
  StatusDot, 
  TrendIndicator,
  statusIndicatorVariants, 
  statusDotVariants,
  trendIndicatorVariants
};
