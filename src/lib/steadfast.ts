import { createAdminClient } from "@/lib/supabase/server";

const STEADFAST_BASE_URL = "https://portal.packzy.com/api/v1";
const REQUEST_TIMEOUT_MS = 10000;

/**
 * Normalize a Bangladeshi phone number to 11 digits starting with 01.
 * Strips spaces, hyphens, and '+'. Only removes leading '88' if it starts with '8801'.
 */
export function normalizeBdPhone(rawPhone: string | null | undefined): string {
  if (!rawPhone) return "";
  let digits = rawPhone.replace(/[^0-9]/g, "");
  if (digits.startsWith("8801")) {
    digits = digits.slice(2);
  }
  return digits;
}

export function isValidBdPhone(phone: string): boolean {
  return /^01\d{9}$/.test(phone);
}

function getSteadfastHeaders(): Record<string, string> | null {
  const apiKey = process.env.STEADFAST_API_KEY;
  const secretKey = process.env.STEADFAST_SECRET_KEY;
  if (!apiKey || !secretKey) {
    return null;
  }
  return {
    "Api-Key": apiKey,
    "Secret-Key": secretKey,
    "Content-Type": "application/json",
  };
}

async function fetchWithTimeout(url: string, options: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export interface SteadfastRecoveryResult {
  recovered: boolean;
  consignmentId: number | null;
  deliveryStatus: string | null;
  error?: string;
}

/**
 * Recover parcel status and consignment_id by invoice when a request times out
 * or Steadfast reports THIS_INVOICE_ALREADY_EXISTS.
 * Treats "unknown" or failed lookup as unconfirmed (not booked).
 */
export async function recoverSteadfastByInvoice(
  invoice: string,
  headers: Record<string, string>
): Promise<SteadfastRecoveryResult> {
  try {
    const statusRes = await fetchWithTimeout(
      `${STEADFAST_BASE_URL}/status_by_invoice/${encodeURIComponent(invoice)}`,
      { method: "GET", headers }
    );

    if (statusRes.status === 401) {
      return {
        recovered: false,
        consignmentId: null,
        deliveryStatus: null,
        error: "Steadfast authentication failed (401). Check API keys.",
      };
    }

    const statusData = await statusRes.json().catch(() => null);
    const deliveryStatus = statusData?.delivery_status;

    if (!statusRes.ok || !deliveryStatus || deliveryStatus === "unknown") {
      return {
        recovered: false,
        consignmentId: null,
        deliveryStatus: null,
        error: "Could not confirm parcel status by invoice.",
      };
    }

    // Also fetch tracking history to get consignment_id if available
    let consignmentId: number | null = null;
    try {
      const trackRes = await fetchWithTimeout(
        `${STEADFAST_BASE_URL}/trackings_by_invoice/${encodeURIComponent(invoice)}`,
        { method: "GET", headers }
      );
      if (trackRes.ok) {
        const trackData = await trackRes.json().catch(() => null);
        if (Array.isArray(trackData?.tracking) && trackData.tracking.length > 0) {
          const cid = trackData.tracking[0]?.consignment_id;
          if (typeof cid === "number" || (typeof cid === "string" && /^\d+$/.test(cid))) {
            consignmentId = Number(cid);
          }
        }
      }
    } catch {
      // Non-fatal: we still have valid deliveryStatus
    }

    return {
      recovered: true,
      consignmentId,
      deliveryStatus,
    };
  } catch (err: any) {
    return {
      recovered: false,
      consignmentId: null,
      deliveryStatus: null,
      error: err?.name === "AbortError" ? "Steadfast recovery timed out." : "Steadfast recovery failed.",
    };
  }
}

export interface BookOrderResult {
  success: boolean;
  alreadyBooked?: boolean;
  consignmentId?: number | null;
  trackingCode?: string | null;
  trackingLink?: string | null;
  status?: string | null;
  error?: string;
}

/**
 * Atomically locks an order in Supabase and books a parcel with Steadfast.
 * Never books the same order twice, even under concurrent requests.
 */
export async function bookOrderWithSteadfastLock(orderId: string): Promise<BookOrderResult> {
  const headers = getSteadfastHeaders();
  const supabase = await createAdminClient();

  if (!headers) {
    const msg = "Steadfast API keys are not configured on the server.";
    await supabase
      .from("orders")
      .update({ steadfast_error: msg, updated_at: new Date().toISOString() })
      .eq("id", orderId);
    return { success: false, error: msg };
  }

  // 1. Acquire atomic lock (only if not already booked/recovered and not locked within last 2 minutes)
  const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const nowIso = new Date().toISOString();

  const { data: lockedOrder, error: lockError } = await supabase
    .from("orders")
    .update({
      steadfast_booking_in_progress: true,
      steadfast_booking_locked_at: nowIso,
    })
    .eq("id", orderId)
    .is("steadfast_consignment_id", null)
    .is("steadfast_status", null)
    .or(`steadfast_booking_in_progress.eq.false,steadfast_booking_locked_at.lt.${twoMinutesAgo}`)
    .select("*")
    .maybeSingle();

  if (lockError) {
    return { success: false, error: "Database lock error: " + lockError.message };
  }

  if (!lockedOrder) {
    return {
      success: false,
      alreadyBooked: true,
      error: "Order is already booked or booking is currently in progress.",
    };
  }

  try {
    // 2. Validate and prepare Steadfast payload from DB order record
    const invoice = String(lockedOrder.order_number || "").trim();
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(invoice)) {
      throw new Error("Invalid invoice format for Steadfast.");
    }

    const addr = lockedOrder.delivery_address || {};
    const recipientName = String(addr.full_name || "Customer").trim().slice(0, 100);
    if (!recipientName) {
      throw new Error("Recipient name is required.");
    }

    const recipientPhone = normalizeBdPhone(addr.phone);
    if (!isValidBdPhone(recipientPhone)) {
      throw new Error("Recipient phone must be 11 digits starting with 01.");
    }

    const rawAddr = String(addr.address || "").trim();
    const rawCity = String(addr.city_area || "").trim();
    const rawDist = String(addr.district || "").trim();
    const fullAddrParts = [rawAddr];
    if (rawCity && !rawAddr.toLowerCase().includes(rawCity.toLowerCase())) {
      fullAddrParts.push(rawCity);
    }
    if (
      rawDist &&
      rawDist.toLowerCase() !== rawCity.toLowerCase() &&
      !rawAddr.toLowerCase().includes(rawDist.toLowerCase())
    ) {
      fullAddrParts.push(rawDist);
    }
    const recipientAddress = fullAddrParts.filter(Boolean).join(", ").trim().slice(0, 490);
    if (!recipientAddress) {
      throw new Error("Recipient address is required.");
    }

    // Server-side COD calculation: total_amount minus verified_paid_amount (0 if fully paid)
    const totalAmount = Number(lockedOrder.total_amount) || 0;
    const verifiedPaid = Number(lockedOrder.verified_paid_amount) || 0;
    const codAmount =
      lockedOrder.payment_status === "paid"
        ? 0
        : Math.max(0, Math.min(1000000, Math.round(totalAmount - verifiedPaid)));

    const payload: Record<string, any> = {
      invoice,
      recipient_name: recipientName,
      recipient_phone: recipientPhone,
      recipient_address: recipientAddress,
      cod_amount: codAmount,
    };

    if (addr.delivery_instructions) {
      payload.note = String(addr.delivery_instructions).trim().slice(0, 480);
    }

    const altPhone = normalizeBdPhone(addr.alt_phone);
    if (altPhone && isValidBdPhone(altPhone)) {
      payload.alternative_phone = altPhone;
    }

    // 3. Call Steadfast POST /create_order with 10s timeout
    let res: Response;
    try {
      res = await fetchWithTimeout(`${STEADFAST_BASE_URL}/create_order`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
    } catch (fetchErr: any) {
      // Timeout or network error: attempt recovery by invoice
      const recovery = await recoverSteadfastByInvoice(invoice, headers);
      if (recovery.recovered) {
        await supabase
          .from("orders")
          .update({
            steadfast_consignment_id: recovery.consignmentId,
            steadfast_status: recovery.deliveryStatus,
            steadfast_error: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", orderId);

        return {
          success: true,
          consignmentId: recovery.consignmentId,
          status: recovery.deliveryStatus,
        };
      }
      throw new Error(
        fetchErr?.name === "AbortError"
          ? "Steadfast request timed out. Please retry."
          : "Network error contacting Steadfast."
      );
    }

    if (res.status === 401) {
      throw new Error("Steadfast authentication failed (401). Please verify API keys.");
    }

    const data = await res.json().catch(() => null);

    if (res.ok && data?.status === 200 && data?.consignment) {
      const c = data.consignment;
      await supabase
        .from("orders")
        .update({
          steadfast_consignment_id: c.consignment_id,
          steadfast_tracking_code: c.tracking_code || null,
          steadfast_tracking_link: c.tracking_link || null,
          steadfast_status: c.status || "in_review",
          steadfast_error: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);

      return {
        success: true,
        consignmentId: c.consignment_id,
        trackingCode: c.tracking_code,
        trackingLink: c.tracking_link,
        status: c.status || "in_review",
      };
    }

    // Check if invoice already exists on Steadfast
    const errorStr = JSON.stringify(data || {});
    if (errorStr.includes("THIS_INVOICE_ALREADY_EXISTS")) {
      const recovery = await recoverSteadfastByInvoice(invoice, headers);
      if (recovery.recovered) {
        await supabase
          .from("orders")
          .update({
            steadfast_consignment_id: recovery.consignmentId,
            steadfast_status: recovery.deliveryStatus,
            steadfast_error: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", orderId);

        return {
          success: true,
          consignmentId: recovery.consignmentId,
          status: recovery.deliveryStatus,
        };
      }
    }

    // Handle SERVICE_TEMPORARILY_SUSPENDED or validation errors
    const errMsg =
      data?.code === "SERVICE_TEMPORARILY_SUSPENDED"
        ? "Steadfast service is temporarily suspended for this area."
        : data?.errors
        ? JSON.stringify(data.errors)
        : data?.message || `Steadfast booking failed (HTTP ${res.status}).`;

    throw new Error(errMsg);
  } catch (err: any) {
    const errorMessage = err?.message || "Steadfast booking failed.";
    await supabase
      .from("orders")
      .update({
        steadfast_error: errorMessage,
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);

    return { success: false, error: errorMessage };
  } finally {
    // Always release the lock
    await supabase
      .from("orders")
      .update({ steadfast_booking_in_progress: false })
      .eq("id", orderId);
  }
}

/**
 * Check parcel delivery status by consignment_id or invoice.
 * Enforces 60-second cooldown via steadfast_last_checked_at.
 */
export async function checkSteadfastOrderStatus(orderId: string): Promise<{
  success: boolean;
  deliveryStatus?: string;
  cached?: boolean;
  error?: string;
}> {
  const headers = getSteadfastHeaders();
  if (!headers) {
    return { success: false, error: "Steadfast API keys are not configured." };
  }

  const supabase = await createAdminClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select("id, order_number, steadfast_consignment_id, steadfast_status, steadfast_last_checked_at")
    .eq("id", orderId)
    .single();

  if (error || !order) {
    return { success: false, error: "Order not found." };
  }

  if (!order.steadfast_consignment_id && !order.steadfast_status) {
    return { success: false, error: "This order has not been booked with Steadfast yet." };
  }

  // Enforce 60-second cooldown
  if (order.steadfast_last_checked_at) {
    const lastChecked = new Date(order.steadfast_last_checked_at).getTime();
    if (Date.now() - lastChecked < 60 * 1000) {
      return {
        success: true,
        deliveryStatus: order.steadfast_status || "in_review",
        cached: true,
      };
    }
  }

  const endpoint = order.steadfast_consignment_id
    ? `${STEADFAST_BASE_URL}/status_by_cid/${order.steadfast_consignment_id}`
    : `${STEADFAST_BASE_URL}/status_by_invoice/${encodeURIComponent(order.order_number)}`;

  try {
    const res = await fetchWithTimeout(endpoint, { method: "GET", headers });
    if (res.status === 401) {
      return { success: false, error: "Steadfast authentication failed (401)." };
    }

    const data = await res.json().catch(() => null);
    if (res.ok && data?.delivery_status) {
      const updates: Record<string, any> = {
        steadfast_status: data.delivery_status,
        steadfast_last_checked_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (data.delivery_status === "delivered") {
        updates.status = "delivered";
        updates.payment_status = "paid";
      } else if (data.delivery_status === "partial_delivered") {
        updates.status = "partial_delivered";
      } else if (data.delivery_status === "cancelled") {
        updates.status = "cancelled";
      }

      await supabase.from("orders").update(updates).eq("id", orderId);

      return {
        success: true,
        deliveryStatus: data.delivery_status,
        cached: false,
      };
    }

    return { success: false, error: data?.message || "Failed to fetch status from Steadfast." };
  } catch (err: any) {
    return {
      success: false,
      error: err?.name === "AbortError" ? "Status check timed out." : "Network error checking status.",
    };
  }
}
