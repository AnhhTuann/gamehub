export interface DropdownOption {
  value: string;
  label: string;
}
interface CustomDropdownProps {
  options: DropdownOption[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  label?: string;
}
export function CustomDropdown({
  options,
  value,
  onChange,
  placeholder = 'Select…',
  className = '',
  disabled,
  label,
}: CustomDropdownProps) {
  return (
    <select
      aria-label={label ?? placeholder}
      className={'field ' + className}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="" disabled>
        {placeholder}
      </option>
      {options.map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  );
}
