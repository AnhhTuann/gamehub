export function Skeleton({
  label,
  className = '',
}: {
  label: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={'rounded-panel bg-gamehub-surface p-5 space-y-3 ' + className}
    >
      <span>{label}</span>
      <div aria-hidden className="space-y-2 animate-pulse">
        <div className="h-4 rounded bg-theme-tertiary" />
        <div className="h-4 rounded bg-theme-tertiary w-2/3" />
      </div>
    </div>
  );
}
