import 'react';

declare module 'react' {
  /** Allow CSS custom properties in inline styles, e.g. style={{ '--p': 40 }}. */
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined;
  }
}
