import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col">
      {/* Navigation */}
      <nav className="w-full flex justify-center border-b border-b-foreground/10 h-16">
        <div className="w-full max-w-7xl flex justify-between items-center p-3 px-5 text-sm">
          <div className="flex gap-2 items-center font-semibold">
            <Link href="/" className="text-lg font-bold">
              Marcelo Silk Screen
            </Link>
          </div>
          <div className="flex items-center gap-4">
            <ThemeSwitcher />
            <Suspense>
              <AuthButton />
            </Suspense>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="flex-1 flex flex-col items-center justify-center px-4">
        <div className="flex flex-col items-center max-w-2xl text-center">
          {/* Logo */}
          <div className="relative w-64 h-24 mb-8">
            <Image
              src="/images/logo-hero.png"
              alt="Marcelo Silk Screen Logo"
              fill
              className="object-contain"
              priority
            />
          </div>

          {/* Title and Description */}
          <div className="flex flex-col gap-4">
            <h1 className="text-4xl md:text-5xl font-bold">
              Marcelo Silk Screen
            </h1>
            <p className="text-lg text-foreground/60 md:text-xl">
              Gestão completa para impressão em silk screen. Controle de
              pedidos, estoque e clientes em um único lugar.
            </p>
          </div>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 mt-8">
            <Link
              href="/dashboard"
              className="px-8 py-3 rounded-lg bg-foreground text-background font-semibold hover:bg-foreground/90 transition-colors"
            >
              Ir para o Dashboard
            </Link>
            <Link
              href="/auth/login"
              className="px-8 py-3 rounded-lg border border-foreground/20 font-semibold hover:bg-foreground/5 transition-colors"
            >
              Fazer Login
            </Link>
          </div>

          {/* Features */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16 w-full">
            <div className="p-6 rounded-lg border border-foreground/10 hover:border-foreground/20 transition-colors">
              <div className="text-2xl mb-2">📦</div>
              <h3 className="font-semibold mb-2">Gestão de Pedidos</h3>
              <p className="text-sm text-foreground/60">
                Controle todos os seus pedidos em tempo real
              </p>
            </div>
            <div className="p-6 rounded-lg border border-foreground/10 hover:border-foreground/20 transition-colors">
              <div className="text-2xl mb-2">📊</div>
              <h3 className="font-semibold mb-2">Controle de Estoque</h3>
              <p className="text-sm text-foreground/60">
                Monitore seu inventário com precisão
              </p>
            </div>
            <div className="p-6 rounded-lg border border-foreground/10 hover:border-foreground/20 transition-colors">
              <div className="text-2xl mb-2">👥</div>
              <h3 className="font-semibold mb-2">Gestão de Clientes</h3>
              <p className="text-sm text-foreground/60">
                Principais dados dos seus clientes organizados
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full flex items-center justify-center border-t border-foreground/10 mx-auto text-center text-xs py-8 text-foreground/60">
        <p>&copy; 2026 Marcelo Silk Screen. Todos os direitos reservados.</p>
      </footer>
    </main>
  );
}
