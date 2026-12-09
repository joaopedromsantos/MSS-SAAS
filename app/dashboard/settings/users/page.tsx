import { Suspense } from "react";
import { redirect } from "next/navigation";
import { listUsers } from "@/actions/users";
import { requireCapability, isAuthError } from "@/lib/auth/require-role";
import { DataTable } from "./data-table";
import { columns } from "./columns";
import { ViewerRoleProvider } from "./update-role-dialog";
import { getCurrentUser } from "@/lib/auth/get-current-user";

export default async function UsersPage() {
  try {
    await requireCapability("users.manage");
  } catch (err) {
    if (isAuthError(err)) redirect("/forbidden");
    throw err;
  }

  return (
    <div className="w-full px-4 py-10 md:container md:mx-auto">
      <div className="flex flex-col gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Usuários
          </h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Gerencie os papéis dos usuários do sistema.
          </p>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="rounded-md border bg-card h-32 flex items-center justify-center text-sm text-muted-foreground">
            Carregando usuários...
          </div>
        }
      >
        <UsersTable />
      </Suspense>
    </div>
  );
}

async function UsersTable() {
  const [result, me] = await Promise.all([listUsers(), getCurrentUser()]);

  if (!result.success) {
    return (
      <div className="rounded-md border border-rose-400/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">
        {result.error}
      </div>
    );
  }

  return (
    <ViewerRoleProvider role={me?.role ?? "USER"}>
      <DataTable columns={columns} data={result.data ?? []} />
    </ViewerRoleProvider>
  );
}
