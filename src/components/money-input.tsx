"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";

const formatAmount = (amount: string) =>
  amount ? new Intl.NumberFormat("id-ID").format(Number(amount)) : "";

export function MoneyInput({
  name,
  defaultValue,
  value,
  onValueChange,
  ariaLabel = "Harga jual (Rp)",
}: {
  name: string;
  defaultValue?: number;
  value?: string;
  onValueChange?: (amount: string) => void;
  ariaLabel?: string;
}) {
  const [uncontrolledAmount, setUncontrolledAmount] = useState(
    defaultValue === undefined ? "" : String(defaultValue),
  );
  const amount = value ?? uncontrolledAmount;

  function updateAmount(nextValue: string) {
    const digits = nextValue.replace(/\D/g, "");
    if (value === undefined) setUncontrolledAmount(digits);
    onValueChange?.(digits);
  }

  return (
    <>
      <Input
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        value={formatAmount(amount)}
        onChange={(event) => updateAmount(event.target.value)}
        placeholder="Contoh: 25.000"
        required
      />
      <input type="hidden" name={name} value={amount} />
    </>
  );
}
