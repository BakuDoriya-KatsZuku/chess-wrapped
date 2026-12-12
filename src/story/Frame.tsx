import { useEffect, useState, type ReactNode } from 'react';
import type { FrameTone, Gradient, Layout } from './types';

const SIZE: Record<Layout, { w: number; h: number }> = {
  mobile: { w: 390, h: 844 },
  desktop: { w: 1440, h: 900 },
};

/** Picks the layout from the viewport: desktop when the window is wide and landscape. */
export function useLayout(): Layout {
  const get = (): Layout =>
    typeof window !== 'undefined' && window.innerWidth >= 900 && window.innerWidth > window.innerHeight
      ? 'desktop'
      : 'mobile';
  const [layout, setLayout] = useState<Layout>(get);
  useEffect(() => {
    const onResize = () => setLayout(get());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return layout;
}

function useScale(layout: Layout): number {
  const calc = () => {
    const { w, h } = SIZE[layout];
    return Math.min(window.innerWidth / w, window.innerHeight / h);
  };
  const [scale, setScale] = useState(calc);
  useEffect(() => {
    const onResize = () => setScale(calc());
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);
  return scale;
}

interface FrameProps {
  layout: Layout;
  gradient: Gradient;
  tone: FrameTone;
  children: ReactNode;
  /** Extra class names on the frame, e.g. a card-specific root class. */
  className?: string;
}

/**
 * Renders the fixed-size design frame (390x844 or 1440x900) and scales it to fit the window,
 * so every screen keeps the exact layout of the approved mockups.
 */
export function Frame({ layout, gradient, tone, children, className }: FrameProps) {
  const scale = useScale(layout);
  const { w, h } = SIZE[layout];
  return (
    <div className="cw-viewport">
      <div style={{ width: w * scale, height: h * scale }}>
        <div
          className={`cw-frame cw-frame--${layout} cw-bg-${gradient} cw-tone-${tone} ${className ?? ''}`}
          style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
