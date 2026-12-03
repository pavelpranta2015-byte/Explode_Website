import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { authenticateAdminRequest } from "@/lib/adminAuth";
import { revalidatePath, revalidateTag } from "next/cache";

export async function GET(req: NextRequest) {
  const isAdmin = await authenticateAdminRequest(req);
  if (!isAdmin) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = await createAdminClient();
    const { data: products, error } = await supabase
      .from("products")
      .select(`
        *,
        categories (id, slug, name_en, name_bn),
        product_variants (*)
      `)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, products: products || [] });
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
    const body = await req.json();
    const {
      title_en,
      title_bn,
      slug,
      sku,
      category_id,
      short_description_en,
      short_description_bn,
      description_en,
      description_bn,
      fabric_en,
      fabric_bn,
      care_instructions_en,
      care_instructions_bn,
      base_price,
      images = [],
      is_featured = false,
      is_new_arrival = false,
      is_best_seller = false,
      is_active = true,
      variants = [],
    } = body;

    if (!title_en || !title_bn || !slug || !category_id || base_price === undefined) {
      return NextResponse.json(
        { success: false, message: "Title, slug, category, and base price are required." },
        { status: 400 }
      );
    }

    const supabase = await createAdminClient();

    // Verify category exists
    const { data: catCheck } = await supabase
      .from("categories")
      .select("id, name_en")
      .eq("id", category_id)
      .maybeSingle();

    if (!catCheck) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The selected category no longer exists in the database. Please refresh your browser and select an active category.",
        },
        { status: 400 }
      );
    }

    // 1. Insert product record
    const { data: product, error: pErr } = await supabase
      .from("products")
      .insert({
        title_en: title_en.trim(),
        title_bn: title_bn.trim(),
        slug: slug.trim().toLowerCase(),
        sku: sku ? sku.trim() : null,
        category_id,
        short_description_en: short_description_en || null,
        short_description_bn: short_description_bn || null,
        description_en: description_en || null,
        description_bn: description_bn || null,
        fabric_en: fabric_en || null,
        fabric_bn: fabric_bn || null,
        care_instructions_en: care_instructions_en || null,
        care_instructions_bn: care_instructions_bn || null,
        base_price: Number(base_price),
        images: Array.isArray(images) ? images : [],
        is_featured: Boolean(is_featured),
        is_new_arrival: Boolean(is_new_arrival),
        is_best_seller: Boolean(is_best_seller),
        is_active: Boolean(is_active),
      })
      .select()
      .single();

    if (pErr) {
      return NextResponse.json({ success: false, message: pErr.message }, { status: 500 });
    }

    // 2. Insert variants
    if (Array.isArray(variants) && variants.length > 0) {
      const uniqueSuffix = Date.now().toString(36).slice(-4);
      const variantRows = variants.map((v: any, idx: number) => {
        let colorBnVal = v.color_bn || "ডিফল্ট";
        if (v.image) {
          colorBnVal = `${colorBnVal.split("||")[0].trim()}||${v.image.trim()}`;
        }
        const rawSku = v.sku ? v.sku.trim() : "";
        const finalSku =
          !rawSku || rawSku === "sku-std"
            ? `${slug.trim().toLowerCase()}-${idx + 1}-${uniqueSuffix}`
            : rawSku;
        return {
          product_id: product.id,
          sku: finalSku,
          color_en: v.color_en || "Default",
          color_bn: colorBnVal,
          color_hex: v.color_hex || "#292B26",
          size: v.size || "Standard",
          price: Number(v.price) || Number(base_price),
          stock_quantity: Number(v.stock_quantity) || 0,
          is_active: v.is_active ?? true,
        };
      });

      const { error: vErr } = await supabase.from("product_variants").insert(variantRows);
      if (vErr) {
        console.error("Variant insert error:", vErr);
        return NextResponse.json(
          { success: false, message: `Product saved, but variants failed: ${vErr.message}` },
          { status: 500 }
        );
      }
    } else {
      // Create single default variant
      await supabase.from("product_variants").insert({
        product_id: product.id,
        sku: sku || `${slug}-std`,
        color_en: "Default",
        color_bn: "ডিফল্ট",
        color_hex: "#292B26",
        size: "Standard",
        price: Number(base_price),
        stock_quantity: 10,
        is_active: true,
      });
    }

    // Revalidate public storefront pages
    revalidateTag("products", "max");
    revalidatePath("/", "layout");
    revalidatePath("/[locale]", "layout");

    return NextResponse.json({ success: true, product });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Internal error" }, { status: 500 });
  }
}
