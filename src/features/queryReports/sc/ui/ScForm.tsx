// SchoolCafé form controls (docs/query-reports/reference/sc-custom-reports-*.png): outlined fields with the label sitting
// in the border, a red * for required, a caret on dropdowns, round radios, and the purple toggle with an info icon.

import { useId, type ReactNode } from 'react';
import { Info } from 'lucide-react';

const outline =
  'w-full rounded border bg-white px-3 text-[15px] text-gray-900 placeholder-gray-400 transition-colors focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-gray-50 disabled:text-gray-500';

function FieldShell({
  label,
  required,
  error,
  hint,
  htmlFor,
  children,
  className = '',
}: {
  label: string;
  required?: boolean;
  error?: string | null;
  hint?: ReactNode;
  htmlFor: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="relative">
        <label
          htmlFor={htmlFor}
          className="pointer-events-none absolute -top-2 left-2.5 z-10 bg-white px-1 text-[12px] leading-none text-gray-600"
        >
          {label}
          {required && <span className="text-red-600"> *</span>}
        </label>
        {children}
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-[12px] text-red-600">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-[12px] text-gray-500">{hint}</p>
      )}
    </div>
  );
}

export function ScTextField({
  label,
  required,
  error,
  hint,
  className,
  ...props
}: { label: string; required?: boolean; error?: string | null; hint?: ReactNode } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'className'> & {
    className?: string;
  }) {
  const id = useId();
  return (
    <FieldShell label={label} required={required} error={error} hint={hint} htmlFor={id} className={className}>
      <input id={id} aria-invalid={!!error} aria-required={required} className={`${outline} h-10 ${error ? 'border-red-500' : 'border-gray-300'}`} {...props} />
    </FieldShell>
  );
}

export function ScTextArea({
  label,
  required,
  error,
  counter,
  className,
  ...props
}: { label: string; required?: boolean; error?: string | null; counter?: string } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> & {
    className?: string;
  }) {
  const id = useId();
  return (
    <FieldShell label={label} required={required} error={error} htmlFor={id} className={className}>
      <textarea id={id} aria-invalid={!!error} className={`${outline} min-h-[110px] resize-y py-3 ${error ? 'border-red-500' : 'border-gray-300'}`} {...props} />
      {counter && <span className="absolute bottom-2 right-3 text-[13px] text-gray-600">{counter}</span>}
    </FieldShell>
  );
}

export function ScSelect({
  label,
  required,
  error,
  hint,
  className,
  children,
  ...props
}: { label: string; required?: boolean; error?: string | null; hint?: ReactNode; children: ReactNode } & Omit<
  React.SelectHTMLAttributes<HTMLSelectElement>,
  'className'
> & { className?: string }) {
  const id = useId();
  return (
    <FieldShell label={label} required={required} error={error} hint={hint} htmlFor={id} className={className}>
      <select
        id={id}
        aria-invalid={!!error}
        className={`${outline} h-10 cursor-pointer appearance-none pr-9 ${error ? 'border-red-500' : 'border-gray-300'}`}
        {...props}
      >
        {children}
      </select>
      <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[9px] text-gray-600">
        ▼
      </span>
    </FieldShell>
  );
}

/** Yes / No (or any two) radios, as on the Distribution and Scheduling pages. */
export function ScRadioGroup<T extends string>({
  legend,
  required,
  value,
  options,
  onChange,
  disabled,
}: {
  legend: string;
  required?: boolean;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-2 text-[13px] font-semibold text-gray-900">
        {legend}
        {required && <span className="text-red-600"> *</span>}
      </legend>
      <div className="flex gap-6">
        {options.map((o) => (
          <label key={o.value} className="flex cursor-pointer items-center gap-2 text-[15px] text-gray-900">
            <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} className="h-[18px] w-[18px] accent-primary" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ScCheckbox({ label, checked, onChange, disabled }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={`flex items-center gap-2 text-[14px] ${disabled ? 'cursor-not-allowed text-gray-400' : 'cursor-pointer text-gray-900'}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 rounded accent-primary" />
      {label}
    </label>
  );
}

/** The purple toggle with an optional info icon (Threshold, Use parameter). */
export function ScToggle({ label, checked, onChange, info, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; info?: string; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-[15px] text-gray-900">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'border-primary bg-primary' : 'border-gray-400 bg-gray-300'}`}
      >
        {/* The knob sits right when on, left when off; the track is solid purple when on and grey when off (Prompt 3b item 1). */}
        <span aria-hidden className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
        <span className="sr-only">{checked ? 'On' : 'Off'}</span>
      </button>
      {info && (
        <span title={info} className="text-gray-700">
          <Info size={18} aria-label={info} />
        </span>
      )}
    </div>
  );
}
