import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { authenticateAdminRequest } from "@/lib/adminAuth";
import { PRODUCTS } from "@/data/products";
import { revalidatePath } from "next/cache";

export async function GET(req: NextRequest) {
  const isAdmin = await authenticateAdminRequest(req);
  if (!isAdmin) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = await createAdminClient();
    const { data: dbProducts } = await supabase.from("products").select("slug, title_en");
    const existingSlugs = new Set((dbProducts || []).map((p) => p.slug));

    const comparison = PRODUCTS.map((lp) => ({
      title_en: lp.title.en,
      title_bn: lp.title.bn,
      slug: lp.slug,
      categorySlug: lp.categorySlug,
      price: lp.price,
      variantsCount: lp.variants?.length || 1,
      imagesCount: lp.images?.length || 0,
      alreadyInDb: existingSlugs.has(lp.slug),
    }));

    return NextResponse.json({
      success: true,
      totalLocal: PRODUCTS.length,
      alreadyImported: comparison.filter((c) => c.alreadyInDb).length,
      readyToImport: comparison.filter((c) => !c.alreadyInDb).length,
      items: comparison,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Internal error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const isAdmin = await authenticateAdminRequest(req);
  if (!isAdmin) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = await createAdminClient();

    // 1. Fetch categories to map categorySlug -> category_id
    const { data: dbCategories } = await supabase.from("categories").select("id, slug");
    const catMap = new Map((dbCategories || []).map((c) => [c.slug, c.id]));

    // Default fallback category if matching slug not found
    const fallbackCatId = dbCategories?.[0]?.id;

    // 2. Fetch existing products to avoid duplicate insertion
    const { data: existingDb } = await supabase.from("products").select("slug");
    const existingSlugs = new Set((existingDb || []).map((p) => p.slug));

    let importedCount = 0;
    let skippedCount = 0;

    for (const p of PRODUCTS) {
      if (existingSlugs.has(p.slug)) {
        skippedCount++;
        continue;
      }

      const catId = catMap.get(p.categorySlug) || fallbackCatId;

      const { data: insertedProduct, error: pErr } = await supabase
        .from("products")
        .insert({
          slug: p.slug,
          sku: `EX-${p.slug.toUpperCase().substring(0, 8)}`,
          category_id: catId,
          title_en: p.title.en,
          title_bn: p.title.bn,
          short_description_en: p.shortDescription?.en || "",
          short_description_bn: p.shortDescription?.bn || "",
          description_en: p.description?.en || "",
          description_bn: p.description?.bn || "",
          fabric_en: p.material?.en || "Premium Modest Fabric",
          fabric_bn: p.material?.bn || "প্রিমিয়াম মার্জিত কাপড়",
          care_instructions_en: p.careInstructions?.en || "Hand wash cold. Dry in shade.",
          care_instructions_bn: p.careInstructions?.bn || "ঠাণ্ডা পানিতে হাত দিয়ে ধুয়ে ছায়ায় শুকান।",
          base_price: p.price,
          images: p.images || [],
          is_featured: Boolean(p.isFeatured),
          is_new_arrival: Boolean(p.isNewArrival),
          is_best_seller: Boolean(p.isBestSeller),
          is_active: true,
        })
        .select()
        .single();

      if (pErr || !insertedProduct) {
        console.error(`Failed to import product ${p.slug}:`, pErr);
        continue;
      }

      // Insert variants
      if (p.variants && p.variants.length > 0) {
        const variantRows = p.variants.map((v) => ({
          product_id: insertedProduct.id,
          sku: v.sku || `${p.slug}-${v.id}`,
          color_en: v.colorName?.en || "Default",
          color_bn: v.colorName?.bn || "ডিফল্ট",
          color_hex: v.colorHex || "#292B26",
          size: v.size || "Standard",
          price: v.price || p.price,
          stock_quantity: v.stockCount || 15,
          is_active: v.inStock ?? true,
        }));
        await supabase.from("product_variants").insert(variantRows);
      } else {
        await supabase.from("product_variants").insert({
          product_id: insertedProduct.id,
          sku: `${p.slug}-std`,
          color_en: "Default",
          color_bn: "ডিফল্ট",
          color_hex: "#292B26",
          size: "Standard",
          price: p.price,
          stock_quantity: 20,
          is_active: true,
        });
      }

      importedCount++;
    }

    revalidatePath("/[locale]", "page");
    revalidatePath("/[locale]/shop", "page");
    revalidatePath("/[locale]/category/[slug]", "page");

    return NextResponse.json({
      success: true,
      importedCount,
      skippedCount,
      message: `Successfully imported ${importedCount} products into database (${skippedCount} already existed).`,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Internal error" }, { status: 500 });
  }
}
