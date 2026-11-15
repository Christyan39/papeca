"use client";

import { useEffect, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";

type MenuOption = { id: string; name: string; price: number };

const money = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

export function OrderLineFields({
  index,
  menus,
  onTotalChange,
}: {
  index: number;
  menus: MenuOption[];
  onTotalChange: (total: number) => void;
}) {
  const [menuId, setMenuId] = useState("");
  const [count, setCount] = useState("1");
  const menu = menus.find((item) => item.id === menuId);
  const total = (menu?.price ?? 0) * (Number(count) || 0);

  useEffect(() => {
    onTotalChange(total);
  }, [onTotalChange, total]);

  return (
    <>
      <label className="field">
        Menu {index + 1}
        <Select
          name="menuItemId"
          required
          value={menuId}
          onValueChange={setMenuId}
        >
          <SelectTrigger className="unit-select-trigger order-menu-select" aria-label={`Menu ${index + 1}`}>
            <SelectValue placeholder="Pilih menu" />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            {menus.map((menu) => (
              <SelectItem key={menu.id} value={menu.id}>
                {menu.name} · {money(menu.price)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
      <label className="field">
        Jumlah
        <Input
          name="orderQuantity"
          type="number"
          min="1"
          max="999"
          value={count}
          onChange={(event) => setCount(event.target.value)}
          required
        />
      </label>
      <div className="field order-item-total-field" aria-live="polite">
        <span>Total item</span>
        <div className="order-item-total">
          <strong>{money(total)}</strong>
        </div>
      </div>
    </>
  );
}
