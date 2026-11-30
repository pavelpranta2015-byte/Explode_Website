import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { authenticateAdminRequest } from "@/lib/adminAuth";
import { revalidatePath, revalidateTag } from "next/cache";

export async function GET(req: NextRequest) {
  try {
    const supabase = await createAdminClient();
    const { data: categories, error } = await supabase
      .from("categories")
      .select("*")
      .order("sort_order", { ascending: true });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, categories: categories || [] });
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
    const { slug, name_en, name_bn, description_en, description_bn, image_url, sort_order, is_active } = body;

    if (!slug || !name_en || !name_bn) {
      return NextResponse.json({ success: false, message: "Slug, English name, and Bengali name are required." }, { status: 400 });
    }

    const supabase = await createAdminClient();
    const { data, error } = await supabase
      .from("categories")
      .insert({
        slug: slug.trim().toLowerCase(),
        name_en: name_en.trim(),
        name_bn: name_bn.trim(),
        description_en: description_en || null,
        description_bn: description_bn || null,
        image_url: image_url || null,
        sort_order: Number(sort_order) || 0,
        is_active: is_active ?? true,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    revalidateTag("categories", "max");
    revalidatePath("/", "layout");
    revalidatePath("/[locale]", "layout");

    return NextResponse.json({ success: true, category: data });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Internal error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const isAdmin = await authenticateAdminRequest(req);
  if (!isAdmin) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { id, name_en, name_bn, description_en, description_bn, image_url, sort_order, is_active } = body;

    if (!id) {
      return NextResponse.json({ success: false, message: "Category ID is required" }, { status: 400 });
    }

    const supabase = await createAdminClient();
    const { data, error } = await supabase
      .from("categories")
      .update({
        name_en,
        name_bn,
        description_en,
        description_bn,
        image_url,
        sort_order: Number(sort_order) || 0,
        is_active: is_active ?? true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    revalidateTag("categories", "max");
    revalidatePath("/", "layout");
    revalidatePath("/[locale]", "layout");
    revalidatePath("/[locale]/category/[slug]", "page");

    return NextResponse.json({ success: true, category: data });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Internal error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const isAdmin = await authenticateAdminRequest(req);
  if (!isAdmin) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, message: "Category ID is required" }, { status: 400 });
    }

    const supabase = await createAdminClient();

    // Check if any products reference this category
    const { data: linkedProducts, error: checkError } = await supabase
      .from("products")
      .select("id")
      .eq("category_id", id)
      .limit(1);

    if (checkError) {
      return NextResponse.json({ success: false, message: checkError.message }, { status: 500 });
    }

    if (linkedProducts && linkedProducts.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Cannot delete this category because products are assigned to it. Please reassign or archive those products first.",
        },
        { status: 400 }
      );
    }

    const { error: deleteError } = await supabase.from("categories").delete().eq("id", id);
    if (deleteError) {
      return NextResponse.json({ success: false, message: deleteError.message }, { status: 500 });
    }

    revalidateTag("categories", "max");
    revalidatePath("/", "layout");
    revalidatePath("/[locale]", "layout");
    revalidatePath("/[locale]/category/[slug]", "page");

    return NextResponse.json({ success: true, message: "Category deleted successfully" });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Internal error" }, { status: 500 });
  }
}
