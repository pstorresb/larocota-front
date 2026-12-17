import { BRAND_LOGO_SRC } from "@/components/brand-logo";
import type { ModifierGroup } from "@/lib/api/client";

/** Catalog product shaped for the storefront UI (prices in dollars, resolved image URL). */
export type StoreProduct = {
  id: string;
  category: string;
  name: string;
  description: string;
  price: number;
  /** Large variant, for the product modal and lightbox. */
  image: string | null;
  /** Small variant, for the menu card. */
  imageCard: string | null;
  imageAlt: string;
  badge: string | null;
  available: number;
  modifierGroups: ModifierGroup[];
};

export const PRODUCT_PLACEHOLDER = BRAND_LOGO_SRC;

/**
 * Image for a cart line. Carts live in localStorage and may carry the path of an
 * older logo file; anything under /brand/ is a placeholder, never a product photo.
 */
export function cartItemImage(image: string) {
  return image.startsWith("/brand/")
    ? { src: PRODUCT_PLACEHOLDER, className: "brand-cart-placeholder" }
    : { src: image };
}
