import { getAuth } from "@/server/auth/auth";

// Better Auth's own endpoints are not a public API here. Sign-up, sign-in, and sign-out run through
// our Server Actions, which enforce validation, age rules, and rate limits. The only endpoint
// browsers need directly is the link in the confirmation email, so only that one is forwarded and
// everything else (including every admin endpoint) is not found.
const forwarded = new Set(["/api/auth/verify-email"]);

export async function GET(request: Request) {
  const { pathname } = new URL(request.url);
  if (!forwarded.has(pathname)) return new Response(null, { status: 404 });
  return getAuth().handler(request);
}
