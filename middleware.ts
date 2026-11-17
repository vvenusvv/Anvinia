import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const PUBLIC = [/^\/login/, /^\/auth\//, /^\/api\/ingest\//, /^\/api\/cron\//, /^\/manifest\.webmanifest$/, /^\/icon/, /^\/apple-touch-icon\.png$/];

export async function middleware(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    // Auth not configured: allowed only outside production (local development).
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_NO_AUTH !== "1") {
      return new NextResponse("Auth is not configured (set NEXT_PUBLIC_SUPABASE_URL / ANON_KEY).", { status: 503 });
    }
    return NextResponse.next();
  }
  if (PUBLIC.some((r) => r.test(req.nextUrl.pathname))) return NextResponse.next();

  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  const allowed = (process.env.ALLOWED_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase());
  if (!user || !allowed.includes((user.email ?? "").toLowerCase())) {
    const login = req.nextUrl.clone();
    login.pathname = "/login";
    login.search = "";
    return NextResponse.redirect(login);
  }
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
