import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { authenticateAdminRequest } from "@/lib/adminAuth";
import { bookOrderWithSteadfastLock } from "@/lib/steadfast";

export async function POST(req: NextRequest) {
  try {
    const isAdmin = await authenticateAdminRequest(req);
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { orderId, verifiedPaidAmount } = body;

    if (!orderId) {
      return NextResponse.json({ success: false, message: "orderId is required" }, { status: 400 });
    }

    const supabase = await createAdminClient();
    const updates: Record<string, any> = {
      status: "confirmed",
      updated_at: new Date().toISOString(),
    };

    if (verifiedPaidAmount !== undefined && verifiedPaidAmount !== null && verifiedPaidAmount !== "") {
      const paid = Math.max(0, Number(verifiedPaidAmount) || 0);
      updates.verified_paid_amount = paid;
    }

    const { error: updateErr } = await supabase
      .from("orders")
      .update(updates)
      .eq("id", orderId);

    if (updateErr) {
      return NextResponse.json({ success: false, message: updateErr.message }, { status: 500 });
    }

    const steadfastResult = await bookOrderWithSteadfastLock(orderId);

    return NextResponse.json({
      success: true,
      steadfast: steadfastResult,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to confirm and book order" },
      { status: 500 }
    );
  }
}
