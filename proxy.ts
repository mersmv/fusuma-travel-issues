import { NextResponse, type NextRequest } from "next/server";
import { cliente } from "./lib/server/supabase.ts";

export async function proxy(request: NextRequest) {
  const response = new NextResponse();
  const supabase = cliente({
    getAll: () => request.cookies.getAll(),
    setAll(changes, headers) {
      for (const { name, value, options } of changes) {
        request.cookies.set(name, value);
        response.cookies.set(name, value, options);
      }
      Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
    },
  });
  await supabase.auth.getClaims();
  return NextResponse.next({ request, headers: response.headers });
}

export const config = {
  matcher: ["/", "/avisos", "/admin/:path*", "/tablero/:path*", "/tickets/:path*"],
};
