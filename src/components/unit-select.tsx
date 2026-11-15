"use client";

"use client";

import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getUnitGroup, getUnitLabel, normalizeUnit, unitGroups } from "@/lib/units";

export function UnitSelect({
  name,
  value,
  defaultValue,
  onValueChange,
  includeLegacy = [],
  compatibleWith,
  placeholder = "Pilih satuan",
}: {
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  includeLegacy?: string[];
  compatibleWith?: string;
  placeholder?: string;
}) {
  const [uncontrolledValue, setUncontrolledValue] = useState(normalizeUnit(defaultValue ?? ""));
  const selected = value !== undefined ? normalizeUnit(value) : uncontrolledValue;
  const compatibleGroup = compatibleWith ? getUnitGroup(compatibleWith) : undefined;
  const knownUnits = new Set(unitGroups.flatMap((group) => group.units.map((unit) => unit.value)));
  const legacyUnits = [...new Set(includeLegacy.map(normalizeUnit))]
    .filter((unit) => unit && !knownUnits.has(unit));

  return (
    <>
      {name && <input type="hidden" name={name} value={selected} />}
      <Select
        value={selected || undefined}
        onValueChange={(nextValue) => {
          if (value === undefined) setUncontrolledValue(nextValue);
          onValueChange?.(nextValue);
        }}
      >
        <SelectTrigger className="unit-select-trigger" aria-label="Satuan">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent position="popper" align="start">
          {unitGroups.filter((group) => !compatibleGroup || group.label === compatibleGroup).map((group) => (
            <SelectGroup key={group.label}>
              <SelectLabel>{group.label}</SelectLabel>
              {group.units.map((unit) => (
                <SelectItem key={unit.value} value={unit.value}>{unit.label}</SelectItem>
              ))}
            </SelectGroup>
          ))}
          {legacyUnits.length > 0 && (!compatibleGroup || !getUnitGroup(selected)) && (
            <SelectGroup>
              <SelectLabel>Satuan lama</SelectLabel>
              {legacyUnits.map((unit) => (
                <SelectItem key={unit} value={unit}>{getUnitLabel(unit)}</SelectItem>
              ))}
            </SelectGroup>
          )}
        </SelectContent>
      </Select>
    </>
  );
}
