import { useEffect, useRef, type ReactNode } from 'react';

/** Takes focus when a page appears, so keyboard and screen reader users know it changed. */
export function Heading({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <h1 ref={ref} tabIndex={-1}>
      {children}
    </h1>
  );
}
