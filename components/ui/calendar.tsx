"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export type DateRange = {
  from: Date | undefined;
  to?: Date | undefined;
};

interface CalendarBaseProps {
  locale?: { code?: string };
  numberOfMonths?: number;
  defaultMonth?: Date;
  disabled?: (date: Date) => boolean;
  showOutsideDays?: boolean;
  className?: string;
  classNames?: Record<string, string>;
  initialFocus?: boolean;
}

interface CalendarSingleProps extends CalendarBaseProps {
  mode?: "single";
  selected?: Date;
  onSelect?: (date: Date | undefined) => void;
}

interface CalendarRangeProps extends CalendarBaseProps {
  mode: "range";
  selected?: DateRange;
  onSelect?: (range: DateRange | undefined) => void;
}

type CalendarProps = CalendarSingleProps | CalendarRangeProps;

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function midnight(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function addMonths(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + n, 1);
}

function getMonthGrid(year: number, month: number): Date[] {
  const firstDay = new Date(year, month, 1);
  const offset = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days: Date[] = [];
  for (let i = offset; i > 0; i--) days.push(new Date(year, month, 1 - i));
  for (let i = 1; i <= daysInMonth; i++) days.push(new Date(year, month, i));
  let next = 1;
  while (days.length < 42) days.push(new Date(year, month + 1, next++));
  return days;
}

