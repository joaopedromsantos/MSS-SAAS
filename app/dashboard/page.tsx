import Image from "next/image";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/get-current-user";
import { getDashboardMetrics } from "@/actions/metrics";
import { MetricsDashboard } from "./metrics-dashboard";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex flex-col items-center justify-center px-4">
          <div className="flex flex-col items-center max-w-2xl text-center">
            <div className="relative w-64 h-24 mb-8">
              <Image
                src="/images/logo-hero.png"
                alt="Marcelo Silk Screen Logo"
                fill
                className="object-contain"
                priority
              />
            </div>
            <h1 className="text-4xl md:text-5xl font-bold">
              Bem-vindo ao Dashboard
            </h1>
            <p className="text-lg text-foreground/60 md:text-xl mt-4">
              A carregar...
            </p>
          </div>
        </div>
      }
    >
      <AdminDashboardWrapper />
    </Suspense>
  );
}

async function AdminDashboardWrapper() {
  const me = await getCurrentUser();

  if (!me || me.role === "USER") {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-4">
        <div className="flex flex-col items-center max-w-2xl text-center">
          <div className="relative w-64 h-24 mb-8">
            <Image
              src="/images/logo-hero.png"
              alt="Marcelo Silk Screen Logo"
              fill
              className="object-contain"
              priority
            />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold">
            Bem-vindo ao Dashboard
          </h1>
          <p className="text-lg text-foreground/60 md:text-xl mt-4">
            Aqui você pode gerenciar seus pedidos, clientes e configurações.
          </p>
        </div>
      </div>
    );
  }

  const result = await getDashboardMetrics();
  if (result.success) {
    return <MetricsDashboard data={result.data} />;
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4">
      <div className="flex flex-col items-center max-w-2xl text-center">
        <div className="relative w-64 h-24 mb-8">
          <Image
            src="/images/logo-hero.png"
            alt="Marcelo Silk Screen Logo"
            fill
            className="object-contain"
            priority
          />
        </div>
        <h1 className="text-4xl md:text-5xl font-bold">
          Bem-vindo ao Dashboard
        </h1>
        <p className="text-lg text-foreground/60 md:text-xl mt-4">
          Aqui você pode gerenciar seus pedidos, clientes e configurações.
        </p>
      </div>
    </div>
  );
}
