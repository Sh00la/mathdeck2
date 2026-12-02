import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { tokens } from '../../theme/tokens';

const MAX_PARTICLES = 40;

const FALLBACK_CONFETTI_COLORS = [
  tokens.colors.coral,
  tokens.colors.mint,
  tokens.colors.gold,
  tokens.colors.violet,
] as const;

function getActiveConfettiColors(): string[] {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
    return [...FALLBACK_CONFETTI_COLORS];
  }
  const styles = getComputedStyle(document.documentElement);
  const vars = ['--md-coral', '--md-mint', '--md-gold', '--md-violet'] as const;
  return vars.map((name, idx) => {
    const val = styles.getPropertyValue(name).trim();
    return val || FALLBACK_CONFETTI_COLORS[idx];
  });
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  rotation: number;
  vr: number;
  color: string;
  ageMs: number;
  lifeMs: number;
  isCircle: boolean;
}

export interface ParticleLayerHandle {
  burst: (x: number, y: number, count?: number) => void;
  clear: () => void;
}

export interface ParticleLayerProps {
  reducedMotion?: boolean;
}

export const ParticleLayer = forwardRef<ParticleLayerHandle, ParticleLayerProps>(
  function ParticleLayer({ reducedMotion = false }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const particlesRef = useRef<ConfettiParticle[]>([]);
    const rafIdRef = useRef<number>(0);
    const lastFrameTsRef = useRef<number>(0);
    const reducedMotionRef = useRef(reducedMotion);
    reducedMotionRef.current = reducedMotion;

    const stopLoop = useCallback(() => {
      if (rafIdRef.current !== 0) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = 0;
      }
      lastFrameTsRef.current = 0;
    }, []);

    const clearCanvas = useCallback(() => {
      particlesRef.current = [];
      stopLoop();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }, [stopLoop]);

    useEffect(() => {
      if (reducedMotion) {
        clearCanvas();
      }
    }, [reducedMotion, clearCanvas]);

    useEffect(() => {
      const resize = () => {
        const canvas = canvasRef.current;
        if (!canvas || typeof window === 'undefined') return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = window.innerWidth;
        const height = window.innerHeight;
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      };
      resize();
      window.addEventListener('resize', resize);
      return () => {
        window.removeEventListener('resize', resize);
        stopLoop();
      };
    }, [stopLoop]);

    const tick = useCallback(
      (ts: number) => {
        const canvas = canvasRef.current;
        if (!canvas || reducedMotionRef.current) {
          clearCanvas();
          return;
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          stopLoop();
          return;
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const dt =
          lastFrameTsRef.current === 0
            ? 16
            : Math.min(48, Math.max(4, ts - lastFrameTsRef.current));
        lastFrameTsRef.current = ts;
        const dtSec = dt / 1000;

        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.scale(dpr, dpr);

        const nextParticles: ConfettiParticle[] = [];
        for (const p of particlesRef.current) {
          p.ageMs += dt;
          if (p.ageMs >= p.lifeMs) continue;

          p.vy += 420 * dtSec;
          p.vx *= 0.985;
          p.x += p.vx * dtSec;
          p.y += p.vy * dtSec;
          p.rotation += p.vr * dtSec;

          const progress = p.ageMs / p.lifeMs;
          const alpha = progress < 0.65 ? 1 : 1 - (progress - 0.65) / 0.35;
          const scale = 1 - progress * 0.3;

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.scale(scale, scale);
          ctx.fillStyle = p.color;

          if (p.isCircle) {
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const w = p.size;
            const h = p.size * p.aspect;
            ctx.fillRect(-w / 2, -h / 2, w, h);
          }
          ctx.restore();

          nextParticles.push(p);
        }

        ctx.restore();
        particlesRef.current = nextParticles;

        if (nextParticles.length > 0) {
          rafIdRef.current = window.requestAnimationFrame(tick);
        } else {
          stopLoop();
        }
      },
      [clearCanvas, stopLoop]
    );

    const burst = useCallback(
      (x: number, y: number, count = 12) => {
        if (reducedMotionRef.current) return;
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;

        const clampedCount = Math.max(10, Math.min(14, Math.round(count)));
        const existing = particlesRef.current;
        if (existing.length + clampedCount > MAX_PARTICLES) {
          const overflow = existing.length + clampedCount - MAX_PARTICLES;
          existing.splice(0, overflow);
        }

        const colors = getActiveConfettiColors();

        for (let i = 0; i < clampedCount; i++) {
          const angle =
            (Math.PI * 2 * i) / clampedCount + (Math.random() - 0.5) * 0.45;
          const speed = 110 + Math.random() * 145;
          existing.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 75,
            size: 5 + Math.random() * 3.5,
            aspect: 0.55 + Math.random() * 0.35,
            rotation: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 11,
            color: colors[i % colors.length],
            ageMs: 0,
            lifeMs: 520 + Math.random() * 180,
            isCircle: i % 4 === 0,
          });
        }

        if (rafIdRef.current === 0) {
          lastFrameTsRef.current = 0;
          rafIdRef.current = window.requestAnimationFrame(tick);
        }
      },
      [tick]
    );

    useImperativeHandle(
      ref,
      () => ({
        burst,
        clear: clearCanvas,
      }),
      [burst, clearCanvas]
    );

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40"
      />
    );
  }
);
