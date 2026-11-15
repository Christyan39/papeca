"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { IngredientCombobox } from "@/components/ingredient-combobox";
import { UnitSelect } from "@/components/unit-select";
import { Input } from "@/components/ui/input";

type IngredientOption = { id: string; name: string; unit: string };
type RecipePart = { ingredientId: string; quantity: number; ingredient: { unit: string } };

export function RecipeLineFields({
  index,
  ingredients,
  recipe,
  onRemove,
}: {
  index: number;
  ingredients: IngredientOption[];
  recipe?: RecipePart;
  onRemove?: () => void;
}) {
  const [ingredientId, setIngredientId] = useState(recipe?.ingredientId ?? "");
  const initialIngredient = ingredients.find((item) => item.id === ingredientId);
  const [unit, setUnit] = useState(recipe?.ingredient.unit ?? initialIngredient?.unit ?? ingredients[0]?.unit ?? "g");
  const selectedIngredient = ingredients.find((item) => item.id === ingredientId);

  function changeIngredient(nextId: string) {
    setIngredientId(nextId);
    const ingredient = ingredients.find((item) => item.id === nextId);
    if (ingredient) setUnit(ingredient.unit);
  }

  return (
    <fieldset className="recipe-line-fields" data-recipe-row>
      <div className="recipe-line-heading">
        <span>Bahan {index + 1}</span>
        {onRemove && (
          <button
            type="button"
            className="purchase-remove-button"
            aria-label={`Hapus bahan ${index + 1}`}
            onClick={onRemove}
          >
            <Trash2 size={15} /> Hapus
          </button>
        )}
      </div>
      <label className="field">
        Pilih bahan
        <IngredientCombobox
          name="ingredientId"
          ingredients={ingredients}
          defaultValue={ingredientId}
          onValueChange={changeIngredient}
        />
      </label>
      <label className="field">
        Jumlah per porsi
        <Input
          name="recipeQuantity"
          type="number"
          step="0.001"
          min="0.001"
          defaultValue={recipe?.quantity ?? ""}
          placeholder="0"
        />
      </label>
      <label className="field">
        Satuan resep
        <UnitSelect
          name="recipeUnit"
          value={unit}
          onValueChange={setUnit}
          compatibleWith={selectedIngredient?.unit ?? unit}
          includeLegacy={[selectedIngredient?.unit ?? unit]}
        />
      </label>
    </fieldset>
  );
}
