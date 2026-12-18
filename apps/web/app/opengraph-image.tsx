import { ImageResponse } from 'next/og';
import { BRAND, TrendMark } from '@/lib/brand';

export const alt = 'Trading Journal — an AI coach that checks every trade against your plan';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// The card LinkedIn, Telegram and Slack show when the link is shared.
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: BRAND.background,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              background: BRAND.primary,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TrendMark size={44} />
          </div>
          <span style={{ fontSize: 40, fontWeight: 600, color: BRAND.foreground }}>Trading Journal</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <span style={{ fontSize: 66, fontWeight: 700, color: BRAND.foreground, lineHeight: 1.1 }}>
            An AI coach that checks every trade against your plan
          </span>
          <span style={{ fontSize: 30, color: BRAND.muted }}>
            Log trades by voice · Reviews with sources · Try the demo, no sign-up
          </span>
        </div>
      </div>
    ),
    size,
  );
}