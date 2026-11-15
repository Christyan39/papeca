"use client";

import { useEffect, useState } from "react";
import { IngredientCombobox } from "@/components/ingredient-combobox";
import { MoneyInput } from "@/components/money-input";
import { UnitSelect } from "@/components/unit-select";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { normalizeUnit } from "@/lib/units";

type IngredientOption = { id: string; name: string; unit: string };
type PurchaseType = "STOCK" | "NON_STOCK";

export function PurchaseLineFields({
  index,
  ingredients,
  onTotalChange,
}: {
  index: number;
  ingredients: IngredientOption[];
  onTotalChange: (index: number, total: number) => void;
}) {
  const [purchaseType, setPurchaseType] = useState<PurchaseType>("STOCK");
  const [ingredientId, setIngredientId] = useState("");
  const [addingIngredient, setAddingIngredient] = useState(false);
  const [name, setName] = useState("");
  const [stockUnit, setStockUnit] = useState("g");
  const [purchaseUnit, setPurchaseUnit] = useState("g");
  const [minStock, setMinStock] = useState("0");
  const [quantity, setQuantity] = useState("1");
  const [lineTotal, setLineTotal] = useState("0");
  const selectedIngredient = ingredients.find((item) => item.id === ingredientId);
  const totalAmount = Number(lineTotal || 0);

  useEffect(() => {
    onTotalChange(index, Number.isFinite(totalAmount) ? totalAmount : 0);
  }, [index, onTotalChange, totalAmount]);

  function changePurchaseType(value: PurchaseType) {
    setPurchaseType(value);
    setIngredientId("");
    setAddingIngredient(false);
    setName("");
    setStockUnit(value === "STOCK" ? "g" : "pcs");
    setPurchaseUnit(value === "STOCK" ? "g" : "pcs");
  }

  function changeIngredient(nextId: string) {
    setIngredientId(nextId);
    const ingredient = ingredients.find((item) => item.id === nextId);
    if (ingredient) {
      setName(ingredient.name);
      setPurchaseUnit(normalizeUnit(ingredient.unit));
    } else {
      setName("");
    }
  }

  return (
    <>
      <label className="field">
        Tipe pembelian
        <Select
          value={purchaseType}
          onValueChange={(value) => changePurchaseType(value as PurchaseType)}
        >
          <SelectTrigger className="unit-select-trigger" aria-label="Tipe pembelian">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="STOCK">Bahan stok</SelectItem>
            <SelectItem value="NON_STOCK">Pembelian non-stok</SelectItem>
          </SelectContent>
        </Select>
        <input type="hidden" name="purchaseType" value={purchaseType} />
      </label>

      <label className="field">
        Nama Barang
        {purchaseType === "NON_STOCK" ? (
          <Input
            name="purchaseName"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Gas, listrik, perlengkapan"
            maxLength={120}
            required
          />
        ) : addingIngredient ? (
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nama bahan baru"
            maxLength={120}
            required
          />
        ) : (
          <IngredientCombobox
            name="ingredientId"
            ingredients={ingredients}
            allowEmpty
            emptyLabel="Pilih bahan stok"
            onValueChange={changeIngredient}
            onCreateNew={(newName) => {
              setIngredientId("");
              setName(newName);
              setAddingIngredient(true);
              setStockUnit("g");
              setPurchaseUnit("g");
            }}
          />
        )}
        {purchaseType === "STOCK" && (
          <>
            <input type="hidden" name="purchaseName" value={name} />
            <input type="hidden" name="newStockIngredient" value={String(addingIngredient)} />
            {addingIngredient ? (
              <>
                <input type="hidden" name="stockUnit" value={stockUnit} />
                <button
                  type="button"
                  className="link-button purchase-inline-link"
                  onClick={() => {
                    setAddingIngredient(false);
                    setIngredientId("");
                    setName("");
                  }}
                >
                  Pilih bahan yang sudah ada
                </button>
              </>
            ) : null}
          </>
        )}
      </label>

      {purchaseType === "STOCK" && addingIngredient && (
        <>
          <label className="field">
            Satuan stok
            <UnitSelect
              name="stockUnit"
              value={stockUnit}
              onValueChange={(value) => {
                setStockUnit(value);
                setPurchaseUnit(value);
              }}
            />
          </label>
          <label className="field">
            Notifikasi stok minimum
            <Input
              name="minStock"
              type="number"
              min="0"
              step="any"
              value={minStock}
              onChange={(event) => setMinStock(event.target.value)}
              required
            />
          </label>
        </>
      )}

      <label className="field">
        Jumlah
        <Input
          name="purchaseQuantity"
          type="number"
          min="0.001"
          step="0.001"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          required
        />
      </label>
      <label className="field">
        Satuan pembelian
        <UnitSelect
          name="purchaseUnit"
          value={purchaseUnit}
          onValueChange={setPurchaseUnit}
          compatibleWith={
            addingIngredient
              ? stockUnit
              : selectedIngredient?.unit
          }
        />
      </label>
      <label className="field">
        Harga total (Rp)
        <MoneyInput
          name="lineTotal"
          value={lineTotal}
          ariaLabel="Harga total (Rp)"
          onValueChange={setLineTotal}
        />
      </label>
    </>
  );
}
