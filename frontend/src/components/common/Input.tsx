import { useId, type InputHTMLAttributes } from 'react';
export function Input({
  label,
  error,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className="grid gap-2 text-sm">
      <label htmlFor={props.id ?? id} className="font-semibold">
        {label}
      </label>
      <input
        id={id}
        {...props}
        className={'field ' + className}
        aria-invalid={!!error}
        aria-describedby={error ? id + '-error' : props['aria-describedby']}
      />
      {error && (
        <span id={id + '-error'} role="alert" className="text-gamehub-danger">
          {error}
        </span>
      )}
    </div>
  );
}
