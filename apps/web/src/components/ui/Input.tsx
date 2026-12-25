import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, id, name, className = '', ...rest }: InputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={fieldId} className="font-sans text-[13px] font-medium text-body">
          {label}
        </label>
      )}
      <input
        id={fieldId}
        name={name ?? fieldId}
        className={`min-h-12 w-full rounded-field border bg-surface px-3.5 text-base text-ink inset-shadow-field placeholder:text-muted/70 transition-colors duration-150 hover:border-navy focus-visible:border-navy focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-navy disabled:cursor-not-allowed disabled:bg-strip disabled:text-muted sm:text-sm ${
          error ? 'border-danger focus-visible:border-danger focus-visible:outline-danger' : 'border-field'
        } ${className}`}
        {...rest}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
      {!error && hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  children: ReactNode;
}

export function Select({ label, error, id, name, className = '', children, ...rest }: SelectProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={fieldId} className="font-sans text-[13px] font-medium text-body">
          {label}
        </label>
      )}
      <select
        id={fieldId}
        name={name ?? fieldId}
        className={`min-h-12 w-full select-chevron rounded-field border bg-surface pl-3.5 text-base text-ink transition-colors duration-150 hover:border-navy focus-visible:border-navy focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-navy disabled:cursor-not-allowed disabled:bg-strip disabled:text-muted sm:text-sm ${
          error ? 'border-danger' : 'border-field'
        } ${className}`}
        {...rest}
      >
        {children}
      </select>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
