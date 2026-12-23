import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Client components must not import server modules that pull node-appwrite
 * (node:net) or other Node-only SDKs into the browser bundle.
 */
const FORBIDDEN_VALUE_IMPORTS = [
  '@/lib/admin-notify',
  '@/lib/db',
  '@/lib/auth',
  '@/lib/stripe',
  '@/lib/email',
  '@/lib/settings',
  '@/lib/foundry-rates',
  '@/lib/kit-sources',
  '@/lib/referral',
  '@/lib/signed-download',
  '@/lib/security-alerts',
  '@/lib/rate-limit',
  '@/lib/images',
  '@/lib/appwrite/admin',
  '@/lib/appwrite/ids',
  '@/lib/metals/provider',
  '@/lib/shipping-reminder',
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith('.test.ts')) out.push(full);
  }
  return out;
}

function isUseClient(src: string): boolean {
  return /^\s*['"]use client['"]/.test(src);
}

function valueImportNeedles(mod: string): string[] {
  return [`from '${mod}'`, `from "${mod}"`];
}

describe('admin and order client isolation', () => {
  it('use client files do not value-import server-only modules', () => {
    const files = walk(resolve(process.cwd(), 'src'));
    const leaks: string[] = [];
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      if (!isUseClient(src)) continue;
      for (const mod of FORBIDDEN_VALUE_IMPORTS) {
        for (const needle of valueImportNeedles(mod)) {
          if (!src.includes(needle)) continue;
          const typeOnly = new RegExp(
            `import\\s+type\\s+[\\s\\S]*?${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
          );
          if (typeOnly.test(src)) continue;
          leaks.push(`${file} imports ${mod}`);
        }
      }
    }
    expect(leaks).toEqual([]);
  });

  it('admin order client UI reads shipping helpers from the client-safe module', () => {
    const detail = readFileSync(
      resolve(process.cwd(), 'src/components/admin/AdminOrderDetail.tsx'),
      'utf8',
    );
    const kit = readFileSync(
      resolve(process.cwd(), 'src/components/admin/AdminOrderKitPanel.tsx'),
      'utf8',
    );
    expect(detail).toContain("from '@/lib/shipping-address'");
    expect(kit).toContain("from '@/lib/shipping-address'");
    expect(detail).not.toContain("from '@/lib/admin-notify'");
    expect(kit).not.toContain("from '@/lib/admin-notify'");
  });

  it('admin order list does not send shipping reminders', () => {
    const listRoute = readFileSync(
      resolve(process.cwd(), 'src/app/api/admin/orders/route.ts'),
      'utf8',
    );
    expect(listRoute).not.toContain('sendDueShippingAddressReminders');
    expect(listRoute).not.toContain('shipping-reminder');
  });
});
