import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

export function Dialog({
  title,
  children,
  onClose,
  side = 'center',
  dismissible = true,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  side?: 'center' | 'left' | 'right';
  dismissible?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { key } = useLocation();
  const initial = useRef(key);
  useLayoutEffect(() => {
    if (initial.current !== key) onClose();
  }, [key, onClose]);
  useLayoutEffect(() => {
    const panel = ref.current!;
    const opener = document.activeElement;
    panel.showModal();
    return () => {
      panel.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="panel"
      data-side={side}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (dismissible) onClose();
      }}
      onClick={(event) => {
        if (!dismissible || event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom
        )
          onClose();
      }}
    >
      {children}
    </dialog>
  );
}
