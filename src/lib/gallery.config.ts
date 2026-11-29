/**
 * Homepage/gallery images. Nav + footer link to /gallery only when this list is non-empty.
 *
 * Format example (keep commented until you have a real asset):
 * {
 *   src: '/images/gallery/top6-plain-silver.jpg',
 *   alt: 'Sterling silver top-6 plain grill on a dark surface',
 *   caption: 'Top 6 plain · sterling silver',
 *   tag: 'finished',
 * }
 */
export type GalleryTag = 'finished' | 'process';

export type GalleryImage = {
  /** Public path under /public */
  src: string;
  /** Required accessible description of the image */
  alt: string;
  caption: string;
  tag: GalleryTag;
};

export const galleryImages: GalleryImage[] = [
  // Add real entries here. Example:
  // {
  //   src: '/images/gallery/top6-plain-silver.jpg',
  //   alt: 'Sterling silver top-6 plain grill on a dark surface',
  //   caption: 'Top 6 plain · sterling silver',
  //   tag: 'finished',
  // },
];

export function galleryHasImages(): boolean {
  return galleryImages.length > 0;
}

export function galleryByTag(): { tag: GalleryTag; label: string; images: GalleryImage[] }[] {
  const groups: { tag: GalleryTag; label: string }[] = [
    { tag: 'finished', label: 'Finished pieces' },
    { tag: 'process', label: 'Process' },
  ];
  return groups
    .map((g) => ({
      ...g,
      images: galleryImages.filter((img) => img.tag === g.tag),
    }))
    .filter((g) => g.images.length > 0);
}
