import Image from "next/image";

/** The wordmark. Every screen takes it from here, so a new logo only means replacing this file. */
export const BRAND_LOGO_SRC = "/brand/la-rocota-logo.svg";
/** The "R" over its bar, white on red. `favicon.ico` and `apple-icon.png` are renders of it. */
export const BRAND_ICON_SRC = "/brand/la-rocota-icon.svg";

export function BrandLogo({ className, priority }: { className?: string; priority?: boolean }) {
  return <Image className={className} src={BRAND_LOGO_SRC} alt="La Rocota" width={429} height={215} unoptimized priority={priority} />;
}
