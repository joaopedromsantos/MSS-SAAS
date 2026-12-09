"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  Settings,
  LogOut,
  Package,
  ClipboardList,
  DollarSign,
  ImageIcon,
  Truck,
  ShieldCheck,
  Building2,
  Weight,
  ShoppingBag,
  UserCog,
  Trash2,
  CircleUser,
  House,
} from "lucide-react";
import { cn } from "@/lib/utils";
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
    icon: <Building2 size={16} />,
    capability: "settings.manage",
  },
  {
    href: "/dashboard/settings/weights",
    label: "Pesos",
    icon: <Weight size={16} />,
    capability: "settings.manage",
  },
  {
    href: "/dashboard/settings/bag-types",
    label: "Tipos de Sacas",
    icon: <ShoppingBag size={16} />,
    capability: "settings.manage",
  },
  {
    href: "/dashboard/settings/users",
    label: "Usuários",
    icon: <UserCog size={16} />,
    capability: "users.manage",
  },
  {
    href: "/dashboard/settings/lixeira",
    label: "Lixeira",
    icon: <Trash2 size={16} />,
    capability: "settings.manage",
  },
];

// Gatilho do menu com a mesma tipografia e tamanho de ícone dos links.
const TRIGGER_CLASS =
  "flex items-center gap-2 h-auto px-2 py-1 text-base font-normal text-foreground hover:text-primary hover:bg-transparent [&_svg]:size-[18px]";
// Ícone sempre na mesma cor do texto do item.
const ITEM_CLASS = "cursor-pointer [&_svg]:!text-current";

export function NavbarClient({ role, email, name }: NavbarClientProps) {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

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
            <Link href="/dashboard" aria-label="Início">
              <Image
                src="/images/logo.png"
                alt="Marcelo Silk Screen Logo"
                width={128}
                height={40}
                className="h-10 w-auto object-contain"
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
                className={cn(
                  "flex items-center gap-2 text-foreground hover:text-primary transition",
                  isActive(link.href) && "text-primary font-medium",
                )}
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
                    className={cn(
                      TRIGGER_CLASS,
                      isActive("/dashboard/settings") && "text-primary font-medium",
                    )}
                  >
                    <Settings size={18} />
                    Configurações
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  {visibleSettings.map((link) => (
                    <DropdownMenuItem
                      key={link.href}
                      asChild
                      className={ITEM_CLASS}
                    >
                      <Link href={link.href} prefetch={false}>
                        {link.icon}
                        {link.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <UserBadge role={role} email={email} name={name} />
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={handleLogout}
                    className="cursor-pointer"
                  >
                    <LogOut size={16} />
                    Sair
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className={TRIGGER_CLASS}>
                    <CircleUser size={18} />
                    Conta
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <UserBadge role={role} email={email} name={name} />
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={handleLogout}
                    className="cursor-pointer"
                  >
                    <LogOut size={16} />
                    Sair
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
              aria-label="Abrir menu"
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
              className="flex items-center gap-2 px-3 py-2 rounded-md text-foreground hover:bg-accent transition"
              onClick={() => setIsOpen(false)}
            >
              <House size={18} />
              Início
            </Link>

            {visiblePrimary.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex items-center gap-2 px-3 py-2 rounded-md text-foreground hover:bg-accent transition",
                  isActive(link.href) && "text-primary font-medium",
                )}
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
                      prefetch={false}
                      className={cn(
                        "flex items-center gap-2 px-3 py-2 text-sm rounded-md text-foreground hover:bg-accent transition",
                        isActive(link.href) && "text-primary font-medium",
                      )}
                      onClick={() => setIsOpen(false)}
                    >
                      {link.icon}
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
              className="flex w-full items-center gap-2 text-left px-3 py-2 rounded-md text-destructive hover:bg-destructive/10 transition"
            >
              <LogOut size={18} />
              Sair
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
