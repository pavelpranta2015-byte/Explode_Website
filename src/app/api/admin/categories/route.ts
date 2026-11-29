import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { authenticateAdminRequest } from "@/lib/adminAuth";
import { revalidatePath } from "next/cache";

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

    revalidatePath("/[locale]", "page");
    revalidatePath("/[locale]/shop", "page");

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

    revalidatePath("/[locale]", "page");
    revalidatePath("/[locale]/shop", "page");
    revalidatePath("/[locale]/category/[slug]", "page");

    return NextResponse.json({ success: true, category: data });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Internal error" }, { status: 500 });
  }
}
