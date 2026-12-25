import { SiteHeader } from '@/components/SiteHeader';
import { siteConfig } from '@/lib/site.config';
import { SiteFooter } from '@/components/SiteFooter';
import { OrderClient } from '@/components/OrderClient';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Your order',
  description: 'Private order page for a JMCANBOY Jewelry grillz order.',
  path: '/order',
  index: false,
});

export default async function OrderPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="mx-auto max-w-lg px-4 py-16 outline-none">
        <h1 className="font-display text-3xl font-bold text-silver-bright">Your order</h1>
        <p className="mt-2 text-sm text-text-muted">
          Magic link. No account needed. Bookmark this page.
        </p>
        <p className="mt-2 text-sm text-text-muted">
          Finished grills ship free. Gold and platinum orders ship insured with signature.
        </p>
        <p className="mt-2 text-sm text-text-muted">
          {siteConfig.turnaround} That is an estimate, not a guarantee.
        </p>
        <div className="mt-8">
          <OrderClient token={token} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
