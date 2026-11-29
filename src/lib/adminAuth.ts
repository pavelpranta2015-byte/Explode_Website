import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/server";

const AUTH_COOKIE_NAME = "explode_admin_session";
const SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours

function getSigningSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    "explode-bd-admin-secret-seed-2026-modest-fashion"
  );
}

/**
 * Generate a cryptographically signed HMAC token for the admin session
 */
export function generateAdminSessionToken(): string {
  const payload = {
    role: "admin",
    issuedAt: Date.now(),
    expiresAt: Date.now() + SESSION_MAX_AGE * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

/**
 * Verify incoming admin session token from Cookie or Authorization header
 */
export function verifyAdminSessionToken(token: string | null | undefined): boolean {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [encodedPayload, providedSignature] = parts;
  const expectedSignature = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");

  if (
    !crypto.timingSafeEqual(
      Buffer.from(providedSignature),
      Buffer.from(expectedSignature)
    )
  ) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    if (payload.role !== "admin") return false;
    if (Date.now() > payload.expiresAt) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Guard function for all admin Next.js Route Handlers
 */
export async function authenticateAdminRequest(req: NextRequest): Promise<boolean> {
  // 1. Check HttpOnly cookie
  const cookieToken = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (verifyAdminSessionToken(cookieToken)) return true;

  // 2. Check Authorization Bearer header
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const headerToken = authHeader.substring(7);
    if (verifyAdminSessionToken(headerToken)) return true;
  }

  return false;
}
