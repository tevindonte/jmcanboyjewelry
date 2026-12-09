import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { HeroGrill } from '@/components/HeroGrill';
import { FaqAccordion } from '@/components/FaqAccordion';
import { siteConfig } from '@/lib/site.config';
import { isFoundingDiscountActive, pricing } from '@/lib/pricing.config';
import { preciousGrillUsd, silverGrillUsd } from '@/lib/pricing';
import { getCachedPreciousSpecs } from '@/lib/foundry-rates';

const STEPS = [
  { title: 'Impression', body: 'You take your own impression, or send a dentist scan.' },
  { title: 'Scan', body: 'Your mold becomes the fit source of truth.' },
  { title: 'Print', body: 'Resin model of your design on your arch.' },
  { title: 'Cast', body: 'Silver, gold, or platinum, cast from your mold.' },
  { title: 'Polish', body: 'Brushed or polished finish, cleaned up.' },
  { title: 'Ship', body: 'Out the door with a care card.' },
];

const sixOnSixPlain = silverGrillUsd(12, 0) ?? 0;
const sixOnSixGrillDeposit = Math.round((sixOnSixPlain * pricing.depositPercent) / 100);
const sixOnSixDue = sixOnSixGrillDeposit + (pricing.kitFee ?? 0);
const sixOnSixBalance = sixOnSixPlain - sixOnSixGrillDeposit;

