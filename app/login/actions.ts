"use server";
import { headers } from "next/headers";
import { isAllowedEmail, supabaseServer } from "@/lib/auth/supabase";

export async function sendMagicLink(_: unknown, form: FormData): Promise<{ ok: boolean; message: string }> {
  const email = String(form.get("email") ?? "").trim();
  // Same response either way so the login page doesn't reveal which email is allowed.
  const message = "If that address is allowed, a sign-in link is on its way.";
  if (!isAllowedEmail(email)) return { ok: true, message };
  const h = await headers();
  const origin = process.env.APP_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${origin}/auth/callback` } });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message };
}
