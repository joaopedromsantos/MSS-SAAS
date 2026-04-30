"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
}

export function LogsPagination({ page, totalPages, total, pageSize }: Props) {
  const searchParams = useSearchParams();

  function buildHref(p: number): string {
    const params = new URLSearchParams(searchParams.toString());
    if (p <= 1) params.delete("page");
    else params.set("page", String(p));
    const qs = params.toString();
    return qs ? `?${qs}` : "?";
  }

  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  const prev = Math.max(1, page - 1);
  const next = Math.min(totalPages, page + 1);

  return (
    <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs text-muted-foreground">
      <div className="font-mono">
        {start}–{end} de {total.toLocaleString("pt-BR")}
      </div>
      <div className="flex items-center gap-1">
        <PageLink
          href={buildHref(prev)}
          disabled={page <= 1}
          aria-label="Página anterior"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </PageLink>
        <span className="px-2 font-mono">
          {page} / {totalPages}
        </span>
        <PageLink
          href={buildHref(next)}
          disabled={page >= totalPages}
          aria-label="Próxima página"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </PageLink>
      </div>
    </div>
  );
}

function PageLink({
  href,
  disabled,
  children,
  ...rest
}: {
  href: string;
  disabled?: boolean;
  children: React.ReactNode;
  "aria-label"?: string;
}) {
  const className = cn(
    "inline-flex h-7 w-7 items-center justify-center rounded border border-border bg-muted",
    disabled
      ? "opacity-40 pointer-events-none"
      : "hover:bg-muted/80 hover:text-foreground",
  );
  if (disabled) {
    return (
      <span className={className} {...rest}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={className} {...rest}>
      {children}
    </Link>
  );
}
