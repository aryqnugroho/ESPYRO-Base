import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Button as AstryxButton } from '@astryxdesign/core/Button';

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

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'name'> {
  variant?: ButtonVariant;
  loading?: boolean;
  icon?: ReactNode;
}

// Astryx variant plus the utilities that keep our navy and danger fills
const ASTRYX_VARIANT: Record<ButtonVariant, { variant: 'primary' | 'secondary' | 'ghost' | 'destructive'; className?: string }> = {
  primary: { variant: 'primary' },
  secondary: { variant: 'primary', className: 'bg-navy text-surface border-navy' },
  ghost: { variant: 'secondary' },
  subtle: { variant: 'ghost' },
  danger: { variant: 'destructive', className: 'bg-danger text-surface border-danger' },
};

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  return Array.isArray(node) ? node.map(textOf).join('') : '';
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
  const mapped = ASTRYX_VARIANT[variant];
  return (
    <AstryxButton
      {...rest}
      type={type}
      label={rest['aria-label'] ?? textOf(children)}
      variant={mapped.variant}
      // Natively disabled while loading too, so Enter or a second click cannot submit twice
      isDisabled={disabled || loading}
      isLoading={loading}
      icon={icon}
      className={`${mapped.className ?? ''} disabled:opacity-50 ${className}`}
    >
      {children}
    </AstryxButton>
  );
}
