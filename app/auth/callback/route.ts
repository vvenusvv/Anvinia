import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/auth/supabase";

// Handles the sign-in link in the email. The link only works in the browser that
// requested it; otherwise the login page asks for the emailed code instead.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/", url.origin));
  }
  return NextResponse.redirect(new URL("/login", url.origin));
}
