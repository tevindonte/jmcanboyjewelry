import Image from 'next/image';
import { siteConfig } from '@/lib/site.config';

const LOGO_WIDTH = 1757;
const LOGO_HEIGHT = 942;

export function SiteLogo({
  className = 'h-8 w-auto',
}: {
  className?: string;
}) {
  return (
    <Image
      src="/images/logo.png"
      alt={siteConfig.brandName}
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      className={className}
      sizes="180px"
      loading="eager"
    />
  );
}
