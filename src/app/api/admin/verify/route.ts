import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { generateAdminSessionToken } from "@/lib/adminAuth";
import crypto from "crypto";

function sha256(str: string): string {
  return crypto.createHash("sha256").update(str).digest("hex");
}

export async function POST(req: NextRequest) {
  try {
    const { passcode } = await req.json();

    if (!passcode || typeof passcode !== "string") {
      return NextResponse.json({ success: false, message: "Passcode required" }, { status: 400 });
    }

    const trimmed = passcode.trim();
    const enteredHash = sha256(trimmed);

    // 1. Check if custom passcode hash is stored in Supabase
    const supabase = await createAdminClient();
    const { data: securityRow } = await supabase
      .from("delivery_settings")
      .select("estimated_delivery_en")
      .eq("zone_code", "admin_pass_hash")
      .maybeSingle();

    const storedHash = securityRow?.estimated_delivery_en;

    let isMatch = false;
    let customActive = false;

    if (storedHash && storedHash !== "DEFAULT") {
      if (enteredHash === storedHash) {
        isMatch = true;
        customActive = true;
      }
    } else {
      const envPasscode = process.env.ADMIN_PASSCODE;
      if (envPasscode && envPasscode.trim().length > 0) {
        if (trimmed === envPasscode.trim()) {
          isMatch = true;
          customActive = true;
        }
      } else if (trimmed === "ExplodeBD#2026" || trimmed === "explode2026@") {
        isMatch = true;
        customActive = false;
      }
    }

    if (!isMatch) {
      return NextResponse.json({ success: false, message: "Incorrect passcode. Access denied." }, { status: 401 });
    }

    // Generate secure session token and set HttpOnly Cookie
    const sessionToken = generateAdminSessionToken();
    const response = NextResponse.json({
      success: true,
      customActive,
      token: sessionToken,
    });

    response.cookies.set("explode_admin_session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 24, // 24 hours
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Server error" }, { status: 500 });
  }
}
