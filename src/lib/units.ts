export type UnitGroup = {
  label: string;
  units: { value: string; label: string; factor: number }[];
};

export const unitGroups: UnitGroup[] = [
  {
    label: "Berat",
    units: [
      { value: "mg", label: "Miligram (mg)", factor: 1 },
      { value: "g", label: "Gram (g)", factor: 1_000 },
      { value: "kg", label: "Kilogram (kg)", factor: 1_000_000 },
      { value: "ton", label: "Ton (ton)", factor: 1_000_000_000 },
    ],
  },
  {
    label: "Cairan",
    units: [
      { value: "cc", label: "Sentimeter kubik (cc)", factor: 1 },
      { value: "ml", label: "Mililiter (ml)", factor: 1 },
      { value: "l", label: "Liter (l)", factor: 1_000 },
    ],
  },
  {
    label: "Hitung / kemasan",
    units: [
      { value: "pcs", label: "Pcs (pcs)", factor: 1 },
      { value: "lusin", label: "Lusin (12 pcs)", factor: 12 },
      { value: "kodi", label: "Kodi (20 pcs)", factor: 20 },
      { value: "gross", label: "Gross (144 pcs)", factor: 144 },
      { value: "rim", label: "Rim (500 lembar)", factor: 500 },
    ],
  },
];

const aliases: Record<string, string> = {
  milligram: "mg",
  milligrams: "mg",
  gram: "g",
  grams: "g",
  gr: "g",
  kilogram: "kg",
  kilograms: "kg",
  t: "ton",
  tonne: "ton",
  ton: "ton",
  liter: "l",
  litre: "l",
  lt: "l",
  cc: "cc",
  milliliter: "ml",
  millilitre: "ml",
  pcs: "pcs",
  pc: "pcs",
  piece: "pcs",
  pieces: "pcs",
  buah: "pcs",
  lembar: "pcs",
  helai: "pcs",
};

const units = new Map(
  unitGroups.flatMap((group) =>
    group.units.map((unit) => [unit.value, { ...unit, group: group.label }] as const),
  ),
);

export function normalizeUnit(unit: string) {
  const normalized = unit.trim().toLocaleLowerCase("id-ID");
  return aliases[normalized] ?? normalized;
}

export function getUnitLabel(unit: string) {
  const normalized = normalizeUnit(unit);
  return units.get(normalized)?.label ?? unit;
}

export function getUnitGroup(unit: string) {
  return units.get(normalizeUnit(unit))?.group;
}

export function convertUnit(value: number, fromUnit: string, toUnit: string) {
  const from = normalizeUnit(fromUnit);
  const to = normalizeUnit(toUnit);
  if (from === to) return value;

  const fromDefinition = units.get(from);
  const toDefinition = units.get(to);
  if (!fromDefinition || !toDefinition || fromDefinition.group !== toDefinition.group) {
    throw new Error(`Satuan ${fromUnit} tidak dapat dikonversi ke ${toUnit}.`);
  }

  return (value * fromDefinition.factor) / toDefinition.factor;
}
