import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type CurrentUser } from "./get-current-user";
import { can, type Capability } from "./can";

export class ForbiddenError extends Error {
  readonly code = "FORBIDDEN";
  constructor(message = "Você não tem permissão para esta ação.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class UnauthenticatedError extends Error {
  readonly code = "UNAUTHENTICATED";
  constructor(message = "Sessão expirada. Faça login novamente.") {
    super(message);
    this.name = "UnauthenticatedError";
  }
}

export async function requireCapability(
  cap: Capability,
): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthenticatedError();
  if (!can(user.role, cap)) throw new ForbiddenError();
  return user;
}

export function isAuthError(err: unknown): err is ForbiddenError | UnauthenticatedError {
  return err instanceof ForbiddenError || err instanceof UnauthenticatedError;
}

/**
 * Gate de Server Action: retorna um ActionResult de erro pronto se a role
 * atual não tiver a capability, senão retorna null e o caller continua.
 *
 * Uso:
 *   const denied = await gate("settings.manage");
 *   if (denied) return denied;
 */
export async function gate(
  cap: Capability,
): Promise<{ success: false; error: string } | null> {
  try {
    await requireCapability(cap);
    return null;
  } catch (err) {
    if (isAuthError(err)) return { success: false, error: err.message };
    throw err;
  }
}

/**
 * Guarda de página (Server Component): redireciona para login/forbidden se
 * o usuário não tiver a capability. Complementa a checagem do proxy.
 */
export async function requirePageCapability(cap: Capability): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");
  if (!can(user.role, cap)) redirect("/forbidden");
  return user;
}
