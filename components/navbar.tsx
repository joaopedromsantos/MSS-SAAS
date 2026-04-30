"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Menu,
  X,
  Settings,
  LogOut,
  User,
  Package,
  ClipboardList,
  DollarSign,
  ImageIcon,
  Truck,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();

  const toggleMenu = () => {
    setIsOpen(!isOpen);
  };

  const handleLogout = async () => {
    const supabase = createSupabaseClient();
    await supabase.auth.signOut();
    router.push("/auth/login");
  };

  return (
    <nav className="bg-background border-b border-border sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo/Brand */}
          <div className="flex-shrink-0">
            <Link
              href="/dashboard"
              className="text-xl font-bold text-foreground"
            >
              Marcelo Silk Screen
            </Link>
          </div>

          {/* Desktop Menu */}
          <div className="hidden md:flex items-center gap-4">
            <Link
              href="/dashboard"
              className="text-foreground hover:text-primary transition"
            >
              Dashboard
            </Link>

            <Link
              href="/dashboard/estoque"
              className="flex items-center gap-2 text-foreground hover:text-primary transition"
            >
              <Package size={18} />
              Estoque
            </Link>

            <Link
              href="/dashboard/pedidos"
              className="flex items-center gap-2 text-foreground hover:text-primary transition"
            >
              <ClipboardList size={18} />
              Pedidos
            </Link>

            <Link
              href="/dashboard/financeiro"
              className="flex items-center gap-2 text-foreground hover:text-primary transition"
            >
              <DollarSign size={18} />
              Financeiro
            </Link>

            <Link
              href="/dashboard/entregas"
              className="flex items-center gap-2 text-foreground hover:text-primary transition"
            >
              <Truck size={18} />
              Entregas
            </Link>

            <Link
              href="/dashboard/fotos-artes"
              className="flex items-center gap-2 text-foreground hover:text-primary transition"
            >
              <ImageIcon size={18} />
              Fotos e Artes
            </Link>

            <Link
              href="/admin/logs"
              className="flex items-center gap-2 text-foreground hover:text-primary transition"
            >
              <ShieldCheck size={18} />
              Logs
            </Link>

            {/* Settings Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex items-center gap-2"
                >
                  <Settings size={18} />
                  Configurações
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem asChild>
                  <Link
                    href="/dashboard/settings/clients"
                    className="cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <User size={16} />
                      Clientes
                    </div>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    href="/dashboard/settings/weights"
                    className="cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Settings size={16} />
                      Pesos
                    </div>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link
                    href="/dashboard/settings/bag-types"
                    className="cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Settings size={16} />
                      Tipos de Sacas
                    </div>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-red-500">
                    <LogOut size={16} />
                    Sair
                  </div>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleMenu}
              aria-label="Toggle menu"
            >
              {isOpen ? <X size={24} /> : <Menu size={24} />}
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className="md:hidden bg-background border-t border-border">
          <div className="px-2 pt-2 pb-3 space-y-1">
            <Link
              href="/dashboard"
              className="block px-3 py-2 rounded-md text-foreground hover:bg-accent transition"
              onClick={() => setIsOpen(false)}
            >
              Home
            </Link>

            <Link
              href="/dashboard/estoque"
              className="flex items-center gap-2 px-3 py-2 rounded-md text-foreground hover:bg-accent transition"
              onClick={() => setIsOpen(false)}
            >
              <Package size={18} />
              Estoque
            </Link>

            <Link
              href="/dashboard/pedidos"
              className="flex items-center gap-2 px-3 py-2 rounded-md text-foreground hover:bg-accent transition"
              onClick={() => setIsOpen(false)}
            >
              <ClipboardList size={18} />
              Pedidos
            </Link>

            <Link
              href="/dashboard/financeiro"
              className="flex items-center gap-2 px-3 py-2 rounded-md text-foreground hover:bg-accent transition"
              onClick={() => setIsOpen(false)}
            >
              <DollarSign size={18} />
              Financeiro
            </Link>

            <Link
              href="/dashboard/entregas"
              className="flex items-center gap-2 px-3 py-2 rounded-md text-foreground hover:bg-accent transition"
              onClick={() => setIsOpen(false)}
            >
              <Truck size={18} />
              Entregas
            </Link>

            <Link
              href="/dashboard/fotos-artes"
              className="flex items-center gap-2 px-3 py-2 rounded-md text-foreground hover:bg-accent transition"
              onClick={() => setIsOpen(false)}
            >
              <ImageIcon size={18} />
              Fotos e Artes
            </Link>

            <Link
              href="/admin/logs"
              className="flex items-center gap-2 px-3 py-2 rounded-md text-foreground hover:bg-accent transition"
              onClick={() => setIsOpen(false)}
            >
              <ShieldCheck size={18} />
              Logs
            </Link>

            {/* Mobile Settings Menu */}
            <div className="px-3 py-2">
              <div className="flex items-center gap-2 mb-2 font-semibold text-foreground">
                <Settings size={18} />
                Configurações
              </div>
              <div className="pl-4 space-y-1">
                <Link
                  href="/dashboard/settings/clients"
                  className="block px-3 py-2 text-sm rounded-md text-foreground hover:bg-accent transition"
                  onClick={() => setIsOpen(false)}
                >
                  Clientes
                </Link>
                <Link
                  href="/dashboard/settings/weights"
                  className="block px-3 py-2 text-sm rounded-md text-foreground hover:bg-accent transition"
                  onClick={() => setIsOpen(false)}
                >
                  Pesos
                </Link>
                <Link
                  href="/dashboard/settings/bag-types"
                  className="block px-3 py-2 text-sm rounded-md text-foreground hover:bg-accent transition"
                  onClick={() => setIsOpen(false)}
                >
                  Tipos de Sacas
                </Link>
              </div>
            </div>

            <button
              onClick={() => {
                handleLogout();
                setIsOpen(false);
              }}
              className="block w-full text-left px-3 py-2 rounded-md text-red-500 hover:bg-accent transition"
            >
              <div className="flex items-center gap-2">
                <LogOut size={18} />
                Sair
              </div>
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
