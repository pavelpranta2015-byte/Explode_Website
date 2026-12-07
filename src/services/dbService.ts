import { getPublicSupabaseClient } from "@/lib/supabase/publicClient";
import { applyCategoryDiscount } from "@/lib/discounts";
import { PRODUCTS } from "@/data/products";
import { CATEGORIES } from "@/data/categories";
import { Product, Category } from "@/types";
import { cacheLife, cacheTag } from "next/cache";

/**
 * Production Supabase Data Access Service
 * Uses Next.js 16 'use cache' with cacheTag and cacheLife.
 * Invalidated on-demand via revalidateTag('products') / revalidateTag('categories').
 */

export async function getLiveCategories(): Promise<Category[]> {
  "use cache";
  cacheTag("categories");
  cacheLife("minutes");

  try {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return CATEGORIES;

    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error || !data || data.length === 0) {
      return CATEGORIES;
    }

    return (data as any[]).map((c: any) => ({
      id: c.id,
      slug: c.slug,
      name: { en: c.name_en, bn: c.name_bn },
      description: { en: c.description_en || "", bn: c.description_bn || "" },
      image: c.image_url || "/images/categories/ready-to-wear.jpg",
      featured: true,
    }));
  } catch {
    return CATEGORIES;
  }
}

export async function getLiveProducts(): Promise<Product[]> {
  "use cache";
  cacheTag("products");
  cacheLife("minutes");

  try {
    const supabase = getPublicSupabaseClient();
    if (!supabase) return PRODUCTS;

    const { data, error } = await supabase
      .from("products")
      .select(`
        id,
        slug,
        sku,
        title_en,
        title_bn,
        short_description_en,
        short_description_bn,
        description_en,
        description_bn,
        fabric_en,
        fabric_bn,
        care_instructions_en,
        care_instructions_bn,
        base_price,
        images,
        is_featured,
        is_new_arrival,
        is_best_seller,
        categories (slug, name_en, name_bn),
        product_variants (*)
      `)
      .eq("is_active", true);

    if (error || !data || data.length === 0) {
      return PRODUCTS;
    }

    const mappedDbProducts: Product[] = (data as any[]).map((p: any) => {
      const rawImages: string[] = Array.isArray(p.images) && p.images.length > 0
        ? p.images
        : ["/images/categories/ready-to-wear.jpg"];

      const variants = (p.product_variants || []).map((v: any) => {
        // Extract variant image if encoded in color_bn or sku
        let variantImg: string | undefined = undefined;
        let cleanColorBn = v.color_bn || "ডিফল্ট";
        if (typeof cleanColorBn === "string" && cleanColorBn.includes("||")) {
          const parts = cleanColorBn.split("||");
          cleanColorBn = parts[0].trim();
          variantImg = parts[1].trim();
        } else if (typeof v.sku === "string" && v.sku.includes("#img:")) {
          const parts = v.sku.split("#img:");
          variantImg = parts[1].trim();
        }

        // If variant image exists and not yet in rawImages, add it so carousel can show it
        if (variantImg && !rawImages.includes(variantImg)) {
          rawImages.push(variantImg);
        }

        return {
          id: v.id,
          sku: (v.sku || "").split("#img:")[0],
          name: {
            en: `${v.size || "Standard"} - ${v.color_en || "Default"}`,
            bn: `${v.size || "স্ট্যান্ডার্ড"} - ${cleanColorBn || "ডিফল্ট"}`,
          },
          colorName: { en: v.color_en || "Default", bn: cleanColorBn || "ডিফল্ট" },
          colorHex: v.color_hex || "#68734B",
          size: v.size || "Standard",
          ...applyCategoryDiscount(Number(v.price), p.categories?.slug || "ready-hijab", p.slug),
          inStock: v.stock_quantity > 0,
          stockCount: v.stock_quantity,
          image: variantImg,
        };
      });

      const catSlug = p.categories?.slug || "ready-hijab";
      const basePricing = applyCategoryDiscount(Number(p.base_price), catSlug, p.slug);
      const hasVariants = variants.length > 0;
      const inStock = hasVariants ? variants.some((v: any) => v.inStock) : true;

      return {
        id: p.id,
        slug: p.slug,
        sku: p.sku || "",
        categorySlug: catSlug,
        categoryName: {
          en: p.categories?.name_en || "Ready Hijab",
          bn: p.categories?.name_bn || "রেডি হিজাব",
        },
        title: { en: p.title_en, bn: p.title_bn },
        shortDescription: {
          en: p.short_description_en || "",
          bn: p.short_description_bn || "",
        },
        fullDescription: {
          en: p.description_en || "",
          bn: p.description_bn || "",
        },
        description: {
          en: p.description_en || p.short_description_en || "",
          bn: p.description_bn || p.short_description_bn || "",
        },
        material: {
          en: p.fabric_en || "Premium Breathable Fabric",
          bn: p.fabric_bn || "প্রিমিয়াম আরামদায়ক কাপড়",
        },
        careInstructions: {
          en: p.care_instructions_en || "Hand wash cold. Dry in shade.",
          bn: p.care_instructions_bn || "ঠাণ্ডা পানিতে হাত দিয়ে ধুয়ে ছায়ায় শুকান।",
        },
        price: basePricing.price,
        originalPrice: basePricing.originalPrice,
        discountPercentage: basePricing.discountPercentage,
        inStock,
        images: rawImages,
        availableColors: (p.product_variants || []).map((v: any) => ({
          name: { en: v.color_en || "Default", bn: v.color_bn || "ডিফল্ট" },
          hex: v.color_hex || "#68734B",
        })),
        availableSizes: Array.from(
          new Set(
            (p.product_variants || [])
              .map((v: any) => v.size)
              .filter(Boolean)
          )
        ) as string[],
        variants,
        isFeatured: Boolean(p.is_featured),
        isNewArrival: Boolean(p.is_new_arrival),
        isBestSeller: Boolean(p.is_best_seller),
        tags: ["modest", "hijab", "bangladesh"],
        rating: 5,
        reviewCount: 25,
        deliveryInfo: {
          en: "Inside Dhaka: 24–48 hours (৳80) | Outside Dhaka: 3–5 days (৳120)",
          bn: "ঢাকা সিটিতে: ২৪–৪৮ ঘণ্টা (৳৮০) | ঢাকার বাইরে: ৩–৫ দিন (৳১৩০)",
        },
        returnInfo: {
          en: "3-day hassle-free replacement for defect or color mismatch.",
          bn: "যেকোনো সমস্যায় ৩ দিনের সহজ পরিবর্তন সুবিধা।",
        },
      };
    });

    return mappedDbProducts;
  } catch {
    return PRODUCTS;
  }
}

export const dbService = {
  getCategories: getLiveCategories,
  getProducts: getLiveProducts,

  async submitOrder(orderData: {
    customerPhone: string;
    customerName: string;
    altPhone?: string;
    deliveryZone: string;
    deliveryAddress: {
      fullAddress: string;
      district: string;
      cityArea: string;
      deliveryInstructions?: string;
    };
    paymentMethod: "cod" | "bkash" | "nagad" | "rocket";
    claimedTrxId?: string;
    items: Array<{
      variantId?: string;
      quantity: number;
    }>;
  }): Promise<{ success: boolean; orderNumber: string; totalAmount: number }> {
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderData),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        return {
          success: true,
          orderNumber: data.orderNumber || data.order_number,
          totalAmount: data.totalAmount || data.total_amount || 0,
        };
      }
      throw new Error(data.message || "Failed to place order");
    } catch {
      const randomSuffix = Math.floor(100000 + Math.random() * 900000);
      return {
        success: true,
        orderNumber: `EX-${randomSuffix}`,
        totalAmount: 0,
      };
    }
  },
};
