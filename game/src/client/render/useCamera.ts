import { useEffect, useRef, useState } from 'preact/hooks';
import { cameraBounds, initialCamera, panCamera, revealPoint, zoomCamera } from './camera.ts';
import type { Camera, Point } from './camera.ts';

export function useCamera(
  width: number,
  height: number,
  selection: Point | null,
  jump?: Point,
  edgeScroll = false,
  cameraAction?: (
    event: KeyboardEvent,
  ) => 'up' | 'down' | 'left' | 'right' | 'zoomIn' | 'zoomOut' | undefined,
) {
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
  useEffect(() => {
    const svg = ref.current;
    if (!edgeScroll || !svg) return;
    let frame = 0;
    let point: Point | undefined;
    let previous = 0;
    function stop() {
      cancelAnimationFrame(frame);
      frame = previous = 0;
      point = undefined;
    }
    function step(now: number) {
      frame = 0;
      if (!point || !svg || document.querySelector('dialog[open]')) {
        stop();
        return;
      }
      const { left, right, top, bottom } = svg.getBoundingClientRect();
      const { x, y } = point;
      if (x < left || x > right || y < top || y > bottom) return stop();
      const dx = x - left < 16 ? -1 : right - x < 16 ? 1 : 0;
      const dy = y - top < 16 ? -1 : bottom - y < 16 ? 1 : 0;
      if (!dx && !dy) return stop();
      if (previous) {
        const scale = svg.getScreenCTM()?.a ?? 1;
        const distance = (Math.min(now - previous, 50) * 0.35) / scale;
        setCamera((camera) => {
          const next = panCamera(
            camera,
            { width, height },
            {
              x: camera.x + dx * distance,
              y: camera.y + dy * distance,
            },
          );
          return next.x === camera.x && next.y === camera.y ? camera : next;
        });
      }
      previous = now;
      frame = requestAnimationFrame(step);
    }
    function move(event: PointerEvent) {
      if (event.buttons || event.pointerType !== 'mouse') return stop();
      point = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(step);
    }
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerleave', stop);
    svg.addEventListener('pointerdown', stop);
    window.addEventListener('blur', stop);
    return () => {
      stop();
      svg.removeEventListener('pointermove', move);
      svg.removeEventListener('pointerleave', stop);
      svg.removeEventListener('pointerdown', stop);
      window.removeEventListener('blur', stop);
    };
  }, [width, height, edgeScroll]);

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
      if (event.target !== ref.current) return;
      const action = cameraAction?.(event);
      if (action === 'zoomIn' || action === 'zoomOut') {
        event.preventDefault();
        setCamera((previous) =>
          zoomCamera(previous, map, previous, action === 'zoomIn' ? 1.18 : 1 / 1.18),
        );
        return;
      }
      const distance = bounds.width / 12;
      const dx = Number(action === 'right') - Number(action === 'left');
      const dy = Number(action === 'down') - Number(action === 'up');
      if (!dx && !dy) return;
      event.preventDefault();
      setCamera((previous) =>
        panCamera(previous, map, {
          x: previous.x + dx * distance,
          y: previous.y + dy * distance,
        }),
      );
    },
  };
}
