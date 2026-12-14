import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
}
const sizes = {
  sm: 'px-3 min-h-9',
  md: 'px-5 min-h-11',
  lg: 'px-7 min-h-13',
  icon: 'size-11 shrink-0',
};
export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading,
  disabled,
  leading,
  trailing,
  children,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      data-kind={variant}
      className={`action ${sizes[size]} ${className}`}
    >
      {loading ? (
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
      ) : (
        leading
      )}
      {children}
      {trailing}
    </button>
  );
}
export function IconButton(props: ButtonProps & { 'aria-label': string }) {
  return <Button variant="ghost" {...props} size="icon" />;
}
