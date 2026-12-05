import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { authenticateAdminRequest } from "@/lib/adminAuth";
import { revalidatePath, revalidateTag } from "next/cache";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const isAdmin = await authenticateAdminRequest(req);
  if (!isAdmin) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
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
      images,
      is_featured,
      is_new_arrival,
      is_best_seller,
      is_active,
      variants,
    } = body;

    const supabase = await createAdminClient();

    // 1. Update product
    const updatePayload: any = { updated_at: new Date().toISOString() };
    if (title_en !== undefined) updatePayload.title_en = title_en.trim();
    if (title_bn !== undefined) updatePayload.title_bn = title_bn.trim();
    if (slug !== undefined) updatePayload.slug = slug.trim().toLowerCase();
    if (sku !== undefined) updatePayload.sku = sku ? sku.trim() : null;
    if (category_id !== undefined) updatePayload.category_id = category_id;
    if (short_description_en !== undefined) updatePayload.short_description_en = short_description_en;
    if (short_description_bn !== undefined) updatePayload.short_description_bn = short_description_bn;
    if (description_en !== undefined) updatePayload.description_en = description_en;
    if (description_bn !== undefined) updatePayload.description_bn = description_bn;
    if (fabric_en !== undefined) updatePayload.fabric_en = fabric_en;
    if (fabric_bn !== undefined) updatePayload.fabric_bn = fabric_bn;
    if (care_instructions_en !== undefined) updatePayload.care_instructions_en = care_instructions_en;
    if (care_instructions_bn !== undefined) updatePayload.care_instructions_bn = care_instructions_bn;
    if (base_price !== undefined) updatePayload.base_price = Number(base_price);
    if (images !== undefined) updatePayload.images = images;
    if (is_featured !== undefined) updatePayload.is_featured = Boolean(is_featured);
    if (is_new_arrival !== undefined) updatePayload.is_new_arrival = Boolean(is_new_arrival);
    if (is_best_seller !== undefined) updatePayload.is_best_seller = Boolean(is_best_seller);
    if (is_active !== undefined) updatePayload.is_active = Boolean(is_active);

    const { data: updatedProduct, error: pErr } = await supabase
      .from("products")
      .update(updatePayload)
      .eq("id", id)
      .select()
      .single();

    if (pErr) {
      return NextResponse.json({ success: false, message: pErr.message }, { status: 500 });
    }

    // 2. If variants provided, sync them
    if (Array.isArray(variants)) {
      // Fetch existing variants to know what to update/insert/delete safely
      const { data: existingVariants } = await supabase
        .from("product_variants")
        .select("id")
        .eq("product_id", id);

      const existingIds = new Set((existingVariants || []).map((ev) => ev.id));
      const incomingIds = new Set(variants.filter((v: any) => v.id).map((v: any) => v.id));

      // Remove variants that are no longer in incoming list (if not referenced by order_items)
      for (const ev of existingVariants || []) {
        if (!incomingIds.has(ev.id)) {
          // Check if variant has orders before deleting
          const { data: hasOrder } = await supabase
            .from("order_items")
            .select("id")
            .eq("variant_id", ev.id)
            .limit(1);

          if (hasOrder && hasOrder.length > 0) {
            // Cannot delete - deactivate instead
            await supabase
              .from("product_variants")
              .update({ is_active: false })
              .eq("id", ev.id);
          } else {
            await supabase.from("product_variants").delete().eq("id", ev.id);
          }
        }
      }

      // Upsert incoming variants in parallel for fast saving
      const updatePromises: PromiseLike<any>[] = [];
      const toInsert: any[] = [];
      const nowIso = new Date().toISOString();

      for (const v of variants) {
        let colorBnVal = v.color_bn || "ডিফল্ট";
        if (v.image) {
          colorBnVal = `${colorBnVal.split("||")[0].trim()}||${v.image.trim()}`;
        }

        if (v.id && existingIds.has(v.id)) {
          updatePromises.push(
            supabase
              .from("product_variants")
              .update({
                sku: v.sku ? v.sku.trim() : null,
                color_en: v.color_en || "Default",
                color_bn: colorBnVal,
                color_hex: v.color_hex || "#292B26",
                size: v.size || "Standard",
                price: Number(v.price) || Number(updatedProduct.base_price),
                stock_quantity: Number(v.stock_quantity) || 0,
                is_active: v.is_active ?? true,
                updated_at: nowIso,
              })
              .eq("id", v.id)
          );
        } else {
          toInsert.push({
            product_id: id,
            sku: v.sku ? v.sku.trim() : null,
            color_en: v.color_en || "Default",
            color_bn: colorBnVal,
            color_hex: v.color_hex || "#292B26",
            size: v.size || "Standard",
            price: Number(v.price) || Number(updatedProduct.base_price),
            stock_quantity: Number(v.stock_quantity) || 0,
            is_active: v.is_active ?? true,
          });
        }
      }

      if (updatePromises.length > 0) {
        await Promise.all(updatePromises);
      }
      if (toInsert.length > 0) {
        await supabase.from("product_variants").insert(toInsert);
      }
    }

    revalidateTag("products", "max");
    revalidatePath("/", "layout");
    revalidatePath("/[locale]", "layout");
    revalidatePath("/en/best-sellers");
    revalidatePath("/bn/best-sellers");

    return NextResponse.json({ success: true, product: updatedProduct });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Internal error" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const isAdmin = await authenticateAdminRequest(req);
  if (!isAdmin) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const supabase = await createAdminClient();

    // Check if any variant of this product has historical orders
    const { data: variants } = await supabase
      .from("product_variants")
      .select("id")
      .eq("product_id", id);

    const variantIds = (variants || []).map((v) => v.id);
    if (variantIds.length > 0) {
      const { data: ordersWithItem } = await supabase
        .from("order_items")
        .select("id")
        .in("variant_id", variantIds)
        .limit(1);

      if (ordersWithItem && ordersWithItem.length > 0) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Cannot permanently delete product because customer orders reference it. Please set the status to 'Hidden' instead to preserve sales history.",
          },
          { status: 400 }
        );
      }
    }

    // Fetch slug before deleting to clean any legacy file references
    const { data: delProd } = await supabase
      .from("products")
      .select("slug")
      .eq("id", id)
      .maybeSingle();

    // Safe to delete variants first then product
    await supabase.from("product_variants").delete().eq("product_id", id);
    const { error: pErr } = await supabase.from("products").delete().eq("id", id);

    if (pErr) {
      return NextResponse.json({ success: false, message: pErr.message }, { status: 500 });
    }

    // Clean legacy local file if present so it never resurfaces
    try {
      if (delProd?.slug) {
        const fs = await import("fs");
        const path = await import("path");
        const pPath = path.join(process.cwd(), "src/data/products.ts");
        if (fs.existsSync(pPath)) {
          const pCode = fs.readFileSync(pPath, "utf8");
          const parts = pCode.split("{\n    id:");
          const filtered = parts.filter((pt) => !pt.includes(`slug: "${delProd.slug}"`));
          if (filtered.length !== parts.length) {
            fs.writeFileSync(pPath, filtered.join("{\n    id:"));
          }
        }
      }
    } catch {
      // Non-critical file cleanup error
    }

    revalidateTag("products", "max");
    revalidatePath("/", "layout");
    revalidatePath("/[locale]", "layout");
    revalidatePath("/en/best-sellers");
    revalidatePath("/bn/best-sellers");

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Internal error" }, { status: 500 });
  }
}
