"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition, useRef } from "react";
import { Filter, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DateRangePicker,
  type DateRange,
} from "@/components/ui/date-range-picker";

const ANY = "__any__";

interface EntityOption {
  value: string;
  label: string;
}

interface Props {
  entities: EntityOption[];
}

export function LogsFilters({ entities }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);

  const action = searchParams.get("action") ?? ANY;
  const status = searchParams.get("status") ?? ANY;
  const entity = searchParams.get("entity") ?? ANY;
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const search = searchParams.get("search") ?? "";

  const dateRange: DateRange | undefined =
    startDate || endDate
      ? {
          from: startDate ? new Date(startDate) : undefined,
          to: endDate ? new Date(endDate) : undefined,
        }
      : undefined;

  function update(patch: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (!v || v === ANY) params.delete(k);
      else params.set(k, v);
    }
    // Sempre voltar para a primeira página ao mudar filtros.
    params.delete("page");
    startTransition(() => {
      router.replace(`?${params.toString()}`);
    });
  }

  function handleDateChange(range: DateRange | undefined) {
    if (!range?.from && !range?.to) {
      update({ startDate: undefined, endDate: undefined });
      return;
    }
    const from = range.from
      ? startOfDayISO(range.from)
      : undefined;
    const to = range.to
      ? endOfDayISO(range.to)
      : range.from
        ? endOfDayISO(range.from)
        : undefined;
    update({ startDate: from, endDate: to });
  }

  function reset() {
    startTransition(() => {
      router.replace("?");
    });
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      update({ search: e.currentTarget.value.trim() || undefined });
    }
  }

  function handleSearchBlur(e: React.FocusEvent<HTMLInputElement>) {
    const val = e.currentTarget.value.trim();
    if (val !== search) {
      update({ search: val || undefined });
    }
  }

  const hasFilter =
    action !== ANY ||
    status !== ANY ||
    entity !== ANY ||
    !!startDate ||
    !!endDate ||
    !!search;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/40 p-3">
      <Filter className="h-4 w-4 text-muted-foreground" />

      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <Input
          ref={searchRef}
          defaultValue={search}
          key={search}
          placeholder="Buscar OIC ou ID…"
          className="h-8 pl-7 w-[200px] bg-background border-border text-sm"
          onKeyDown={handleSearchKeyDown}
          onBlur={handleSearchBlur}
          disabled={isPending}
        />
      </div>

      <DateRangePicker value={dateRange} onChange={handleDateChange} />

      <Select
        value={action}
        onValueChange={(v) => update({ action: v })}
        disabled={isPending}
      >
        <SelectTrigger className="h-8 w-[140px] bg-background border-border">
          <SelectValue placeholder="Ação" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Todas as ações</SelectItem>
          <SelectItem value="CREATE">Criado</SelectItem>
          <SelectItem value="UPDATE">Editado</SelectItem>
          <SelectItem value="DELETE">Deletado</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={status}
        onValueChange={(v) => update({ status: v })}
        disabled={isPending}
      >
        <SelectTrigger className="h-8 w-[140px] bg-background border-border">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Todos os status</SelectItem>
          <SelectItem value="SUCCESS">Sucesso</SelectItem>
          <SelectItem value="FAILED">Falha</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={entity}
        onValueChange={(v) => update({ entity: v })}
        disabled={isPending}
      >
        <SelectTrigger className="h-8 w-[180px] bg-background border-border">
          <SelectValue placeholder="Entidade" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>Todas as entidades</SelectItem>
          {entities.map((e) => (
            <SelectItem key={e.value} value={e.value}>
              {e.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {hasFilter && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={reset}
          className="h-8 text-muted-foreground hover:text-foreground"
          disabled={isPending}
        >
          <RotateCcw className="h-3.5 w-3.5 mr-1" />
          Limpar
        </Button>
      )}
    </div>
  );
}

function startOfDayISO(d: Date): string {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.toISOString();
}

function endOfDayISO(d: Date): string {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x.toISOString();
}
