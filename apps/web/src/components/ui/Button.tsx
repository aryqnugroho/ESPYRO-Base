import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Button as AstryxButton } from '@astryxdesign/core/Button';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'subtle' | 'danger';

const BASE_CLASSES =
  'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-5 font-sans text-sm font-semibold whitespace-nowrap';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'key bg-signal text-ink hover:bg-signal-hover',
  secondary:
    'key bg-hangar text-surface hover:bg-navy',
  ghost:
    'key bg-surface text-hangar border-[1.5px] border-chart hover:bg-strip hover:border-navy',
  subtle:
    'bg-transparent text-navy transition-colors duration-150 hover:bg-strip',
  danger:
    'key bg-danger text-surface hover:brightness-90',
};

// For links and file input labels that must look like a button.
export function buttonClass(variant: ButtonVariant) {
  return `${BASE_CLASSES} ${VARIANT_CLASSES[variant]}`;
}

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'name'> {
  variant?: ButtonVariant;
  loading?: boolean;
  icon?: ReactNode;
}

// Astryx variant plus the utilities that keep our hangar and danger fills
const ASTRYX_VARIANT: Record<ButtonVariant, { variant: 'primary' | 'secondary' | 'ghost' | 'destructive'; className?: string }> = {
  primary: { variant: 'primary' },
  secondary: { variant: 'primary', className: 'bg-hangar text-surface hover:bg-navy' },
  ghost: { variant: 'secondary' },
  subtle: { variant: 'ghost' },
  danger: { variant: 'destructive', className: 'bg-danger text-surface' },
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
      className={`${mapped.className ?? ''} disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${className}`}
    >
      {children}
    </AstryxButton>
  );
}
