import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { BuildExperience } from '@/components/builder/BuildExperience';
import { getFoundingSlotsRemaining, getSettings } from '@/lib/settings';
import { getCachedPreciousSpecs } from '@/lib/foundry-rates';

export const metadata = { title: 'Design Your Grillz' };

const NOTICES: Record<string, string> = {
  waitlist: 'We are accepting orders. Pick your teeth and reserve with your email.',
  'pick-design': 'Start here: pick your teeth, then reserve or request a quote with your email.',
  'missing-design': 'That design link was not found. Build again and save from this site.',
  'pick-teeth': 'Pick at least one tooth to continue.',
};

export default async function BuildPage({
  searchParams,
}: {
  searchParams: Promise<{
    notice?: string;
    preset?: string;
    style?: string;
    metal?: string;
  }>;
}) {
  const sp = await searchParams;
  const settings = await getSettings();
  const founding = await getFoundingSlotsRemaining();
  const notice = sp.notice ? NOTICES[sp.notice] : null;

  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        {notice && (
          <p
            role="status"
            className="mx-auto max-w-6xl px-4 pt-6 text-sm text-steel"
          >
            {notice}
          </p>
        )}
        <BuildExperience
          siteMode={settings.site_mode}
          foundingRemaining={founding.remaining}
          foundingTotal={founding.total}
          appliedSpot={settings.applied_spot}
          preciousSpecs={await getCachedPreciousSpecs()}
          deepLink={{
            preset: sp.preset,
            style: sp.style,
            metal: sp.metal,
          }}
        />
      </main>
      <SiteFooter />
    </>
  );
}
