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
  Users,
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
import { can, type Capability, ROLE_LABELS } from "@/lib/auth/can";
import type { RoleType } from "@/types/database";
import Image from "next/image";

interface NavbarClientProps {
  role: RoleType;
  email: string | null;
  name: string | null;
}

interface NavLink {
  href: string;
  label: string;
  icon: React.ReactNode;
  capability?: Capability;
}

const PRIMARY_LINKS: NavLink[] = [
  {
    href: "/dashboard/estoque",
    label: "Estoque",
    icon: <Package size={18} />,
    capability: "inventory.manage",
  },
  {
    href: "/dashboard/pedidos",
    label: "Pedidos",
    icon: <ClipboardList size={18} />,
  },
  {
    href: "/dashboard/financeiro",
    label: "Financeiro",
    icon: <DollarSign size={18} />,
    capability: "finance.manage",
  },
  { href: "/dashboard/entregas", label: "Entregas", icon: <Truck size={18} /> },
  {
    href: "/dashboard/fotos-artes",
    label: "Fotos e Artes",
    icon: <ImageIcon size={18} />,
  },
  {
    href: "/admin/logs",
    label: "Logs",
    icon: <ShieldCheck size={18} />,
    capability: "logs.read",
  },
];

const SETTINGS_LINKS: {
  href: string;
  label: string;
  icon: React.ReactNode;
  capability: Capability;
}[] = [
  {
    href: "/dashboard/settings/clients",
    label: "Clientes",
    icon: <User size={16} />,
    capability: "settings.manage",
  },
  {
    href: "/dashboard/settings/weights",
    label: "Pesos",
    icon: <Settings size={16} />,
    capability: "settings.manage",
  },
  {
    href: "/dashboard/settings/bag-types",
    label: "Tipos de Sacas",
    icon: <Settings size={16} />,
    capability: "settings.manage",
  },
  {
    href: "/dashboard/settings/users",
    label: "Usuários",
    icon: <Users size={16} />,
    capability: "users.manage",
  },
];

export function NavbarClient({ role, email, name }: NavbarClientProps) {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();

  const visiblePrimary = PRIMARY_LINKS.filter(
    (l) => !l.capability || can(role, l.capability),
  );
  const visibleSettings = SETTINGS_LINKS.filter((l) => can(role, l.capability));

  const handleLogout = async () => {
    const supabase = createSupabaseClient();
    await supabase.auth.signOut();
    router.push("/auth/login");
  };

  return (
    <nav className="bg-background border-b border-border sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex-shrink-0">
            <Link
              href="/dashboard"
              className="text-xl font-bold text-foreground"
            >
              <Image
                src="/images/logo-hero.png"
                alt="Marcelo Silk Screen Logo"
                width={120}
                height={50}
                className="object-contain"
                priority
              />
            </Link>
          </div>

          {/* Desktop Menu */}
          <div className="hidden lg:flex items-center gap-4">
            {visiblePrimary.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center gap-2 text-foreground hover:text-primary transition"
              >
                {link.icon}
                {link.label}
              </Link>
            ))}

            {visibleSettings.length > 0 ? (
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
                  {visibleSettings.map((link) => (
                    <DropdownMenuItem key={link.href} asChild>
                      <Link href={link.href} className="cursor-pointer">
                        <div className="flex items-center gap-2">
                          {link.icon}
                          {link.label}
                        </div>
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <UserBadge role={role} email={email} name={name} />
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
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex items-center gap-2"
                  >
                    <User size={18} />
                    Conta
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <UserBadge role={role} email={email} name={name} />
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
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="lg:hidden">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsOpen(!isOpen)}
              aria-label="Toggle menu"
            >
              {isOpen ? <X size={24} /> : <Menu size={24} />}
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className="lg:hidden bg-background border-t border-border">
          <div className="px-2 pt-2 pb-3 space-y-1">
            <Link
              href="/dashboard"
              className="block px-3 py-2 rounded-md text-foreground hover:bg-accent transition"
              onClick={() => setIsOpen(false)}
            >
              Home
            </Link>

            {visiblePrimary.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center gap-2 px-3 py-2 rounded-md text-foreground hover:bg-accent transition"
                onClick={() => setIsOpen(false)}
              >
                {link.icon}
                {link.label}
              </Link>
            ))}

            {visibleSettings.length > 0 && (
              <div className="px-3 py-2">
                <div className="flex items-center gap-2 mb-2 font-semibold text-foreground">
                  <Settings size={18} />
                  Configurações
                </div>
                <div className="pl-4 space-y-1">
                  {visibleSettings.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="block px-3 py-2 text-sm rounded-md text-foreground hover:bg-accent transition"
                      onClick={() => setIsOpen(false)}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div className="px-3 py-2 text-xs text-muted-foreground border-t border-border mt-2">
              {name ?? email ?? "Usuário"} · {ROLE_LABELS[role]}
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

function UserBadge({
  role,
  email,
  name,
}: {
  role: RoleType;
  email: string | null;
  name: string | null;
}) {
  return (
    <div className="px-2 py-1.5 text-xs">
      <div className="font-medium text-foreground truncate">
        {name ?? email ?? "Usuário"}
      </div>
      <div className="text-muted-foreground">{ROLE_LABELS[role]}</div>
    </div>
  );
}
