import * as React from "react";
import { cn } from "@/lib/utils";
import { LoadingIndicator } from "./loading-state";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "accent" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg" | "icon";
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      disabled,
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    const baseStyles =
      "inline-flex items-center justify-center font-medium transition-colors select-none " +
      "disabled:pointer-events-none disabled:opacity-50 " +
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 " +
      "active:scale-[0.98] transition-transform";

    const variantStyles = {
      primary:
        "bg-primary-800 text-text-inverse hover:bg-primary-700 active:bg-primary-900 shadow-xs",
      secondary:
        "bg-surface-muted text-primary-900 hover:bg-border-subtle active:bg-border-default border border-border-subtle shadow-xs",
      accent:
        "bg-accent-600 text-text-inverse hover:bg-accent-700 active:bg-accent-800 shadow-xs focus-visible:outline-accent-600",
      outline:
        "border border-border-default bg-transparent text-primary-900 hover:bg-surface-muted active:bg-border-subtle",
      ghost: "bg-transparent text-primary-900 hover:bg-surface-muted active:bg-border-subtle",
      danger:
        "bg-status-danger-solid text-text-inverse hover:bg-red-800 active:bg-red-900 shadow-xs focus-visible:outline-status-danger-solid",
    }[variant];

    const sizeStyles = {
      sm: "h-8 px-3 text-xs rounded-md gap-1.5",
      md: "h-10 px-4 text-sm rounded-lg gap-2",
      lg: "h-12 px-6 text-base rounded-xl gap-2.5 min-h-[44px]", // WCAG 2.5.8 touch target
      icon: "h-10 w-10 p-2 rounded-lg justify-center",
    }[size];

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        aria-busy={isLoading ? "true" : undefined}
        className={cn(baseStyles, variantStyles, sizeStyles, className)}
        {...props}
      >
        {isLoading && <LoadingIndicator />}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
