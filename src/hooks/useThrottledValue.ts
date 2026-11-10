// useThrottledValue.ts
// Samples a fast-changing value at a fixed interval. With intervalMs null it returns
// the live value untouched, so normal mode has no extra renders or timers.

import { useEffect, useRef, useState } from 'react';

export function useThrottledValue<T>(value: T, intervalMs: number | null): T {
  const [sampled, setSampled] = useState<T>(value);
  const latest = useRef<T>(value);
  latest.current = value;

  useEffect(() => {
    if (intervalMs === null) return;
    const id = setInterval(() => {
      // setState bails out when the reference is unchanged, so idle ticks do not re-render.
      setSampled(() => latest.current);
    }, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return intervalMs === null ? value : sampled;
}
