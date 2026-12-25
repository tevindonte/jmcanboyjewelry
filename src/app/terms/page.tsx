import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { siteConfig } from '@/lib/site.config';
import { isFoundingDiscountActive, pricing } from '@/lib/pricing.config';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Terms',
  description:
    'Terms for ordering custom grillz from JMCANBOY Jewelry, including deposits, kit fees, refunds, and turnaround.',
  path: '/terms',
});

/**
 * DRAFT — needs review by someone qualified before launch.
 * Not legal advice. Flag for attorney / qualified review.
 */
export default function TermsPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="mx-auto max-w-2xl px-4 py-16 prose-invert outline-none">
        <p className="text-xs text-steel-dim">
          Draft · version {siteConfig.termsVersion} · needs qualified review before launch
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-silver-bright">Terms</h1>
        <p className="mt-4 text-sm leading-relaxed text-text-muted">
          These terms cover custom sterling silver grillz from {siteConfig.brandName} (
          {siteConfig.domain}). This is cosmetic jewelry, not a dental or medical product.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          Placing an order means you have read and acknowledge our{' '}
          <a href="/disclaimer" className="text-silver underline">
            Disclaimer &amp; Care
          </a>{' '}
          page.
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Deposit &amp; kit fee</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          The deposit is non-refundable once design work starts <em>or</em> once the impression kit
          has shipped, whichever comes first. Before that point, contact us and we&apos;ll work
          with you.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          When we provide kit materials, a mailed kit or materials when we meet in{' '}
          {siteConfig.location}, we add a ${pricing.kitFee ?? 35} kit fee inside your deposit,
          charged on top of the grill price (not credited). That kit fee is non-refundable once the
          kit ships or we hand you the materials. A dentist scan has no kit fee, unless we provide
          kit materials.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          The remaining balance is due before your piece ships.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          If your impression is unusable, we&apos;ll tell you why and send one replacement kit with
          no second kit fee. Additional replacement kits are ${pricing.kitFee ?? 25} each. In-person retakes are free.
          If a finished sterling
          silver piece doesn&apos;t fit because of our work, we&apos;ll adjust or remake it once at
          no charge. If the problem is from an unusable or rushed impression, a remake is quoted
          separately.
        </p>

        <h2
          id="refunds"
          className="mt-10 scroll-mt-20 font-display text-xl text-silver-bright"
        >
          Refunds &amp; cancellations
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          Every piece is custom made to your impression, so finished pieces are final sale and
          can&apos;t be returned for a refund. If it doesn&apos;t fit because of our work, we&apos;ll
          adjust or remake it once, as described above.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          Cancelling before design starts and before the kit ships: full refund. After that, the
          deposit and kit fee are non-refundable as described above.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          If we can&apos;t make your piece, we&apos;ll refund what you paid for anything we
          haven&apos;t delivered.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          The remaining balance is due before your piece ships. It is refundable only if we cancel
          the order.
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">
          Gold, platinum, plating and stones
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          These are quoted per order. Metal cost is paid upfront. Once casting starts the metal
          cost is non-refundable, and remakes in gold or platinum are not free unless your quote
          says so. Plating and stones are available on request only.
        </p>

        {isFoundingDiscountActive() && (
          <>
            <h2 className="mt-10 font-display text-xl text-silver-bright">
              Early clients &amp; media
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              I&apos;m early in production. Expect a fit check and possible small adjustments. If
              it doesn&apos;t fit, I&apos;ll adjust or remake it per the policy above. Any
              early-client discount is conditional on agreeing that I may film and post your
              impression, fit, and results. To revoke consent for <em>future</em> posts, email{' '}
              {siteConfig.contactEmail}. Posts already up may stay.
            </p>
          </>
        )}

        <h2 className="mt-10 font-display text-xl text-silver-bright">Shipping</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          Finished grills ship free. Gold and platinum orders ship insured with signature. We do
          not add a shipping charge to the price.
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Turnaround</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          {siteConfig.turnaround} That is an estimate, not a guarantee. Custom metalwork has
          variables: molds, casting, polishing. We will keep you posted on your order page.
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Fit and the preview</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          The 3D builder is a style preview, not a scan of your mouth. Fit comes from your mold. If
          you rush the impression, the piece will show it.
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Care</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          Sterling silver tarnishes. Not for eating or sleeping in. See the{' '}
          <a href="/care" className="text-silver underline">
            care card
          </a>
          .
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Contact</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          {siteConfig.contactEmail} · {siteConfig.contactPhoneDisplay} ·{' '}
          {siteConfig.location}
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
