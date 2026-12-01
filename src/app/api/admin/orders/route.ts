import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { authenticateAdminRequest } from "@/lib/adminAuth";
import { bookOrderWithSteadfastLock, normalizeBdPhone } from "@/lib/steadfast";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  try {
    const isAdmin = await authenticateAdminRequest(req);
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      customerName,
      phone,
      altPhone,
      deliveryZone,
      deliveryAddress,
      paymentMethod = "cod",
      paymentStatus = "unpaid",
      verifiedPaidAmount = 0,
      subtotal,
      shippingFee,
      discountAmount = 0,
      totalAmount,
      items,
      deliveryNotes,
    } = body;

    if (!customerName || !phone || !items || !items.length) {
      return NextResponse.json(
        { success: false, message: "Missing required order fields" },
        { status: 400 }
      );
    }

    const cleanPhone = normalizeBdPhone(phone);
    const cleanAltPhone = altPhone ? normalizeBdPhone(altPhone) : null;
    const zoneCode =
      deliveryZone === "inside"
        ? "inside_dhaka"
        : deliveryZone === "suburbs"
        ? "dhaka_suburbs"
        : "outside_dhaka";

    const supabase = await createAdminClient();

    // 1. Find or create canonical customer
    let customerId: string | null = null;
    const { data: existingCustomer } = await supabase
      .from("customers")
      .select("id")
      .eq("canonical_phone", cleanPhone)
      .maybeSingle();

    if (existingCustomer) {
      customerId = existingCustomer.id;
      await supabase
        .from("customers")
        .update({
          full_name: customerName.trim(),
          alt_phone: cleanAltPhone,
          updated_at: new Date().toISOString(),
        })
        .eq("id", customerId);
    } else {
      const { data: newCustomer, error: custError } = await supabase
        .from("customers")
        .insert({
          canonical_phone: cleanPhone,
          full_name: customerName.trim(),
          alt_phone: cleanAltPhone,
        })
        .select("id")
        .single();

      if (!custError && newCustomer) {
        customerId = newCustomer.id;
      }
    }

    if (!customerId) {
      throw new Error("Could not register or find customer profile");
    }

    // 2. Generate sequential unique order number
    const { count: orderCount } = await supabase
      .from("orders")
      .select("*", { count: "exact", head: true });

    let seq = orderCount || 0;
    let orderNumber = `EX-${String(seq).padStart(4, "0")}`;

    while (true) {
      const { data: existing } = await supabase
        .from("orders")
        .select("id")
        .eq("order_number", orderNumber)
        .maybeSingle();
      if (!existing) break;
      seq++;
      orderNumber = `EX-${String(seq).padStart(4, "0")}`;
    }

    const addressPayload = {
      full_name: customerName.trim(),
      phone: cleanPhone,
      alt_phone: cleanAltPhone,
      district: deliveryAddress?.district || "",
      city_area: deliveryAddress?.cityArea || "",
      address: deliveryAddress?.fullAddress || "",
      delivery_instructions: deliveryNotes || "",
    };

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        order_number: orderNumber,
        customer_id: customerId,
        status: "confirmed",
        payment_status: paymentStatus === "paid" ? "paid" : "unpaid",
        verified_paid_amount: Math.max(0, Number(verifiedPaidAmount) || 0),
        payment_method: paymentMethod,
        delivery_zone: zoneCode,
        delivery_address: addressPayload,
        subtotal: Number(subtotal) || 0,
        shipping_fee: Number(shippingFee) || 0,
        discount_amount: Number(discountAmount) || 0,
        total_amount: Number(totalAmount) || 0,
      })
      .select("id, order_number, total_amount, created_at")
      .single();

    if (orderError || !order) {
      throw new Error(orderError?.message || "Failed to create manual order record");
    }

    const orderItemsPayload = items.map((i: any) => ({
      order_id: order.id,
      variant_id: i.variantId && UUID_REGEX.test(i.variantId) ? i.variantId : null,
      snapshot_title: i.title || "Product",
      snapshot_color: i.color || null,
      snapshot_size: i.size || null,
      snapshot_image: i.image || null,
      unit_price: Number(i.unitPrice || i.price) || 0,
      quantity: Number(i.quantity) || 1,
      total_price: (Number(i.unitPrice || i.price) || 0) * (Number(i.quantity) || 1),
    }));

    await supabase.from("order_items").insert(orderItemsPayload);

    // 3. Automatically book Steadfast parcel for manual admin orders
    const steadfastResult = await bookOrderWithSteadfastLock(order.id);

    return NextResponse.json(
      {
        success: true,
        order: {
          id: order.id,
          orderNumber: order.order_number,
          totalAmount: order.total_amount,
          createdAt: order.created_at,
        },
        steadfast: steadfastResult,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Admin manual order error:", err);
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to create manual order" },
      { status: 500 }
    );
  }
}
