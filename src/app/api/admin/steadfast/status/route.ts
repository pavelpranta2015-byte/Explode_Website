import { NextRequest, NextResponse } from "next/server";
import { authenticateAdminRequest } from "@/lib/adminAuth";
import { checkSteadfastOrderStatus } from "@/lib/steadfast";

export async function GET(req: NextRequest) {
  try {
    const isAdmin = await authenticateAdminRequest(req);
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const orderId = req.nextUrl.searchParams.get("orderId");
    if (!orderId) {
      return NextResponse.json({ success: false, message: "orderId is required" }, { status: 400 });
    }

    const result = await checkSteadfastOrderStatus(orderId);
    if (!result.success) {
      return NextResponse.json({ success: false, message: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      deliveryStatus: result.deliveryStatus,
      cached: result.cached,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to check status" },
      { status: 500 }
    );
  }
}
