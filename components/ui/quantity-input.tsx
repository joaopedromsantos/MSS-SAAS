"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface QuantityInputProps {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  onBlur?: () => void;
  name?: string;
  disabled?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
  /** Texto exibido à direita do número, ex.: "un." */
  suffix?: string;
  className?: string;
  id?: string;
}

const formatter = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

function format(value: number | undefined): string {
  return value === undefined || Number.isNaN(value) ? "" : formatter.format(value);
}

/**
 * Campo de quantidade inteira.
 * - Aceita só dígitos (qualquer outra tecla/colagem é ignorada).
 * - Mostra separador de milhar pt-BR (12.000) e entrega número ao formulário.
 * - Apagar tudo deixa o campo vazio (undefined), sem "0" sobrando.
 * - Seleciona tudo ao focar, para digitar por cima.
 * - Sem setinhas (type="text"), então a roda do mouse não altera o valor.
 */
const QuantityInput = React.forwardRef<HTMLInputElement, QuantityInputProps>(
  (
    {
      value,
      onChange,
      onBlur,
      name,
      disabled,
      placeholder,
      min = 1,
      max = 1_000_000,
      suffix = "un.",
      className,
      id,
    },
    ref,
  ) => {
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const digits = e.target.value.replace(/\D/g, "").replace(/^0+/, "");
      if (digits === "") {
        onChange(undefined);
        return;
      }
      const parsed = Math.min(Number.parseInt(digits, 10), max);
      onChange(parsed);
    };

    return (
      <div className="relative">
        <Input
          ref={ref}
          id={id}
          type="text"
          inputMode="numeric"
          pattern="[0-9.]*"
          autoComplete="off"
          aria-valuemin={min}
          aria-valuemax={max}
          placeholder={placeholder ?? "Ex.: 500"}
          disabled={disabled}
          name={name}
          className={cn("tabular-nums", suffix && "pr-10", className)}
          value={format(value)}
          onChange={handleChange}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={onBlur}
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
            {suffix}
          </span>
        )}
      </div>
    );
  },
);
QuantityInput.displayName = "QuantityInput";

export { QuantityInput };
