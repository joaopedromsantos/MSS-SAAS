"use client";

import * as React from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarRange, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type DateRange = {
  from: Date | undefined;
  to?: Date | undefined;
};

interface DateRangePickerProps {
  value?: DateRange;
  onChange?: (range: DateRange | undefined) => void;
  placeholder?: string;
  className?: string;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatRange(range: DateRange | undefined): string {
  if (!range?.from && !range?.to) return "";
  // Quando apenas um dos extremos é informado (ou ambos no mesmo dia),
  // mostramos apenas a data do dia — não há "a partir de" nem "até".
  const single = range.from && (!range.to || isSameDay(range.from, range.to));
  const onlyTo = !range.from && range.to;
  if (single && range.from) {
    return format(range.from, "dd/MM/yyyy", { locale: ptBR });
  }
  if (onlyTo && range.to) {
    return format(range.to, "dd/MM/yyyy", { locale: ptBR });
  }
  if (range.from && range.to) {
    return `${format(range.from, "dd/MM/yyyy", { locale: ptBR })} – ${format(range.to, "dd/MM/yyyy", { locale: ptBR })}`;
  }
  return "";
}

export function DateRangePicker({
  value,
  onChange,
  placeholder = "Filtrar por data",
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false);
  const hasValue = !!value?.from || !!value?.to;
  const label = formatRange(value);

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    onChange?.(undefined);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "h-8 gap-1.5 font-normal text-sm min-w-[180px] justify-start",
            !hasValue && "text-muted-foreground",
            className,
          )}
        >
          <CalendarRange className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{hasValue ? label : placeholder}</span>
          {hasValue && (
            <X
              className="ml-auto h-3.5 w-3.5 shrink-0 opacity-60 hover:opacity-100"
              onClick={handleClear}
            />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          selected={value as { from: Date; to?: Date } | undefined}
          onSelect={(range) => onChange?.(range as DateRange | undefined)}
          locale={ptBR}
          numberOfMonths={2}
          defaultMonth={value?.from ?? new Date()}
        />
        {hasValue && (
          <div className="border-t px-3 py-2 flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground"
              onClick={() => {
                onChange?.(undefined);
                setOpen(false);
              }}
            >
              Limpar datas
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
