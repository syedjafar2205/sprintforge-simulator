"use client";

import React, { useEffect, useState } from "react";
import { Eye, EyeOff, Moon, Sun } from "lucide-react";

export type RoleLoopColor =
  | "indigo"
  | "violet"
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
  if (color === "indigo") return "var(--accent)";
  if (color === "violet") return "#7c3aed";
  if (color.startsWith("var(") || color.startsWith("#")) return color;
  return `var(--${color})`;
}

const DARK_ACCENT_COLORS = new Set(["indigo", "violet", "accent", "#4f46e5", "#7c3aed", "#1b1b4b"]);

const MARK_COLOR_CLASSES: Record<string, string> = {
  indigo:
    "bg-[#EEF2FF] text-[#3730A3] !border-[#4F46E5]/25 dark:bg-[#312E81]/50 dark:text-[#C7D2FE] dark:!border-[#6366F1]/40",
  violet:
    "bg-[#F5F3FF] text-[#5B21B6] !border-[#7C3AED]/25 dark:bg-[#4C1D95]/50 dark:text-[#DDD6FE] dark:!border-[#8B5CF6]/40",
  blue:
    "bg-[#EFF6FF] text-[#1D4ED8] !border-[#3B82F6]/25 dark:bg-[#1E3A8A]/45 dark:text-[#BFDBFE] dark:!border-[#60A5FA]/35",
  yellow:
    "bg-[#FEF3C7] text-[#92400E] !border-[#D97706]/25 dark:bg-[#78350F]/45 dark:text-[#FDE68A] dark:!border-[#F59E0B]/35",
  mint:
    "bg-[#ECFDF5] text-[#047857] !border-[#10B981]/25 dark:bg-[#064E3B]/50 dark:text-[#A7F3D0] dark:!border-[#34D399]/35",
  acid:
    "bg-[#F0FDF4] text-[#15803D] !border-[#22C55E]/25 dark:bg-[#14532D]/50 dark:text-[#BBF7D0] dark:!border-[#4ADE80]/35",
  lavender:
    "bg-[#F5F3FF] text-[#5B21B6] !border-[#7C3AED]/25 dark:bg-[#4C1D95]/50 dark:text-[#DDD6FE] dark:!border-[#8B5CF6]/40",
  coral:
    "bg-[#FEF2F2] text-[#B91C1C] !border-[#EF4444]/25 dark:bg-[#7F1D1D]/50 dark:text-[#FECACA] dark:!border-[#F87171]/35",
  orange:
    "bg-[#FFF7ED] text-[#C2410C] !border-[#F97316]/25 dark:bg-[#7C2D12]/50 dark:text-[#FED7AA] dark:!border-[#FB923C]/35",
  cyan:
    "bg-[#ECFEFF] text-[#0E7490] !border-[#06B6D4]/25 dark:bg-[#164E63]/50 dark:text-[#A5F3FC] dark:!border-[#22D3EE]/35",
  pink:
    "bg-[#FDF2F8] text-[#BE185D] !border-[#EC4899]/25 dark:bg-[#831843]/50 dark:text-[#FBCFE8] dark:!border-[#F472B6]/35",
};

