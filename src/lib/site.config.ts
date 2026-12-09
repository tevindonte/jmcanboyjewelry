export const siteConfig = {
  brandName: 'JMCANBOY Jewelry',
  domain: 'jmcanboyjewelry.com',
  tagline:
    'Custom grillz in silver, gold, and platinum.',
  location: 'Westchester, NY',
  /** Clock starts when the impression is in hand, not when the kit goes out. */
  turnaround: 'About 2 to 3 weeks after we receive your impression.',
  termsVersion: '2026-12-02',
  /** Spots a confirmed referral moves you up. */
  referralBoostSpots: 3,
  /** Max mold photos per order. */
  moldPhotoCount: 3,
  moldPhotoMaxBytes: 10 * 1024 * 1024,
  /** Accepted on upload; server converts all to JPEG before Appwrite storage. */
  moldPhotoMimeTypes: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
  ] as const,
  socials: {
    tiktok: 'https://www.tiktok.com/@solodatin',
    instagram: 'https://www.instagram.com/jmcanboyjewelry',
    twitter: null as string | null,
  },
  /**
   * Homepage TikTok embeds (official player).
   * ids are TikTok video IDs — embed via https://www.tiktok.com/player/v1/{id}
   */
  tiktokClips: [
    {
      id: '7693211770051120398',
      title: 'Part 1: making grills for friends',
      caption:
        'Part 1 of a series making custom grills for friends. Bench process, not the finished piece. 400k+ views.',
      viewsLabel: '400k+ views',
    },
    {
      id: '7709900949640301837',
      title: 'Self-taught grill maker · Westchester NY',
      caption:
        'Self-taught maker based in Westchester, NY. First grills and the story behind the work. 40k+ views.',
      viewsLabel: '40k+ views',
    },
  ] as const,
  /** TODO(owner) impression tutorial video URL */
  impressionVideoUrl: null as string | null,
  contactEmail: 'jmcanboy@gmail.com',
  /** Google Voice business line */
  contactPhone: '8603517405',
  contactPhoneDisplay: '(860) 351-7405',
  /**
   * Dentist 3D scan uploads — keep maxBytes in sync with the Appwrite
   * `scans` bucket max file size (Cloud plan cap is 50_000_000 bytes).
   */
  dentistScan: {
    maxBytes: 50_000_000,
    maxLabel: '50 MB',
    extensions: ['stl', 'obj', 'ply'] as const,
    mimeTypes: [
      'model/stl',
      'application/sla',
      'application/vnd.ms-pki.stl',
      'model/obj',
      'text/plain',
      'application/octet-stream',
      'application/ply',
      'model/ply',
    ] as const,
  },
} as const;

export type SiteMode = 'waitlist' | 'preorder' | 'closed';
