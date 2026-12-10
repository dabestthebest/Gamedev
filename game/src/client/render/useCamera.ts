import { useEffect, useRef, useState } from 'preact/hooks';
import { cameraBounds, initialCamera, panCamera, revealPoint, zoomCamera } from './camera.ts';
import type { Camera, Point } from './camera.ts';

export function useCamera(width: number, height: number, selection: Point | null, jump?: Point) {
  const map = { width, height };
  const ref = useRef<SVGSVGElement>(null);
  const [camera, setCamera] = useState(() => initialCamera(map));
  const drag = useRef<{ id: number; origin: Point; camera: Camera; scale: number } | null>(null);
  const moved = useRef(false);
  const selectedX = selection?.x;
  const selectedY = selection?.y;

  useEffect(() => setCamera(initialCamera({ width, height })), [width, height]);
  useEffect(() => {
    if (selectedX !== undefined && selectedY !== undefined)
      setCamera((previous) =>
        revealPoint(previous, { width, height }, { x: selectedX, y: selectedY }),
      );
  }, [selectedX, selectedY, width, height]);
  useEffect(() => {
    if (jump) setCamera((previous) => panCamera(previous, { width, height }, jump));
  }, [jump, width, height]);
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    function wheel(event: WheelEvent) {
      const matrix = svg?.getScreenCTM();
      if (!matrix || !event.deltaY) return;
      event.preventDefault();
      const anchor = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      setCamera((previous) =>
        zoomCamera(previous, { width, height }, anchor, event.deltaY < 0 ? 1.18 : 1 / 1.18),
      );
    }
    svg.addEventListener('wheel', wheel, { passive: false });
    return () => svg.removeEventListener('wheel', wheel);
  }, [width, height]);

  const bounds = cameraBounds(camera, map);
  return {
    bounds,
    zoom: camera.zoom,
    ref,
    viewBox: `${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`,
    onPointerDown(event: PointerEvent) {
      if (event.button !== 0 || !event.isPrimary) return;
      const matrix = ref.current?.getScreenCTM();
      moved.current = false;
      if (!matrix?.a) return;
      drag.current = {
        id: event.pointerId,
        origin: { x: event.clientX, y: event.clientY },
        camera,
        scale: matrix.a,
      };
    },
    onPointerMove(event: PointerEvent) {
      const start = drag.current;
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.origin.x;
      const dy = event.clientY - start.origin.y;
      if (!moved.current && Math.hypot(dx, dy) < 5) return;
      if (!moved.current) ref.current?.setPointerCapture(event.pointerId);
      moved.current = true;
      setCamera(
        panCamera(start.camera, map, {
          x: start.camera.x - dx / start.scale,
          y: start.camera.y - dy / start.scale,
        }),
      );
    },
    onPointerUp() {
      drag.current = null;
    },
    onPointerCancel() {
      drag.current = null;
      moved.current = false;
    },
    onPointerLeave() {
      if (!moved.current) drag.current = null;
    },
    onClickCapture(event: MouseEvent) {
      if (moved.current && event.detail !== 0) event.stopPropagation();
      moved.current = false;
    },
    onKeyDown(event: KeyboardEvent) {
      if (event.target !== ref.current || event.altKey || event.ctrlKey || event.metaKey) return;
      const distance = bounds.width / 12;
      const offset = {
        ArrowUp: [0, -1],
        w: [0, -1],
        ArrowDown: [0, 1],
        s: [0, 1],
        ArrowLeft: [-1, 0],
        a: [-1, 0],
        ArrowRight: [1, 0],
        d: [1, 0],
      }[event.key];
      if (!offset) return;
      event.preventDefault();
      setCamera((previous) =>
        panCamera(previous, map, {
          x: previous.x + offset[0]! * distance,
          y: previous.y + offset[1]! * distance,
        }),
      );
    },
  };
}
