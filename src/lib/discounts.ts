/**
 * December Month Category-Based Promotional Discounts
 * - Ready Hijab: 10%
 * - Salat Suit: 5%
 * - Shawl Hijab: 15%
 * - Kaftan Khimar: 5%
 * - Hijab Accessories: 0% (No discount)
 */
export const DECEMBER_CATEGORY_DISCOUNTS: Record<string, number> = {
  "ready-hijab": 10,
  "salat-suit": 5,
  "shawl-hijab": 15,
  "kaftan-khimar": 5,
  "hijab-accessories": 0,
};

export const DECEMBER_PRODUCT_DISCOUNTS: Record<string, number> = {
  "snow-inner-cap": 10,
  "snow-inner-cap-underscarf": 10,
};

export function isDecemberPromoActive(date: Date = new Date()): boolean {
  // Month is 0-indexed (11 = December)
  return date.getMonth() === 11;
}

export function getCategoryDiscountPercent(
  categorySlug?: string | null,
  productSlug?: string | null
): number {
  if (!isDecemberPromoActive()) return 0;
  if (productSlug && DECEMBER_PRODUCT_DISCOUNTS[productSlug]) {
    return DECEMBER_PRODUCT_DISCOUNTS[productSlug];
  }
  if (!categorySlug) return 0;
  return DECEMBER_CATEGORY_DISCOUNTS[categorySlug] || 0;
}

export function applyCategoryDiscount(
  regularPrice: number,
  categorySlug?: string | null,
  productSlug?: string | null
): {
  price: number;
  originalPrice?: number;
  discountPercentage?: number;
} {
  const pct = getCategoryDiscountPercent(categorySlug, productSlug);
  if (pct <= 0 || regularPrice <= 0) {
    return { price: regularPrice };
  }
  const discounted = Math.round(regularPrice * (1 - pct / 100));
  return {
    price: discounted,
    originalPrice: regularPrice,
    discountPercentage: pct,
  };
}
