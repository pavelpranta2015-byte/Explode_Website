import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { normalizeBdPhone } from "@/lib/steadfast";

// Simple in-memory rate limiter: max 10 attempts per 5 minutes per IP
const trackAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 5 * 60 * 1000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = trackAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    trackAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";

    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        {
          found: false,
          message: "Too many tracking attempts. Please try again in a few minutes.",
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    let orderNumber = String(body?.orderNumber || "").trim().toUpperCase();
    if (/^\d+$/.test(orderNumber)) {
      orderNumber = `EX-${orderNumber.padStart(4, "0")}`;
    }
    const phone = normalizeBdPhone(body?.phone || "");

    if (!orderNumber || !phone) {
      return NextResponse.json(
        { found: false, message: "Both order number and phone number are required." },
        { status: 400 }
      );
    }

    const supabase = await createAdminClient();
    const { data, error } = await supabase
      .from("orders")
      .select(`
        id,
        order_number,
        status,
        payment_status,
        payment_method,
        delivery_zone,
        delivery_address,
        total_amount,
        steadfast_tracking_link,
        steadfast_status,
        created_at,
        customer:customers (
          full_name,
          canonical_phone
        ),
        items:order_items (
          snapshot_title,
          snapshot_color,
          snapshot_size,
          unit_price,
          quantity,
          total_price
        )
      `)
      .eq("order_number", orderNumber)
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json({ found: false });
    }

    const orderPhone = normalizeBdPhone(
      (data as any).delivery_address?.phone || (data as any).customer?.canonical_phone || ""
    );

    if (!orderPhone || orderPhone !== phone) {
      return NextResponse.json({ found: false });
    }

    // Return only safe public fields (never expose steadfast_error or internal locks)
    return NextResponse.json({
      found: true,
      order: {
        id: data.id,
        order_number: data.order_number,
        status: data.status,
        payment_status: data.payment_status,
        payment_method: data.payment_method,
        delivery_zone: data.delivery_zone,
        delivery_address: {
          full_name: (data as any).delivery_address?.full_name,
          district: (data as any).delivery_address?.district,
          city_area: (data as any).delivery_address?.city_area,
        },
        total_amount: data.total_amount,
        steadfast_tracking_link: data.steadfast_tracking_link || null,
        steadfast_status: data.steadfast_status || null,
        created_at: data.created_at,
        customer: (data as any).customer
          ? { full_name: (data as any).customer.full_name }
          : null,
        items: data.items || [],
      },
    });
  } catch (err) {
    console.error("Track order error:", err);
    return NextResponse.json({ found: false }, { status: 500 });
  }
}
