import { describe, expect, it } from 'vitest';
import { galleryByTag, galleryHasImages, galleryImages } from './gallery.config';

describe('gallery config', () => {
  it('starts empty so nav/footer gallery links stay hidden', () => {
    expect(galleryImages).toHaveLength(0);
    expect(galleryHasImages()).toBe(false);
    expect(galleryByTag()).toHaveLength(0);
  });
});
