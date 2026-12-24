import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-signal text-ink border border-[#d4b000] hover:bg-signal-hover hover:border-hangar active:scale-[0.985]',
  secondary:
    'bg-navy text-surface border border-navy hover:bg-hangar hover:border-hangar active:scale-[0.985]',
  ghost:
    'bg-surface text-navy border border-chart hover:bg-strip hover:border-navy active:scale-[0.985]',
  danger:
    'bg-danger text-surface border border-danger hover:bg-[#9b1c1c] active:scale-[0.985]',
};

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
      className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[3px] px-4 font-sans text-sm font-semibold whitespace-nowrap transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.5} aria-hidden="true" /> : icon}
      <span>{children}</span>
    </button>
  );
}
