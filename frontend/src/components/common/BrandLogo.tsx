import { Gamepad2 } from 'lucide-react';
export function BrandLogo({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-black tracking-tight text-lg sm:text-xl">
      <span className="grid size-9 place-items-center rounded-control bg-accent text-btn-primary">
        <Gamepad2 aria-hidden />
      </span>
      {!collapsed && (
        <span className="max-[360px]:sr-only">
          Game<span className="text-accent">Hub</span>
        </span>
      )}
    </span>
  );
}
