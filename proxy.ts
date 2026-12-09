import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { can, type Capability } from "@/lib/auth/can";
import type { RoleType } from "@/types/database";

const ROUTE_RULES: { pattern: RegExp; capability: Capability }[] = [
  { pattern: /^\/admin\/logs/, capability: "logs.read" },
  { pattern: /^\/dashboard\/settings\/users/, capability: "users.manage" },
  { pattern: /^\/dashboard\/settings(\/|$)/, capability: "settings.manage" },
  { pattern: /^\/dashboard\/financeiro/, capability: "finance.manage" },
  { pattern: /^\/dashboard\/estoque/, capability: "inventory.manage" },
];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // CRITICAL: don't put code between createServerClient and getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isPrivate =
    pathname.startsWith("/dashboard") || pathname.startsWith("/admin");

  // Rotas de /auth que precisam funcionar mesmo logado (fluxo de troca de senha).
  const authAllowedWhenLoggedIn =
    pathname.startsWith("/auth/update-password") ||
    pathname.startsWith("/auth/confirm") ||
    pathname.startsWith("/auth/error");

  // Já logado tentando acessar login ou home → manda para o dashboard
  if (
    user &&
    (pathname === "/" ||
      (pathname.startsWith("/auth/") && !authAllowedWhenLoggedIn))
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  // Não logado em rota privada → manda para login
  if (!user && isPrivate) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/login";
    return NextResponse.redirect(url);
  }

  if (!user || !isPrivate) return response;

  // Logado em rota privada com regra de capability — checa role
  const matchedRule = ROUTE_RULES.find((r) => r.pattern.test(pathname));
  if (!matchedRule) return response;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  // Falha ao ler o perfil (rede, token em renovação, etc.): não rebaixa o
  // usuário para "Produção" — deixa a página checar a permissão no servidor.
  if (profileError || !profile?.role) {
    console.error("[proxy] falha ao ler perfil", {
      pathname,
      error: profileError?.message,
    });
    return response;
  }
  const role = profile.role as RoleType;

  if (!can(role, matchedRule.capability)) {
    const url = request.nextUrl.clone();
    url.pathname = "/forbidden";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - images - .svg, .png, .jpg, .jpeg, .gif, .webp
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
