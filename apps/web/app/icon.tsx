import { ImageResponse } from 'next/og';
import { BRAND, TrendMark } from '@/lib/brand';

export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

// The browser-tab icon: the app's logo instead of the Next.js default.
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 8,
          background: BRAND.primary,
        }}
      >
        <TrendMark size={22} />
      </div>
    ),
    size,
  );
}