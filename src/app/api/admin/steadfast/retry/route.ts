import { NextRequest, NextResponse } from "next/server";
import { authenticateAdminRequest } from "@/lib/adminAuth";
import { bookOrderWithSteadfastLock } from "@/lib/steadfast";

export async function POST(req: NextRequest) {
  try {
    const isAdmin = await authenticateAdminRequest(req);
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { orderId } = body;

    if (!orderId) {
      return NextResponse.json({ success: false, message: "orderId is required" }, { status: 400 });
    }

    const steadfastResult = await bookOrderWithSteadfastLock(orderId);

    return NextResponse.json({
      success: steadfastResult.success,
      steadfast: steadfastResult,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Failed to retry booking" },
      { status: 500 }
    );
  }
}
