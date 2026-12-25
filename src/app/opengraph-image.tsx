import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { siteConfig } from '@/lib/site.config';

export const alt = `${siteConfig.brandName} custom grillz`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const logoData = await readFile(join(process.cwd(), 'public/images/logo.png'));
const logoSrc = Uint8Array.from(logoData).buffer;

export default async function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#0a0a0b',
          color: '#e8eaef',
          padding: '64px 72px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {/* @ts-expect-error Satori accepts ArrayBuffer/typed arrays for img src at runtime */}
          <img src={logoSrc} height={92} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 68, fontWeight: 700, lineHeight: 1.05 }}>
            Custom grillz
          </div>
          <div style={{ display: 'flex', marginTop: 18, fontSize: 32, color: '#c8ccd4' }}>
            {`Silver, gold, and platinum · ${siteConfig.location}`}
          </div>
        </div>
        <div style={{ display: 'flex', fontSize: 24, color: '#9a9ea8' }}>{siteConfig.domain}</div>
      </div>
    ),
    { ...size },
  );
}