function formatMonthYear(date: Date, localeCode?: string): string {
  const s = date.toLocaleDateString(localeCode ?? "pt-BR", {
    month: "long",
    year: "numeric",
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function MonthGrid({
  year,
  month,
  mode,
  selected,
  hoverDate,
  onDayClick,
  onDayHover,
  disabled,
  showOutsideDays,
}: {
  year: number;
  month: number;
  mode: "single" | "range";
  selected?: Date | DateRange;
  hoverDate?: Date;
  onDayClick: (date: Date) => void;
  onDayHover: (date: Date | undefined) => void;
  disabled?: (date: Date) => boolean;
  showOutsideDays?: boolean;
}) {
  const grid = getMonthGrid(year, month);

  function dayStatus(date: Date) {
    const isDisabled = disabled?.(date) ?? false;
    const outside = date.getMonth() !== month;
    const isToday = sameDay(date, new Date());
    let isSel = false;
    let rangeStart = false;
    let rangeEnd = false;
    let inRange = false;

    if (mode === "single" && selected instanceof Date) {
      isSel = sameDay(date, selected);
    } else if (mode === "range") {
      const range = selected as DateRange | undefined;
      const from = range?.from;
      const to = range?.to ?? (from ? hoverDate : undefined);

      if (from && sameDay(date, from)) {
        isSel = true;
        rangeStart = true;
      }
      if (range?.to && sameDay(date, range.to)) {
        isSel = true;
        rangeEnd = true;
      }
      if (from && to && !sameDay(from, to)) {
        const start = from <= to ? from : to;
        const end = from <= to ? to : from;
        const ts = midnight(date);
        if (ts > midnight(start) && ts < midnight(end)) inRange = true;
      }
    }

    return { isSel, rangeStart, rangeEnd, inRange, isDisabled, outside, isToday };
  }

  const weeks = Array.from({ length: 6 }, (_, i) => grid.slice(i * 7, i * 7 + 7));

  return (
    <div>
      <div className="flex">
        {WEEKDAYS.map((wd) => (
          <div
            key={wd}
            className="text-muted-foreground rounded-md w-9 font-normal text-[0.8rem] text-center"
          >
            {wd}
          </div>
        ))}
      </div>
      {weeks.map((week, wi) => (
        <div key={wi} className="flex w-full mt-2">
          {week.map((date, di) => {
            const { isSel, rangeStart, rangeEnd, inRange, isDisabled, outside, isToday } =
              dayStatus(date);

            if (outside && !showOutsideDays) {
              return <div key={di} className="h-9 w-9" />;
            }

            return (
              <div
                key={di}
                className={cn(
                  "relative flex h-9 w-9 items-center justify-center",
                  inRange && "bg-accent",
                  rangeStart && !rangeEnd && "rounded-l-md",
                  rangeEnd && !rangeStart && "rounded-r-md",
                )}
                onMouseEnter={() => !isDisabled && onDayHover(date)}
                onMouseLeave={() => onDayHover(undefined)}
              >
                <button
                  type="button"
                  className={cn(
                    buttonVariants({ variant: "ghost" }),
                    "h-9 w-9 p-0 font-normal",
                    isSel &&
                      "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground rounded-md",
                    isToday && !isSel && "bg-accent text-accent-foreground rounded-md",
                    outside && "text-muted-foreground opacity-50",
                    inRange && !isSel && "bg-transparent hover:bg-accent/80 rounded-none",
                    isDisabled && "pointer-events-none opacity-50",
                  )}
                  disabled={isDisabled}
                  tabIndex={outside ? -1 : 0}
                  onClick={() => onDayClick(date)}
                >
                  {date.getDate()}
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Calendar(props: CalendarProps) {
  const { className, showOutsideDays = true, numberOfMonths = 1, locale, disabled } = props;
  const localeCode = locale?.code;

  const getInitialMonth = (): Date => {
    if (props.defaultMonth) {
      return new Date(props.defaultMonth.getFullYear(), props.defaultMonth.getMonth(), 1);
    }
    if (props.mode !== "range" && props.selected instanceof Date) {
      return new Date(props.selected.getFullYear(), props.selected.getMonth(), 1);
    }
    if (props.mode === "range" && props.selected?.from) {
      return new Date(props.selected.from.getFullYear(), props.selected.from.getMonth(), 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  };

  const [currentMonth, setCurrentMonth] = React.useState<Date>(getInitialMonth);
  const [hoverDate, setHoverDate] = React.useState<Date | undefined>();

  function handleDayClick(date: Date) {
    if (props.mode === "range") {
      const range = props.selected as DateRange | undefined;
      if (!range?.from || (range.from && range.to)) {
        props.onSelect?.({ from: date, to: undefined });
      } else if (sameDay(date, range.from)) {
        props.onSelect?.({ from: date, to: undefined });
      } else if (date < range.from) {
        props.onSelect?.({ from: date, to: range.from });
        setHoverDate(undefined);
      } else {
        props.onSelect?.({ from: range.from, to: date });
        setHoverDate(undefined);
      }
    } else {
      (props.onSelect as ((d: Date | undefined) => void) | undefined)?.(date);
    }
  }

  const months = Array.from({ length: numberOfMonths }, (_, i) => addMonths(currentMonth, i));

  return (
    <div className={cn("p-3", className)}>
      <div className="flex flex-col sm:flex-row gap-4">
        {months.map((month, idx) => (
          <div key={idx} className="flex flex-col gap-4">
            <div className="flex justify-center pt-1 relative items-center w-full">
              {idx === 0 && (
                <button
                  type="button"
                  onClick={() => setCurrentMonth((m) => addMonths(m, -1))}
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "absolute left-1 top-0 h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100",
                  )}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="sr-only">Mês anterior</span>
                </button>
              )}
              <span className="text-sm font-medium">
                {formatMonthYear(month, localeCode)}
              </span>
              {idx === months.length - 1 && (
                <button
                  type="button"
                  onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "absolute right-1 top-0 h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100",
                  )}
                >
                  <ChevronRight className="h-4 w-4" />
                  <span className="sr-only">Próximo mês</span>
                </button>
              )}
            </div>
            <MonthGrid
              year={month.getFullYear()}
              month={month.getMonth()}
              mode={props.mode ?? "single"}
              selected={props.selected}
              hoverDate={hoverDate}
              onDayClick={handleDayClick}
              onDayHover={setHoverDate}
              disabled={disabled}
              showOutsideDays={showOutsideDays}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

Calendar.displayName = "Calendar";

export { Calendar };
