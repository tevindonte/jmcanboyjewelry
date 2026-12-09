import { redirect } from 'next/navigation';
import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { AdminFoundryRatesPanel } from '@/components/admin/AdminFoundryRatesPanel';

export const metadata = { title: 'Foundry rates', robots: { index: false, follow: false } };

export default async function AdminFoundryRatesPage() {
  const auth = await requireAdmin();
  if (!auth.ok) redirect('/admin/login');

  return (
    <>
      <div className="border-b border-border px-4 py-3">
        <Link href="/admin" className="text-sm text-steel hover:text-silver">
          ← Admin
        </Link>
      </div>
      <AdminFoundryRatesPanel />
    </>
  );
}
