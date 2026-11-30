import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { authenticateAdminRequest } from "@/lib/adminAuth";
import { revalidatePath, revalidateTag } from "next/cache";

export async function POST(req: NextRequest) {
  const isAdmin = await authenticateAdminRequest(req);
  if (!isAdmin) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const { updates } = await req.json();

    if (!Array.isArray(updates) || updates.length === 0) {
      return NextResponse.json({ success: false, message: "No updates provided" }, { status: 400 });
    }

    const supabase = await createAdminClient();

    for (const item of updates) {
      const { id, base_price, is_active, variants } = item;

      // Update product fields
      const pUpdate: any = { updated_at: new Date().toISOString() };
      if (base_price !== undefined) pUpdate.base_price = Number(base_price);
      if (is_active !== undefined) pUpdate.is_active = Boolean(is_active);

      await supabase.from("products").update(pUpdate).eq("id", id);

      // Update variant stock if provided
      if (Array.isArray(variants)) {
        for (const v of variants) {
          if (v.id) {
            const varUpdate: any = { updated_at: new Date().toISOString() };
            if (v.stock_quantity !== undefined) varUpdate.stock_quantity = Math.max(0, Number(v.stock_quantity));
            if (v.price !== undefined) varUpdate.price = Number(v.price);
            await supabase
              .from("product_variants")
              .update(varUpdate)
              .eq("id", v.id);
          }
        }
      }
    }

    revalidateTag("products", "max");
    revalidatePath("/", "layout");
    revalidatePath("/[locale]", "layout");

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Internal error" }, { status: 500 });
  }
}
