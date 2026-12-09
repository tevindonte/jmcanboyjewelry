import { siteConfig } from '@/lib/site.config';

export const metadata = {
  title: 'Coming soon',
  robots: { index: false, follow: false },
};

export default function ComingSoonPage() {
  return (
    <main id="main" tabIndex={-1} className="flex min-h-dvh flex-col items-center justify-center px-4 text-center outline-none">
      <p className="absolute top-0 left-0 right-0 border-b border-border bg-bg-elevated px-4 py-1.5 text-center text-xs text-silver">
        Free shipping on every order.
      </p>
      <p className="font-display text-xs font-semibold tracking-[0.2em] text-steel uppercase">
        {siteConfig.brandName}
      </p>
      <h1 className="mt-6 font-display text-4xl font-bold tracking-tight text-silver-bright sm:text-6xl">
        Coming soon
      </h1>
      <p className="mt-4 max-w-md text-text-muted">
        Custom sterling silver grillz. Private for now. Check back soon.
      </p>
    </main>
  );
}
