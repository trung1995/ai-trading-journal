// Brand colours and the logo mark, for images generated with ImageResponse (OG image, favicon).
// ImageResponse cannot read CSS variables, so the colours are repeated from globals.css.
export const BRAND = {
  primary: '#1E56C8',
  background: '#F6F5F2',
  foreground: '#15171C',
  muted: '#5B5F68',
};

// lucide "trending-up", the same mark as in the app header.
export function TrendMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  );
}