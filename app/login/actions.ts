"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAllowedEmail, supabaseServer } from "@/lib/auth/supabase";

export type LoginState = { step: "email" | "code"; email?: string; ok: boolean; message: string } | null;

export async function loginAction(prev: LoginState, form: FormData): Promise<LoginState> {
  return form.get("code") != null ? verifyCode(form) : sendCode(form);
}

/** Emails a one-time code (and a sign-in link) to an allowed address. */
async function sendCode(form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  // Same response either way so the page doesn't reveal which address is allowed.
  const next: LoginState = { step: "code", email, ok: true, message: "If that address is allowed, a code is on its way. Check your inbox." };
  if (!isAllowedEmail(email)) return next;
  const h = await headers();
  const origin = process.env.APP_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback`, shouldCreateUser: true },
  });
  if (error) return { step: "email", email, ok: false, message: error.message };
  return next;
}

/** Checks the code from the email and signs in on this device. */
async function verifyCode(form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6,10}$/.test(token)) return { step: "code", email, ok: false, message: "Enter the digits from the email." };
  if (!isAllowedEmail(email)) return { step: "code", email, ok: false, message: "That code isn't valid or has expired." };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { step: "code", email, ok: false, message: "That code isn't valid or has expired. Request a new one." };
  redirect("/");
}
