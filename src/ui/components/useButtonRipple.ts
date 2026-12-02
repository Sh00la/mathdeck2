import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { useReducedMotion } from 'motion/react';
import { useSettings } from '../../state/settingsStore';

export interface RippleItem {
  id: number;
  left: number;
  top: number;
  size: number;
}

export function useButtonRipple(disabled: boolean) {
  const { settings } = useSettings();
  const osReducedMotion = useReducedMotion();
  const reduceMotion = settings.reduceMotion || Boolean(osReducedMotion);

  const [ripples, setRipples] = useState<RippleItem[]>([]);
  const nextIdRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const lastPointerTsRef = useRef(0);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };
  }, []);

  const spawnRippleAt = useCallback(
    (el: HTMLElement, clientX?: number, clientY?: number) => {
      if (disabled || reduceMotion) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const size = Math.max(rect.width, rect.height) * 2.1;
      const hasCoords =
        typeof clientX === 'number' &&
        typeof clientY === 'number' &&
        (clientX !== 0 || clientY !== 0);
      const cx = hasCoords ? clientX - rect.left : rect.width / 2;
      const cy = hasCoords ? clientY - rect.top : rect.height / 2;

      const id = ++nextIdRef.current;
      const item: RippleItem = {
        id,
        left: cx - size / 2,
        top: cy - size / 2,
        size,
      };

      setRipples((prev) => [...prev.slice(-2), item]);

      const timerId = window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 420);
      timersRef.current.push(timerId);
    },
    [disabled, reduceMotion]
  );

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      lastPointerTsRef.current = performance.now();
      spawnRippleAt(event.currentTarget, event.clientX, event.clientY);
    },
    [spawnRippleAt]
  );

  const onKeyboardFallbackClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      if (event.detail === 0 && performance.now() - lastPointerTsRef.current > 250) {
        spawnRippleAt(event.currentTarget);
      }
    },
    [spawnRippleAt]
  );

  return {
    ripples: reduceMotion ? [] : ripples,
    onPointerDown,
    onKeyboardFallbackClick,
  };
}
