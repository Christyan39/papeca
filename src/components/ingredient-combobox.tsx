"use client";

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type IngredientOption = { id: string; name: string; unit: string };

export function IngredientCombobox({
  ingredients,
  name,
  defaultValue = "",
  allowEmpty = false,
  emptyLabel = "Tanpa bahan stok",
  onValueChange,
  onCreateNew,
}: {
  ingredients: IngredientOption[];
  name: string;
  defaultValue?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
  onValueChange?: (ingredientId: string) => void;
  onCreateNew?: (name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(defaultValue);
  const [query, setQuery] = useState("");
  const selectedIngredient = ingredients.find((item) => item.id === value);
  const normalizedQuery = query.trim().toLocaleLowerCase("id-ID");
  const filteredIngredients = ingredients.filter((item) =>
    `${item.name} ${item.unit}`.toLocaleLowerCase("id-ID").includes(normalizedQuery),
  );
  const ingredientExists = ingredients.some(
    (item) => item.name.toLocaleLowerCase("id-ID") === normalizedQuery,
  );

  function chooseIngredient(ingredientId: string) {
    setValue(ingredientId);
    onValueChange?.(ingredientId);
    setQuery("");
    setOpen(false);
  }

  function createIngredient() {
    const name = query.trim();
    if (!name || ingredientExists) return;
    onCreateNew?.(name);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="category-combobox">
      <input type="hidden" name={name} value={value} />
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) setQuery("");
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="category-trigger"
          >
            <span className={cn("category-trigger-value", !selectedIngredient && "muted")}>
              {selectedIngredient
                ? `${selectedIngredient.name} (${selectedIngredient.unit})`
                : allowEmpty
                  ? emptyLabel
                  : "Pilih bahan"}
            </span>
            <ChevronsUpDown aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="category-popover"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <Command shouldFilter={false}>
            <CommandInput
              autoFocus
              placeholder="Cari bahan..."
              value={query}
              onValueChange={setQuery}
              className="category-search"
            />
            <CommandList>
              {allowEmpty && (
                <CommandItem
                  value={`empty ${emptyLabel}`}
                  onSelect={() => chooseIngredient("")}
                  className={cn("category-option", !value && "category-option-checked")}
                >
                  {emptyLabel}
                  <Check
                    aria-hidden="true"
                    className={cn(
                      "category-check",
                      !value ? "category-check-selected" : "category-check-hidden",
                    )}
                  />
                </CommandItem>
              )}
              {filteredIngredients.map((ingredient) => (
                <CommandItem
                  key={ingredient.id}
                  value={`${ingredient.name} ${ingredient.unit}`}
                  onSelect={() => chooseIngredient(ingredient.id)}
                  className={cn("category-option", value === ingredient.id && "category-option-checked")}
                >
                  {ingredient.name} ({ingredient.unit})
                  <Check
                    aria-hidden="true"
                    className={cn(
                      "category-check",
                      value === ingredient.id ? "category-check-selected" : "category-check-hidden",
                    )}
                  />
                </CommandItem>
              ))}
              {query.trim() && !ingredientExists && onCreateNew && (
                <CommandItem
                  value={`create ${query.trim()}`}
                  onSelect={createIngredient}
                  className="category-option category-create-option"
                >
                  Create &quot;{query.trim()}&quot;
                </CommandItem>
              )}
              {filteredIngredients.length === 0 && !query.trim() && (
                <CommandEmpty>Bahan tidak ditemukan.</CommandEmpty>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