function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "primary" | "gloss" | "accent" | "danger" | "ghost";
  glossTone?: "blue" | "indigo" | "violet" | "ember" | "emerald" | "ink";
  size?: "sm" | "md" | "lg";
  accentColor?: RoleLoopColor | string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "default",
      glossTone = "blue",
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
        ? "btn-primary !border-transparent"
        : variant === "gloss"
          ? "btn-gloss !border-transparent"
          : variant === "ghost"
            ? "!bg-transparent !border-transparent !shadow-none hover:!bg-[var(--hover)]"
          : "";

    const resolvedAccent = resolveColorVar(accentColor);
    const isDarkAccent =
      !accentColor || DARK_ACCENT_COLORS.has(accentColor.toLowerCase());
    const variantStyle: React.CSSProperties =
      variant === "accent"
        ? {
            backgroundColor: resolvedAccent ?? "var(--accent)",
            color: isDarkAccent ? "#ffffff" : "var(--on-cat)",
            borderColor: isDarkAccent ? "transparent" : "var(--line-mid)",
          }
        : variant === "danger"
          ? {
              backgroundColor: "#dc2626",
              color: "#ffffff",
              borderColor: "transparent",
            }
          : {};

    return (
      <button
        ref={ref}
        type={type}
        data-tone={variant === "gloss" ? glossTone : undefined}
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
  ({ color = "indigo", tone = "solid", className, style, children, ...props }, ref) => {
    const resolvedColor = resolveColorVar(color);
    const isNeutralSurface =
      tone === "outline" || color === "surface" || color === "paper" || color === "surface-2";
    const presetClass = !isNeutralSurface && color ? MARK_COLOR_CLASSES[color] : undefined;

    const customStyle: React.CSSProperties | undefined = isNeutralSurface
      ? {
          backgroundColor: tone === "outline" ? "var(--surface)" : resolvedColor,
          color: "var(--ink)",
          ...style,
        }
      : presetClass
        ? style
        : {
            backgroundColor: resolvedColor,
            color: "var(--on-cat)",
            ...style,
          };

    return (
      <span
        ref={ref}
        className={cx(
          "mark !border-[var(--line-mid)]",
          isNeutralSurface && "!bg-[var(--surface)] !text-[var(--ink-2)]",
          presetClass,
          className
        )}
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
  helperText?: string;
  showCharCount?: boolean;
  /** Increment to trigger a crisp horizontal micro-shake on invalid submit */
  shakeKey?: number;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      showCharCount = false,
      shakeKey = 0,
      id,
      type,
      className,
      maxLength,
      value,
      ...props
    },
    ref
  ) => {
    const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
    const isPassword = type === "password";
    const [showPassword, setShowPassword] = useState(false);
    const charLen = typeof value === "string" ? value.length : 0;

    return (
      <div className="flex flex-col gap-1.5">
        {(label || (showCharCount && typeof maxLength === "number")) ? (
          <div className="flex items-center justify-between gap-2">
            {label ? <Label htmlFor={inputId}>{label}</Label> : <span />}
            {showCharCount && typeof maxLength === "number" && (
              <span
                className={cx(
                  "font-mono text-[11px] tabular-nums transition-colors duration-150",
                  charLen >= maxLength ? "text-[var(--danger)]" : "text-[var(--ink-3)]"
                )}
              >
                {charLen}/{maxLength}
              </span>
            )}
          </div>
        ) : null}
        <div key={shakeKey} className={cx("relative", shakeKey > 0 && "rl-input-shake")}>
          <input
            ref={ref}
            id={inputId}
            value={value}
            maxLength={maxLength}
            type={isPassword && showPassword ? "text" : type}
            aria-invalid={error ? true : undefined}
            className={cx(
              "rl-input !border-[var(--line-mid)] focus:!border-[var(--focus)] transition-[border-color,box-shadow] duration-150",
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
        {(error || helperText) ? (
          <span
            role={error ? "alert" : undefined}
            className={cx(
              "rl-field-msg text-xs font-semibold",
              error ? "text-[var(--danger)]" : "text-[var(--ink-3)]"
            )}
          >
            {error || helperText}
          </span>
        ) : null}
      </div>
    );
  }
);
Input.displayName = "Input";

export interface ThemeToggleProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {}

export function ThemeToggle({ className, onClick, ...props }: ThemeToggleProps) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const isDark =
      document.documentElement.getAttribute("data-theme") === "dark";
    setTheme(isDark ? "dark" : "light");
  }, []);

  function applyTheme(next: "light" | "dark") {
    setTheme(next);
    if (next === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    const headerHex = next === "dark" ? "#1a1c33" : "#ffffff";
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      m.setAttribute("content", headerHex);
    });
    try {
      localStorage.setItem("roleloop-theme", next);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  function toggleTheme(e: React.MouseEvent<HTMLButtonElement>) {
    onClick?.(e);
    const next = theme === "dark" ? "light" : "dark";
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => {
        ready: Promise<void>;
      };
    };

    if (reduceMotion || typeof doc.startViewTransition !== "function") {
      applyTheme(next);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
    const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = doc.startViewTransition(() => {
      applyTheme(next);
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 400,
            easing: "cubic-bezier(0.77, 0, 0.175, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {
        // Fallback already applied
      });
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
          <Sun className="rl-theme-icon h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] hidden sm:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="rl-theme-icon h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono text-[11px] hidden sm:inline">Dark</span>
        </>
      )}
    </Button>
  );
}
