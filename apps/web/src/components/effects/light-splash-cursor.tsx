'use client';

import { useEffect, useState } from 'react';
import SplashCursor from '@/components/effects/splash-cursor';

export function LightSplashCursor({
  mode = 'fixed',
  className,
  canvasClassName,
}: {
  mode?: 'fixed' | 'absolute';
  className?: string;
  canvasClassName?: string;
}) {
  const [isEnabled, setIsEnabled] = useState(false);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasFinePointer = window.matchMedia('(pointer:fine)').matches;
    setIsEnabled(!prefersReducedMotion && hasFinePointer);
  }, []);

  if (!isEnabled) return null;

  return (
    <SplashCursor
      SIM_RESOLUTION={96}
      DYE_RESOLUTION={1024}
      DENSITY_DISSIPATION={3.8}
      VELOCITY_DISSIPATION={2.4}
      PRESSURE={0.07}
      PRESSURE_ITERATIONS={18}
      CURL={2}
      SPLAT_RADIUS={0.16}
      SPLAT_FORCE={4200}
      COLOR_UPDATE_SPEED={6}
      SHADING
      TRANSPARENT
      BACK_COLOR={{ r: 0.97, g: 0.99, b: 1 }}
      mode={mode}
      className={className}
      canvasClassName={canvasClassName}
      COLOR_PALETTE={[
        { r: 0.28, g: 0.72, b: 1.0 },
        { r: 0.46, g: 0.86, b: 1.0 },
        { r: 0.52, g: 0.79, b: 1.0 },
        { r: 0.66, g: 0.9, b: 1.0 },
      ]}
    />
  );
}
