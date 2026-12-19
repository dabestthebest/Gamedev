/** @jsxImportSource preact */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';

export type TooltipTrigger = Pick<
  JSX.IntrinsicElements['button'],
  'aria-describedby' | 'onMouseEnter' | 'onFocus' | 'onPointerDown'
>;

export function Tooltip({
  trigger,
  children,
  className = '',
  keyboardFocusOnly = false,
}: {
  trigger(props: TooltipTrigger): ComponentChildren;
  children: ComponentChildren;
  className?: string;
  keyboardFocusOnly?: boolean;
}) {
  const id = useId();
  const timer = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number }>();
  const clear = () => window.clearTimeout(timer.current);
  const hide = () => {
    clear();
    setAnchor(undefined);
  };
  const later = () => {
    clear();
    timer.current = window.setTimeout(hide, 300);
  };
  useEffect(() => {
    window.addEventListener('scroll', hide, true);
    return () => {
      clear();
      window.removeEventListener('scroll', hide, true);
    };
  }, []);
  useEffect(() => {
    if (!anchor) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const dialogs = document.querySelectorAll('dialog[open]');
      if (Array.from(dialogs).some((dialog) => !dialog.contains(panel.current))) return;
      event.preventDefault();
      hide();
    }
    document.addEventListener('keydown', dismiss, true);
    return () => document.removeEventListener('keydown', dismiss, true);
  }, [anchor]);
  useEffect(() => {
    if (!anchor || !panel.current) return;
    const { width, height } = panel.current.getBoundingClientRect();
    const flip = (at: number, size: number, end: number) =>
      Math.max(0, Math.min(end - size, at + size + 8 <= end ? at + 8 : at - size - 8));
    panel.current.style.left = `${flip(anchor.x, width, window.innerWidth)}px`;
    panel.current.style.top = `${flip(anchor.y, height, window.innerHeight)}px`;
  }, [anchor]);
  return (
    <span
      class="tooltip-anchor"
      onMouseLeave={later}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) hide();
      }}
    >
      {trigger({
        'aria-describedby': anchor ? id : undefined,
        onPointerDown: keyboardFocusOnly ? hide : undefined,
        onMouseEnter: (event) => {
          clear();
          if (anchor) return;
          const { clientX: x, clientY: y } = event;
          timer.current = window.setTimeout(
            () => setAnchor({ x, y }),
            Number(document.documentElement.dataset.tooltipDelay ?? 300),
          );
        },
        onFocus: (event) => {
          if (keyboardFocusOnly && !event.currentTarget.matches(':focus-visible')) return;
          const { left: x, bottom: y } = event.currentTarget.getBoundingClientRect();
          clear();
          setAnchor({ x, y });
        },
      })}
      {anchor && (
        <div
          id={id}
          ref={panel}
          class={`tooltip ${className}`}
          role="tooltip"
          onMouseEnter={clear}
          onClick={(event) => event.stopPropagation()}
          onContextMenu={(event) => event.stopPropagation()}
        >
          {children}
        </div>
      )}
    </span>
  );
}
