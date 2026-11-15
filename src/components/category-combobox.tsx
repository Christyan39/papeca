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

export function CategoryCombobox({
  categories,
  value,
  onValueChange,
  invalid = false,
  name = "category",
  placeholder = "Pilih kategori",
  searchPlaceholder = "Cari kategori...",
  createLabel = "Create",
  emptyMessage = "Belum ada kategori.",
}: {
  categories: string[];
  value: string;
  onValueChange: (value: string) => void;
  invalid?: boolean;
  name?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  createLabel?: string;
  emptyMessage?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase("id-ID");
  const filteredCategories = categories.filter((category) =>
    category.toLocaleLowerCase("id-ID").includes(normalizedQuery),
  );
  const categoryExists = categories.some(
    (category) => category.toLocaleLowerCase("id-ID") === normalizedQuery,
  );

  function chooseCategory(category: string) {
    onValueChange(category);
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
            aria-required="true"
            aria-invalid={invalid}
            className="category-trigger"
          >
            <span className={cn("category-trigger-value", !value && "muted")}>
              {value || placeholder}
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
              placeholder={searchPlaceholder}
              value={query}
              onValueChange={setQuery}
              className="category-search"
            />
            <CommandList>
              {filteredCategories.map((category) => (
                <CommandItem
                  key={category}
                  value={category}
                  onSelect={() => chooseCategory(category)}
                  className={cn("category-option", value === category && "category-option-checked")}
                >
                  {category}
                  <Check
                    aria-hidden="true"
                    className={cn(
                      "category-check",
                      value === category ? "category-check-selected" : "category-check-hidden",
                    )}
                  />
                </CommandItem>
              ))}
              {query.trim() && !categoryExists && (
                <CommandItem
                  value={`create ${query.trim()}`}
                  onSelect={() => chooseCategory(query.trim())}
                  className="category-option category-create-option"
                >
                  {createLabel} &quot;{query.trim()}&quot;
                </CommandItem>
              )}
              {filteredCategories.length === 0 && !query.trim() && (
                <CommandEmpty>{emptyMessage}</CommandEmpty>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