function buildFaq(top6Gold10k: number) {
  return [
  {
    q: 'What do you make?',
    a: `Custom removable grillz, made from your mold so they fit your teeth. Sterling silver, gold (10k, 14k, 18k, 22k), or platinum. Priced by how many teeth you pick: top, bottom, or both. Common sets: top 6, top 8, 6 on 6, 8 on 8. Hand-finished and polished. Not dental work, not permanent / fixed grills.`,
  },
  {
    q: 'What styles and silver prices?',
    a: `Silver is priced by the number of teeth, from $${pricing.minimumOrder} for 1 or 2 teeth up to $${silverGrillUsd(16, 0)} for 8 on 8. Plain is a full cap. Window (open face with a rim) is the same price as plain. Deep cut (horizontal grooves) adds $${pricing.deepCutPerToothUsd} a tooth, up to $${pricing.deepCutCapUsd}. Cuts and textures (diamond cut, trillion, starburst, star dust) add the same $${pricing.deepCutPerToothUsd} a tooth, up to $${pricing.deepCutCapUsd}. A top 6 plain set is $${silverGrillUsd(6, 0)}. A 6 on 6 plain set is $${sixOnSixPlain}. Minimum order $${pricing.minimumOrder}. Black finish adds $${pricing.finishAddOnUsd.black}. Gold plating on silver adds $${pricing.finishAddOnUsd.gold_plated} and a few days. Touch-ups later are about $20.`,
  },
  {
    q: 'What about gold, platinum, plating, or stones?',
    a: `Plain gold and platinum are priced online. White, yellow, and rose gold are the same price. A top 6 plain 10k set is $${top6Gold10k}. Window, deep cut, and cuts or textures on gold or platinum are a quote: you see a ballpark, then save and request a quote. The price is for average-size teeth. If your scan is much heavier, we tell you before we cast. Not dental gold, not permanent. Stones (diamond, CZ, moissanite, etc.) are upon request.`,
  },
  {
    q: 'Do you do diamond cuts, trillion cuts, starburst, or star dust?',
    a: `On silver, they add $${pricing.deepCutPerToothUsd} a tooth, up to $${pricing.deepCutCapUsd}, and that price checks out. On gold or platinum they are a quote, and you see a ballpark first. Fine detail can soften a little when a piece is cast and polished.`,
  },
  {
    q: 'How does ordering work?',
    a: `Build your set online, pay the silver deposit at checkout, then send your mold. Every customer takes their own impression, including customers who meet us in person in ${siteConfig.location}. We provide the materials, written instructions, a how-to video, and voice guidance. We do not place, hold, or position the tray in your mouth. You may also send a dentist scan (STL, OBJ, or PLY) instead. We cast and finish from that mold. The remaining grill balance is due before your piece ships.`,
  },
  {
    q: 'How does the deposit and kit fee work?',
    a: `${pricing.depositPercent}% of the grill, plus $${pricing.kitFee} in that deposit when we provide kit materials (mailed or in person). The kit is charged on top of the grill, not credited. The same rule is used for silver, gold, and platinum. Example: 6 on 6 plain silver ($${sixOnSixPlain}) with a kit: deposit $${sixOnSixDue} ($${sixOnSixGrillDeposit} + $${pricing.kitFee}), balance $${sixOnSixBalance}. A dentist scan has no kit fee, unless we provide kit materials. See Terms for when the deposit / kit fee become non-refundable.`,
  },
  {
    q: 'How does the mail kit and return label work?',
    a: `The kit is $${pricing.kitFee}, charged on top of the grill (not credited). The same fee applies when we provide kit materials in person. The kit and the prepaid return label can arrive separately: the label is emailed as a PDF, or as a QR code the Post Office can print if you have no printer. Put the impression in the kit's box or a padded envelope, stick on the label, drop it off at USPS. You don't pay to ship it back. Mail it back within a day or two of taking the impression. A dentist scan has no kit fee, unless we provide kit materials.`,
  },
  {
    q: 'Do I need a dentist?',
    a: 'No. You take your own impression with our kit and instructions, or send a dentist scan (STL, OBJ, or PLY). If we meet in person, we can coach you by voice, but you place the tray yourself. Fit comes from the mold or scan, not the 3D preview on the site.',
  },
  {
    q: 'Do you take my impression?',
    a: 'No. You take it yourself with our kit and instructions, or send a dentist scan. If we meet in person, we can coach you by voice, but you place the tray yourself.',
  },
  {
    q: 'Is shipping free?',
    a: 'Finished grills ship free. Gold and platinum orders ship insured with signature. Shipping is included in the price.',
  },
  {
    q: 'How long does it take?',
    a: `${siteConfig.turnaround} That is an estimate, not a guarantee. No rush or event-date promises. If you have a date, tell us and we will say honestly whether it is realistic.`,
  },
  {
    q: 'Can I eat or sleep in them?',
    a: 'No. Take them out to eat and sleep. Clean with warm soapy water and a soft toothbrush; shine with a silver polishing cloth. Sterling can tarnish over time. Gold and platinum do not tarnish like sterling. Same gentle cleaning, same out-for-meals-and-sleep rule. More on the care page.',
  },
  {
    q: 'What if the impression or piece has a problem?',
    a: `If your impression is unusable, we'll tell you why and send one replacement kit with no second kit fee (extra replacement kits are $${pricing.kitFee} each). In-person retakes are free. If a finished sterling silver piece doesn't fit because of our work, we'll adjust or remake it once at no charge. If the problem is from an unusable or rushed impression, a remake is quoted separately. Gold and platinum remakes are not free unless your quote says so. Email ${siteConfig.contactEmail} on your order.`,
  },
  ...(isFoundingDiscountActive()
    ? [
        {
          q: 'Is there an early-client discount?',
          a: `Yes. A limited early-client discount (${pricing.founding.discountPercent}% off) while founding slots remain. It requires consent to film and post your impression, fit, and results. Details are on the Terms page and at checkout.`,
        },
      ]
    : []),
  ];
}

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
              <p className="font-display text-xs font-semibold tracking-[0.22em] text-silver uppercase">
                {siteConfig.brandName}
              </p>
              <h1 className="mt-3 max-w-xl font-display text-4xl font-bold leading-[1.05] tracking-tight text-silver-bright sm:text-6xl">
                Custom grillz
              </h1>
              <p className="mt-2 text-sm font-medium tracking-wide text-silver">
                Silver, gold, and platinum. Order when you are ready.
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
            From mold to metal. No shortcuts on fit.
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
