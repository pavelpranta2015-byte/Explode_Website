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

export function isDecemberPromoActive(date: Date = new Date()): boolean {
  // Month is 0-indexed (11 = December)
  return date.getMonth() === 11;
}

export function getCategoryDiscountPercent(categorySlug?: string | null): number {
  if (!categorySlug || !isDecemberPromoActive()) return 0;
  return DECEMBER_CATEGORY_DISCOUNTS[categorySlug] || 0;
}

export function applyCategoryDiscount(
  regularPrice: number,
  categorySlug?: string | null
): {
  price: number;
  originalPrice?: number;
  discountPercentage?: number;
} {
  const pct = getCategoryDiscountPercent(categorySlug);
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
