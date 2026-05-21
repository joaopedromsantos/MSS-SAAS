"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";

interface QuantityInputProps {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  onBlur?: () => void;
  name?: string;
  disabled?: boolean;
  placeholder?: string;
  min?: number;
  className?: string;
}

const QuantityInput = React.forwardRef<HTMLInputElement, QuantityInputProps>(
  (
    { value, onChange, onBlur, name, disabled, placeholder, min = 1, className },
    ref,
  ) => {
    return (
      <Input
        ref={ref}
        type="number"
        inputMode="numeric"
        min={min}
        step={1}
        placeholder={placeholder ?? "Quantidade"}
        disabled={disabled}
        name={name}
        className={className}
        onBlur={onBlur}
        value={value ?? ""}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") {
            onChange(undefined);
          } else {
            const parsed = parseInt(raw, 10);
            onChange(Number.isNaN(parsed) ? undefined : parsed);
          }
        }}
      />
    );
  },
);
QuantityInput.displayName = "QuantityInput";

export { QuantityInput };
