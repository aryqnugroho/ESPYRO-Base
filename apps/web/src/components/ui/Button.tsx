import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'subtle' | 'danger';

const BASE_CLASSES =
  'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[3px] px-4 font-sans text-sm font-semibold whitespace-nowrap transition-all duration-150';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-signal text-ink border border-[#d4b000] hover:bg-signal-hover hover:border-hangar active:scale-[0.985]',
  secondary:
    'bg-navy text-surface border border-navy hover:bg-hangar hover:border-hangar active:scale-[0.985]',
  ghost:
    'bg-surface text-navy border border-chart hover:bg-strip hover:border-navy active:scale-[0.985]',
  subtle:
    'bg-transparent text-navy border border-transparent hover:bg-strip active:scale-[0.985]',
  danger:
    'bg-danger text-surface border border-danger hover:bg-[#9b1c1c] active:scale-[0.985]',
};

// For elements that must look like a button but cannot be one, such as a file input label.
export function buttonClass(variant: ButtonVariant) {
  return `${BASE_CLASSES} ${VARIANT_CLASSES[variant]}`;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = 'secondary',
  loading = false,
  disabled,
  icon,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${buttonClass(variant)} disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.5} aria-hidden="true" /> : icon}
      <span>{children}</span>
    </button>
  );
}
