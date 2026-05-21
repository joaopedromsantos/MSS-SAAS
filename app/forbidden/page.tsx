import Link from "next/link";
import { ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ForbiddenPage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/40">
          <ShieldX className="h-8 w-8 text-rose-600 dark:text-rose-400" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">Acesso negado</h1>
          <p className="text-sm text-muted-foreground">
            Você não tem permissão para acessar essa área. Se você acredita que
            isso é um erro, fale com um administrador.
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard">Voltar ao painel</Link>
        </Button>
      </div>
    </main>
  );
}
