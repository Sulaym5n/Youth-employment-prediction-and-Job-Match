import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/format';

const control =
  'block w-full rounded-lg border bg-white px-3 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:cursor-not-allowed disabled:bg-slate-100 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800';
const borderFor = (error?: string) => (error ? 'border-red-500' : 'border-slate-300 dark:border-slate-700');

interface FieldWrapperProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  id: string;
  children: ReactNode;
  className?: string;
}

export function FieldWrapper({ label, hint, error, required, id, children, className }: FieldWrapperProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
          {required && <span className="ml-0.5 text-red-600" aria-hidden>*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type Common = { label?: ReactNode; hint?: ReactNode; error?: string; wrapperClassName?: string };

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Common>(function Input(
  { label, hint, error, wrapperClassName, className, id, required, ...props },
  ref,
) {
  const autoId = useId();
  const fid = id ?? autoId;
  return (
    <FieldWrapper label={label} hint={hint} error={error} required={required} id={fid} className={wrapperClassName}>
      <input
        ref={ref}
        id={fid}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined}
        className={cn(control, borderFor(error), 'h-10', className)}
        {...props}
      />
    </FieldWrapper>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & Common>(function Textarea(
  { label, hint, error, wrapperClassName, className, id, required, rows = 4, ...props },
  ref,
) {
  const autoId = useId();
  const fid = id ?? autoId;
  return (
    <FieldWrapper label={label} hint={hint} error={error} required={required} id={fid} className={wrapperClassName}>
      <textarea
        ref={ref}
        id={fid}
        rows={rows}
        required={required}
        aria-invalid={!!error}
        className={cn(control, borderFor(error), 'py-2', className)}
        {...props}
      />
    </FieldWrapper>
  );
});

export interface Option {
  value: string;
  label: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & Common & { options: Option[]; placeholder?: string }>(
  function Select({ label, hint, error, wrapperClassName, className, id, options, placeholder, required, ...props }, ref) {
    const autoId = useId();
    const fid = id ?? autoId;
    return (
      <FieldWrapper label={label} hint={hint} error={error} required={required} id={fid} className={wrapperClassName}>
        <select ref={ref} id={fid} required={required} aria-invalid={!!error} className={cn(control, borderFor(error), 'h-10 pr-8', className)} {...props}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </FieldWrapper>
    );
  },
);

export const Checkbox = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; description?: ReactNode }>(
  function Checkbox({ label, description, className, id, ...props }, ref) {
    const autoId = useId();
    const fid = id ?? autoId;
    return (
      <label htmlFor={fid} className={cn('flex cursor-pointer items-start gap-3', className)}>
        <input
          ref={ref}
          id={fid}
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 accent-brand-600 focus:ring-brand-500 dark:border-slate-600"
          {...props}
        />
        <span className="text-sm">
          <span className="font-medium text-slate-800 dark:text-slate-200">{label}</span>
          {description && <span className="block text-slate-500 dark:text-slate-400">{description}</span>}
        </span>
      </label>
    );
  },
);
