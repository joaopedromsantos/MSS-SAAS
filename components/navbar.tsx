import { getCurrentUser } from "@/lib/auth/get-current-user";
import { NavbarClient } from "./navbar-client";

export async function Navbar() {
  const user = await getCurrentUser();
  return (
    <NavbarClient
      role={user?.role ?? "USER"}
      email={user?.email ?? null}
      name={user?.name ?? null}
    />
  );
}
