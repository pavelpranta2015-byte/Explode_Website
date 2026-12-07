import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { authenticateAdminRequest } from "@/lib/adminAuth";
import { normalizeBdPhone } from "@/lib/steadfast";
import { applyCategoryDiscount } from "@/lib/discounts";
import { decrementVariantStock, restoreVariantStock } from "@/lib/stock";
import { PRODUCTS } from "@/data/products";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      customerName,
      phone,
      altPhone,
      deliveryZone,
      deliveryAddress,
      paymentMethod = "cod",
      claimedTrxId,
      paymentNumber,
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

    const serverShippingFee = deliveryZone === "inside" ? 80 : 130;
    const supabase = await createAdminClient();

    // Calculate item prices and subtotal strictly on the server
    const verifiedItems: any[] = [];
    let serverSubtotal = 0;

    for (const i of items) {
      const qty = Math.max(1, Math.min(100, Math.floor(Number(i.quantity) || 1)));
      let unitPrice = 0;
      let categorySlug: string | null = null;

      if (i.variantId && UUID_REGEX.test(i.variantId)) {
        const { data: vData } = await supabase
          .from("product_variants")
          .select("price, products ( categories ( slug ) )")
          .eq("id", i.variantId)
          .maybeSingle();
        if (vData?.price) {
          unitPrice = Number(vData.price);
          categorySlug = (vData as any).products?.categories?.slug || null;
        }
      }

      if (!unitPrice && i.productId && UUID_REGEX.test(i.productId)) {
        const { data: pData } = await supabase
          .from("products")
          .select("base_price, categories ( slug )")
          .eq("id", i.productId)
          .maybeSingle();
        if (pData?.base_price) {
          unitPrice = Number(pData.base_price);
          categorySlug = (pData as any).categories?.slug || null;
        }
      }

      if (!unitPrice) {
        const staticProd = PRODUCTS.find(
          (p) => p.id === i.productId || p.slug === i.slug
        );
        if (staticProd) {
          const staticVar = staticProd.variants?.find((v) => v.id === i.variantId);
          unitPrice = Number(staticVar?.price || staticProd.price || 0);
          categorySlug = staticProd.categorySlug || null;
        }
      }

      if (!unitPrice || unitPrice <= 0) {
        return NextResponse.json(
          { success: false, message: "Invalid product or price in cart." },
          { status: 400 }
        );
      }

      unitPrice = applyCategoryDiscount(unitPrice, categorySlug).price;

      const lineTotal = unitPrice * qty;
      serverSubtotal += lineTotal;
      verifiedItems.push({
        variantId: i.variantId && UUID_REGEX.test(i.variantId) ? i.variantId : null,
        title: String(i.title || "Product").slice(0, 200),
        color: i.color ? String(i.color).slice(0, 100) : null,
        size: i.size ? String(i.size).slice(0, 50) : null,
        image: i.image ? String(i.image).slice(0, 500) : null,
        unitPrice,
        quantity: qty,
        totalPrice: lineTotal,
      });
    }

    const serverTotalAmount = serverSubtotal + serverShippingFee;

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

      if (custError) {
        console.error("Customer creation error:", custError);
      } else {
        customerId = newCustomer?.id;
      }
    }

    if (!customerId) {
      throw new Error("Could not register or find customer profile");
    }

    // 2. Generate sequential unique order number starting from 0 (EX-0000, EX-0001...)
    const { count: orderCount } = await supabase
      .from("orders")
      .select("*", { count: "exact", head: true });

    let seq = orderCount || 0;
    let orderNumber = `EX-${String(seq).padStart(4, "0")}`;

    // Guarantee uniqueness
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

    // 3. Store full address and payment info in JSONB
    const addressPayload = {
      full_name: customerName.trim(),
      phone: cleanPhone,
      alt_phone: cleanAltPhone,
      district: deliveryAddress?.district || "",
      city_area: deliveryAddress?.cityArea || "",
      address: deliveryAddress?.fullAddress || "",
      delivery_instructions: deliveryNotes || "",
      payment_trx_id: claimedTrxId || null,
      payment_account: paymentNumber || null,
    };

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        order_number: orderNumber,
        customer_id: customerId,
        status: "pending",
        payment_status: "unpaid",
        verified_paid_amount: 0,
        payment_method: paymentMethod,
        delivery_zone: zoneCode,
        delivery_address: addressPayload,
        subtotal: serverSubtotal,
        shipping_fee: serverShippingFee,
        discount_amount: 0,
        total_amount: serverTotalAmount,
      })
      .select("id, order_number, total_amount, created_at")
      .single();

    if (orderError || !order) {
      console.error("Order insertion error:", orderError);
      throw new Error(orderError?.message || "Failed to create order record");
    }

    // 4. Insert order items snapshot (variant_id must be valid UUID or null)
    const orderItemsPayload = verifiedItems.map((i) => ({
      order_id: order.id,
      variant_id: i.variantId && UUID_REGEX.test(i.variantId) ? i.variantId : null,
      snapshot_title: i.title,
      snapshot_color: i.color,
      snapshot_size: i.size,
      snapshot_image: i.image,
      unit_price: i.unitPrice,
      quantity: i.quantity,
      total_price: i.totalPrice,
    }));

    let { error: itemsError } = await supabase
      .from("order_items")
      .insert(orderItemsPayload);

    if (itemsError) {
      console.error("Order items error (retrying with variant_id=null):", itemsError);
      const fallbackPayload = orderItemsPayload.map((row) => ({ ...row, variant_id: null }));
      const retry = await supabase.from("order_items").insert(fallbackPayload);
      itemsError = retry.error;
    }

    if (!itemsError) {
      await decrementVariantStock(supabase, verifiedItems);
    }

    // 5. If manual digital payment, record payment entry
    if (paymentMethod !== "cod" && (claimedTrxId || paymentNumber)) {
      try {
        await supabase.from("payments").insert({
          order_id: order.id,
          amount: Number(totalAmount) || 0,
          payment_method: paymentMethod,
          transaction_id: claimedTrxId || null,
          payer_account: paymentNumber || null,
          status: "submitted",
        });
      } catch (pErr) {
        console.error("Payment insert error:", pErr);
      }
    }

    return NextResponse.json({
      success: true,
      orderNumber: order.order_number,
      totalAmount: order.total_amount,
    });
  } catch (err: any) {
    console.error("Order API error:", err);
    return NextResponse.json(
      { success: false, message: err?.message || "Order placement failed" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const isAdmin = await authenticateAdminRequest(req);
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const supabase = await createAdminClient();

    const { data: orders, error } = await supabase
      .from("orders")
      .select(`
        *,
        customer:customers (
          id,
          full_name,
          canonical_phone,
          alt_phone
        ),
        items:order_items (
          id,
          snapshot_title,
          snapshot_color,
          snapshot_size,
          snapshot_image,
          unit_price,
          quantity,
          total_price
        )
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Fetch orders error:", error);
      return NextResponse.json({ success: false, orders: [] }, { status: 500 });
    }

    return NextResponse.json({ success: true, orders: orders || [] });
  } catch (err: any) {
    console.error("Orders GET error:", err);
    return NextResponse.json({ success: false, orders: [] }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const isAdmin = await authenticateAdminRequest(req);
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      orderId,
      status,
      paymentStatus,
      customerName,
      phone,
      district,
      cityArea,
      address,
      deliveryNotes,
      subtotal,
      shippingFee,
      discountAmount,
      totalAmount,
      verifiedPaidAmount,
      steadfastConsignmentId,
      steadfastTrackingCode,
      steadfastTrackingLink,
      steadfastStatus,
      partialDeliveryReason,
      partialDeliveredAmount,
      items,
    } = body;

    if (!orderId) {
      return NextResponse.json({ success: false, message: "orderId required" }, { status: 400 });
    }

    const supabase = await createAdminClient();

    const updates: any = {
      updated_at: new Date().toISOString(),
    };
    if (status) updates.status = status;
    if (paymentStatus) updates.payment_status = paymentStatus;
    if (subtotal !== undefined) updates.subtotal = Number(subtotal) || 0;
    if (shippingFee !== undefined) updates.shipping_fee = Number(shippingFee) || 0;
    if (discountAmount !== undefined) updates.discount_amount = Number(discountAmount) || 0;
    if (totalAmount !== undefined) updates.total_amount = Number(totalAmount) || 0;
    if (verifiedPaidAmount !== undefined) {
      updates.verified_paid_amount = Math.max(0, Number(verifiedPaidAmount) || 0);
    }
    if (steadfastConsignmentId !== undefined) {
      updates.steadfast_consignment_id = steadfastConsignmentId
        ? Number(steadfastConsignmentId) || null
        : null;
    }
    if (steadfastTrackingCode !== undefined) {
      updates.steadfast_tracking_code = steadfastTrackingCode
        ? String(steadfastTrackingCode).trim()
        : null;
    }
    if (steadfastTrackingLink !== undefined) {
      updates.steadfast_tracking_link = steadfastTrackingLink
        ? String(steadfastTrackingLink).trim()
        : null;
    }
    if (steadfastStatus !== undefined) {
      updates.steadfast_status = steadfastStatus ? String(steadfastStatus).trim() : null;
      if (steadfastStatus) updates.steadfast_error = null;
    }

    if (
      customerName !== undefined ||
      phone !== undefined ||
      district !== undefined ||
      cityArea !== undefined ||
      address !== undefined ||
      deliveryNotes !== undefined ||
      partialDeliveryReason !== undefined ||
      partialDeliveredAmount !== undefined
    ) {
      const { data: existingOrder } = await supabase
        .from("orders")
        .select("customer_id, delivery_address")
        .eq("id", orderId)
        .single();

      const prevAddr = existingOrder?.delivery_address || {};
      const cleanPhone = phone !== undefined ? normalizeBdPhone(phone) : prevAddr.phone;

      updates.delivery_address = {
        ...prevAddr,
        ...(customerName !== undefined ? { full_name: String(customerName).trim() } : {}),
        ...(phone !== undefined ? { phone: cleanPhone } : {}),
        ...(district !== undefined ? { district: String(district).trim() } : {}),
        ...(cityArea !== undefined ? { city_area: String(cityArea).trim() } : {}),
        ...(address !== undefined ? { address: String(address).trim() } : {}),
        ...(deliveryNotes !== undefined ? { delivery_instructions: String(deliveryNotes).trim() } : {}),
        ...(partialDeliveryReason !== undefined
          ? { partial_delivery_reason: String(partialDeliveryReason).trim() }
          : {}),
        ...(partialDeliveredAmount !== undefined
          ? { partial_delivered_amount: Math.max(0, Number(partialDeliveredAmount) || 0) }
          : {}),
      };

      if (existingOrder?.customer_id && (customerName !== undefined || phone !== undefined)) {
        const custUpdates: any = { updated_at: new Date().toISOString() };
        if (customerName !== undefined) custUpdates.full_name = String(customerName).trim();
        if (phone !== undefined && cleanPhone) custUpdates.canonical_phone = cleanPhone;
        await supabase.from("customers").update(custUpdates).eq("id", existingOrder.customer_id);
      }
    }

    let { data, error } = await supabase
      .from("orders")
      .update(updates)
      .eq("id", orderId)
      .select()
      .single();

    let fallbackStatus: string | undefined;
    if (
      error &&
      updates.status === "partial_delivered" &&
      (error.message?.toLowerCase().includes("check constraint") ||
        error.message?.toLowerCase().includes("invalid input value for enum"))
    ) {
      const { data: existingOrder } = await supabase
        .from("orders")
        .select("delivery_address")
        .eq("id", orderId)
        .single();

      updates.status = "delivered";
      updates.delivery_address = {
        ...(updates.delivery_address || existingOrder?.delivery_address || {}),
        is_partial_delivered: true,
      };
      fallbackStatus = "partial_delivered";
      const retry = await supabase
        .from("orders")
        .update(updates)
        .eq("id", orderId)
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    if (Array.isArray(items)) {
      const { data: orderItemsToRestore } = await supabase
      .from("order_items")
      .select("variant_id, quantity")
      .eq("order_id", orderId);

    if (orderItemsToRestore && orderItemsToRestore.length > 0) {
      await restoreVariantStock(supabase, orderItemsToRestore);
    }

    await supabase.from("order_items").delete().eq("order_id", orderId);
      if (items.length > 0) {
        const rows = items.map((it: any) => ({
          order_id: orderId,
          product_id: it.product_id || null,
          variant_id: it.variant_id || null,
          snapshot_title: String(it.snapshot_title || "Product"),
          snapshot_color: String(it.snapshot_color || "Default"),
          snapshot_size: String(it.snapshot_size || "Standard"),
          snapshot_image: it.snapshot_image ? String(it.snapshot_image) : null,
          unit_price: Number(it.unit_price) || 0,
          quantity: Math.max(1, Number(it.quantity) || 1),
          line_total: Number(it.line_total) || (Number(it.unit_price) || 0) * (Number(it.quantity) || 1),
        }));
        await supabase.from("order_items").insert(rows);
      }
    }

    return NextResponse.json({ success: true, order: data, ...(fallbackStatus ? { fallbackStatus } : {}) });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Update failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const isAdmin = await authenticateAdminRequest(req);
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const orderId = req.nextUrl.searchParams.get("orderId");
    if (!orderId) {
      return NextResponse.json({ success: false, message: "orderId is required" }, { status: 400 });
    }

    const supabase = await createAdminClient();
    const { data: orderItemsToRestore } = await supabase
      .from("order_items")
      .select("variant_id, quantity")
      .eq("order_id", orderId);

    if (orderItemsToRestore && orderItemsToRestore.length > 0) {
      await restoreVariantStock(supabase, orderItemsToRestore);
    }

    await supabase.from("order_items").delete().eq("order_id", orderId);
    await supabase.from("payments").delete().eq("order_id", orderId);

    const { error } = await supabase.from("orders").delete().eq("id", orderId);
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Delete failed" }, { status: 500 });
  }
}
