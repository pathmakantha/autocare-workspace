import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { SITE_NAME } from '@/lib/site';

export const dynamic = 'force-static';

export async function GET() {
  const logo = await readFile(join(process.cwd(), 'public/brand/riyalog-icon.png'));
  return new ImageResponse(
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 82, width: '100%', height: '100%', background: '#F4F8FF', color: '#0B2239', borderBottom: '16px solid #2563EB' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 28, fontSize: 95, fontWeight: 700 }}>
        {/* ImageResponse renders this image directly at export time. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/png;base64,${logo.toString('base64')}`} width={116} height={116} alt="" />
        {SITE_NAME}
      </div>
      <div style={{ display: 'flex', marginTop: 35, fontSize: 48 }}>Vehicle care for Sri Lanka</div>
      <div style={{ display: 'flex', marginTop: 16, fontSize: 27, color: '#345471' }}>Service history, renewal reminders and Fuel Pass</div>
    </div>,
    { width: 1200, height: 630 },
  );
}
