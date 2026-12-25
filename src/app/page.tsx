import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteLogo } from '@/components/SiteLogo';
import { HeroGrill } from '@/components/HeroGrill';
import { FaqAccordion } from '@/components/FaqAccordion';
import { JsonLd } from '@/components/JsonLd';
import { siteConfig } from '@/lib/site.config';
import { preciousGrillUsd } from '@/lib/pricing';
import { getCachedPreciousSpecs } from '@/lib/foundry-rates';
import { buildFaq } from '@/lib/faq';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  breadcrumbJsonLd,
  faqJsonLd,
  pageMetadata,
  productJsonLd,
} from '@/lib/seo';

const STEPS = [
  { title: 'Impression', body: 'You take your own impression, or send a dentist scan.' },
  { title: 'Scan', body: 'Your mold becomes the fit source of truth.' },
  { title: 'Print', body: 'Resin model of your design on your arch.' },
  { title: 'Cast', body: 'Silver, gold, or platinum, cast from your mold.' },
  { title: 'Polish', body: 'Brushed or polished finish, cleaned up.' },
  { title: 'Ship', body: 'Out the door with a care card.' },
];

export const metadata = pageMetadata({
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  path: '/',
  absoluteTitle: true,
});

export default async function HomePage() {
  const top6Gold10k =
    preciousGrillUsd({
      metal: 'gold',
      karat: 10,
      toothCount: 6,
      deepCutCount: 0,
      specs: await getCachedPreciousSpecs(),
    }) ?? 0;
  const FAQ = buildFaq(top6Gold10k);
  return (
    <>
      <JsonLd data={productJsonLd()} />
      <JsonLd data={faqJsonLd(FAQ)} />
      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }])} />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        {/* Hero — brand + copy left (desktop), model right / below */}
        <section className="relative overflow-x-clip bg-gradient-to-br from-bg via-bg-soft to-bg lg:min-h-[100dvh]">
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              // Soft wash behind the right-column arch center
              background:
                'radial-gradient(ellipse 55% 45% at 75% 50%, rgba(192,198,210,0.14), transparent 62%)',
            }}
          />
          <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-4 px-4 pb-10 pt-24 sm:gap-6 lg:min-h-[100dvh] lg:grid-cols-2 lg:gap-12 lg:pb-16 lg:pt-24">
            <div className="order-1 z-10 flex flex-col justify-center lg:order-1">
              <SiteLogo className="h-16 w-auto" />
              <h1 className="mt-3 max-w-xl font-display text-4xl font-bold leading-[1.05] tracking-tight text-silver-bright sm:text-5xl lg:text-6xl">
                Custom grillz in silver, gold, and platinum
              </h1>
              <p className="mt-2 text-sm font-medium tracking-wide text-silver">
                Made to fit from your mold. Based in {siteConfig.location}.
              </p>
              <p className="mt-4 max-w-md text-base text-text-muted sm:text-lg">
                Pick your teeth. Pay a deposit. Send your mold. Removable jewelry
                only. Stones upon request.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/build"
                  className="rounded-md bg-silver-bright px-6 py-3 text-sm font-semibold text-bg hover:bg-silver"
                >
                  Design Your Grillz
                </Link>
              </div>
              <p className="mt-3 text-sm text-text-muted">
                Free to design. No payment until you approve your quote.
              </p>
            </div>
            <div className="order-2 relative isolate flex h-[min(88vw,520px)] min-h-[360px] w-full min-w-0 items-center justify-center self-center bg-transparent pb-4 lg:h-[min(68vh,620px)] lg:max-h-[calc(100dvh-8rem)] lg:pb-0">
              <HeroGrill />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20">
          <h2 className="font-display text-3xl font-bold text-silver-bright">How it works</h2>
          <p className="mt-2 max-w-lg text-text-muted">
            From mold to metal. No shortcuts on fit.{' '}
            <Link href="/kit" className="text-silver underline underline-offset-2 hover:text-silver-bright">
              Impression kit steps
            </Link>
            {' · '}
            <Link href="/build" className="text-silver underline underline-offset-2 hover:text-silver-bright">
              Design your grillz
            </Link>
            .
          </p>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <p className="font-display text-xs tracking-widest text-steel-dim">
                  {String(i + 1).padStart(2, '0')}
                </p>
                <h3 className="mt-2 font-display text-xl text-silver-bright">{step.title}</h3>
                <p className="mt-1 text-sm text-text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {siteConfig.tiktokClips.length > 0 && (
          <section
            className="border-y border-border/60 bg-gradient-to-b from-bg via-bg-soft/40 to-bg py-16"
            aria-labelledby="tiktok-heading"
          >
            <div className="mx-auto max-w-6xl px-4">
              <h2
                id="tiktok-heading"
                className="font-display text-3xl font-bold text-silver-bright"
              >
                Watch the work
              </h2>
              <p className="mt-2 max-w-xl text-text-muted">
                Real bench clips from TikTok: process and the maker story, not ads.
              </p>
              <ul className="mt-10 grid justify-items-center gap-10 sm:grid-cols-2 sm:justify-items-stretch sm:gap-8">
                {siteConfig.tiktokClips.map((clip) => (
                  <li key={clip.id} className="w-full max-w-[325px] sm:max-w-none">
                    <figure>
                      <div className="overflow-hidden rounded-lg border border-border bg-bg-elevated">
                        <div className="relative mx-auto aspect-[9/16] w-full max-w-[325px]">
                          <iframe
                            src={`https://www.tiktok.com/player/v1/${clip.id}?music_info=1&description=1`}
                            title={clip.title}
                            className="absolute inset-0 h-full w-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                            loading="lazy"
                          />
                        </div>
                      </div>
                      <figcaption className="mt-3 space-y-1">
                        <p className="text-xs font-medium tracking-wide text-silver uppercase">
                          {clip.viewsLabel}
                        </p>
                        <p className="text-sm leading-relaxed text-text-muted">{clip.caption}</p>
                      </figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
              <p className="mt-8 text-sm text-steel">
                More on{' '}
                <a
                  href={siteConfig.socials.tiktok}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-silver underline underline-offset-2 hover:text-silver-bright"
                >
                  TikTok
                  <span className="sr-only"> (opens in a new window)</span>
                </a>
                .
              </p>
            </div>
          </section>
        )}

        <section className="mx-auto max-w-6xl px-4 py-16" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="font-display text-3xl font-bold text-silver-bright">
            FAQ
          </h2>
          <FaqAccordion items={FAQ} />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
