"use client";

import React, { useEffect, useState } from "react";
import { Eye, EyeOff, Moon, Sun } from "lucide-react";

export type RoleLoopColor =
  | "blue"
  | "coral"
  | "acid"
  | "yellow"
  | "lavender"
  | "pink"
  | "mint"
  | "orange"
  | "cyan";

function resolveColorVar(color?: RoleLoopColor | string): string | undefined {
  if (!color) return undefined;
  if (color.startsWith("var(") || color.startsWith("#")) return color;
  return `var(--${color})`;
}

function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "primary" | "accent" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  accentColor?: RoleLoopColor | string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "default",
      size = "md",
      accentColor,
      className,
      style,
      type = "button",
      children,
      ...props
    },
    ref
  ) => {
    const sizeClass =
      size === "lg"
        ? "btn-lg"
        : size === "sm"
          ? "!px-2.5 !py-1 !text-xs"
          : "";

    const variantClass =
      variant === "primary"
        ? "btn-primary"
        : variant === "ghost"
          ? "!bg-transparent !shadow-none hover:!bg-[var(--hover)]"
          : "";

    const resolvedAccent = resolveColorVar(accentColor);
    const variantStyle: React.CSSProperties =
      variant === "accent"
        ? {
            backgroundColor: resolvedAccent ?? "var(--cat)",
            color: "var(--on-cat)",
          }
        : variant === "danger"
          ? {
              backgroundColor: "#d4291b",
              color: "#ffffff",
            }
          : {};

    return (
      <button
        ref={ref}
        type={type}
        className={cx("btn press", sizeClass, variantClass, className)}
        style={{ ...variantStyle, ...style }}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "flat" | "accent" | "ink";
  interactive?: boolean;
  accentColor?: RoleLoopColor | string;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  (
    {
      variant = "default",
      interactive = false,
      accentColor,
      className,
      style,
      children,
      ...props
    },
    ref
  ) => {
    const variantClass =
      variant === "flat"
        ? "card-flat"
        : variant === "accent"
          ? "card-accent"
          : variant === "ink"
            ? "card-ink"
            : "card";

    const resolvedAccent = resolveColorVar(accentColor);
    const customStyle: React.CSSProperties | undefined = resolvedAccent
      ? ({ "--cat": resolvedAccent, ...style } as React.CSSProperties)
      : style;

    return (
      <div
        ref={ref}
        className={cx(variantClass, interactive && "press cursor-pointer", className)}
        style={customStyle}
        {...props}
      >
        {children}
      </div>
    );
  }
);
Card.displayName = "Card";

export interface MarkProps extends React.HTMLAttributes<HTMLSpanElement> {
  color?: RoleLoopColor | string;
  tone?: "solid" | "outline";
}

export const Mark = React.forwardRef<HTMLSpanElement, MarkProps>(
  ({ color = "yellow", tone = "solid", className, style, children, ...props }, ref) => {
    const resolvedColor = resolveColorVar(color);
    const isNeutralSurface =
      tone === "outline" || color === "surface" || color === "paper" || color === "surface-2";
    const customStyle: React.CSSProperties = isNeutralSurface
      ? {
          backgroundColor: tone === "outline" ? "var(--surface)" : resolvedColor,
          color: "var(--ink)",
          ...style,
        }
      : {
          backgroundColor: resolvedColor,
          color: "var(--on-cat)",
          ...style,
        };

    return (
      <span
        ref={ref}
        className={cx("mark", className)}
        style={customStyle}
        {...props}
      >
        {children}
      </span>
    );
  }
);
Mark.displayName = "Mark";

export interface LabelProps
  extends React.LabelHTMLAttributes<HTMLLabelElement> {}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <label ref={ref} className={cx("label", className)} {...props}>
        {children}
      </label>
    );
  }
);
Label.displayName = "Label";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, id, type, className, ...props }, ref) => {
    const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
    const isPassword = type === "password";
    const [showPassword, setShowPassword] = useState(false);

    return (
      <div className="flex flex-col gap-1.5">
        {label ? <Label htmlFor={inputId}>{label}</Label> : null}
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type={isPassword && showPassword ? "text" : type}
            className={cx(
              "rl-input",
              isPassword && "!pr-10",
              error && "!border-[var(--danger)]",
              className
            )}
            {...props}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              title={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 flex items-center justify-center px-2.5 text-[var(--ink-3)] hover:text-[var(--ink)] focus:outline-none cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
        {error ? (
          <span className="text-xs font-semibold text-[var(--danger)]">
            {error}
          </span>
        ) : null}
      </div>
    );
  }
);
Input.displayName = "Input";

export interface ThemeToggleProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {}

export function ThemeToggle({ className, ...props }: ThemeToggleProps) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const isDark =
      document.documentElement.getAttribute("data-theme") === "dark";
    setTheme(isDark ? "dark" : "light");
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    if (next === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    try {
      localStorage.setItem("roleloop-theme", next);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      title={theme === "dark" ? "Light mode" : "Dark mode"}
      className={cx("gap-1.5 !h-8 sm:!h-9 !px-2 sm:!px-2.5 shrink-0", className)}
      {...props}
    >
      {theme === "dark" ? (
        <>
          <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] hidden sm:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] hidden sm:inline">Dark</span>
        </>
      )}
    </Button>
  );
}
