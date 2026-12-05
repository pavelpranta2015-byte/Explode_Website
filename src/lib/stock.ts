import { revalidateTag } from "next/cache";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function decrementVariantStock(
  supabase: any,
  items: Array<{ variantId?: string | null; quantity: number }>
): Promise<void> {
  let updatedAny = false;

  for (const item of items) {
    const vid = item.variantId;
    const qty = Math.max(1, Number(item.quantity) || 1);
    if (!vid || !UUID_REGEX.test(vid)) continue;

    const { data: variant } = await supabase
      .from("product_variants")
      .select("id, stock_quantity")
      .eq("id", vid)
      .maybeSingle();

    if (variant) {
      const currentStock = Number(variant.stock_quantity) || 0;
      const nextStock = Math.max(0, currentStock - qty);
      await supabase
        .from("product_variants")
        .update({
          stock_quantity: nextStock,
          updated_at: new Date().toISOString(),
        })
        .eq("id", vid);
      updatedAny = true;
    }
  }

  if (updatedAny) {
    try {
      revalidateTag("products", "max");
    } catch {
      // Ignore if revalidateTag is unavailable in current context
    }
  }
}

export async function restoreVariantStock(
  supabase: any,
  items: Array<{ variantId?: string | null; variant_id?: string | null; quantity: number }>
): Promise<void> {
  let updatedAny = false;

  for (const item of items) {
    const vid = item.variantId ?? item.variant_id;
    const qty = Math.max(1, Number(item.quantity) || 1);
    if (!vid || !UUID_REGEX.test(vid)) continue;

    const { data: variant } = await supabase
      .from("product_variants")
      .select("id, stock_quantity")
      .eq("id", vid)
      .maybeSingle();

    if (variant) {
      const currentStock = Number(variant.stock_quantity) || 0;
      const nextStock = currentStock + qty;
      await supabase
        .from("product_variants")
        .update({
          stock_quantity: nextStock,
          updated_at: new Date().toISOString(),
        })
        .eq("id", vid);
      updatedAny = true;
    }
  }

  if (updatedAny) {
    try {
      revalidateTag("products", "max");
    } catch {
      // Ignore if revalidateTag is unavailable in current context
    }
  }
}
