"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  ChartNoAxesCombined,
  ChefHat,
  ChevronsUpDown,
  CircleAlert,
  CircleHelp,
  ClipboardList,
  Coffee,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Filter,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  PackagePlus,
  Plus,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import Image from "next/image";
import { Tooltip as TooltipPrimitive, Dialog as DialogPrimitive } from "radix-ui";
import {
  createOrderAction,
  createUserAction,
  recordPurchaseAction,
  saveIngredientAction,
  saveMenuAction,
  setUserActiveAction,
  toggleMenuAction,
  updateOrderStatusAction,
} from "@/app/actions";
import { CategoryCombobox } from "@/components/category-combobox";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/money-input";
import { OrderLineFields } from "@/components/order-line-fields";
import { PurchaseLineFields } from "@/components/purchase-line-fields";
import { RecipeLineFields } from "@/components/recipe-line-fields";
import { ListPagination } from "@/components/list-pagination";
import { UnitSelect } from "@/components/unit-select";
import { convertUnit, normalizeUnit } from "@/lib/units";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Role = "OWNER" | "MANAGER" | "CASHIER";
type Creator = { id: string; name: string } | null;
type Ingredient = { id: string; name: string; unit: string; stock: number; minStock: number; createdBy?: Creator };
type RecipePart = { ingredientId: string; quantity: number; ingredient: { id: string; name: string; unit: string } };
type MenuItem = { id: string; name: string; category: string; price: number; imageUrl: string | null; active: boolean; recipe: RecipePart[]; createdBy?: Creator };
type OrderLine = { id: string; menuItemId: string | null; name: string; quantity: number; unitPrice: number };
type Order = {
  id: string;
  number: number;
  customer: string | null;
  customerAddress: string | null;
  customerPhone: string | null;
  description: string | null;
  hasTransferProof: boolean;
  status: string;
  paidAt: Date | null;
  pickedUp: boolean;
  total: number;
  createdAt: Date;
  lines: OrderLine[];
  createdBy?: Creator;
};
type Purchase = { id: string; supplier: string | null; note: string | null; total: number; createdAt: Date; lines: { name: string; quantity: number; unit: string; unitPrice: number; stockTracked: boolean }[]; createdBy?: Creator };
type LedgerEntry = { id: string; kind: string; description: string; amount: number; createdAt: Date; createdBy?: Creator };
type TeamUser = { id: string; name: string; email: string; role: Role; active: boolean; createdBy?: Creator };
type DashboardData = {
  ingredients: Ingredient[];
  menuItems: MenuItem[];
  orders: Order[];
  purchases: Purchase[];
  ledgerEntries: LedgerEntry[];
  users: TeamUser[];
  monthSales: number;
  monthExpenses: number;
  activeOrdersCount: number;
  listMeta: { total: number; page: number; pageSize: number; search: string; statuses: string[] };
};
export type DashboardTab = "dashboard" | "order-create" | "sale-create" | "order-list" | "menu-create" | "menu-list" | "stock-create" | "stock-list" | "purchase-create" | "purchase-list" | "books" | "users";
type Tab = DashboardTab;
type NavGroup = "orders" | "menu" | "stock" | "purchases";
type NavItem = { id: Tab | NavGroup; label: string; icon: typeof LayoutDashboard; manager?: boolean; owner?: boolean };
const tabPaths: Record<Tab, string> = {
  dashboard: "/dashboard",
  "order-create": "/dashboard/orders/create",
  "sale-create": "/dashboard/sales/create",
  "order-list": "/dashboard/orders/list",
  "menu-create": "/dashboard/menu/create",
  "menu-list": "/dashboard/menu/list",
  "stock-create": "/dashboard/stock/create",
  "stock-list": "/dashboard/stock/list",
  "purchase-create": "/dashboard/purchases/create",
  "purchase-list": "/dashboard/purchases/list",
  books: "/dashboard/books",
  users: "/dashboard/users",
};
const pathTabs = Object.fromEntries(
  Object.entries(tabPaths).map(([tab, path]) => [path, tab]),
) as Record<string, Tab>;

const money = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
const quantity = (amount: number) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 6 }).format(amount);

const nav: NavItem[] = [
  { id: "dashboard", label: "Ringkasan", icon: LayoutDashboard },
  { id: "orders", label: "Penjualan", icon: ClipboardList },
  { id: "menu", label: "Menu & resep", icon: ChefHat, manager: true },
  { id: "stock", label: "Stok bahan", icon: Boxes, manager: true },
  { id: "purchases", label: "Pembelian", icon: PackagePlus, manager: true },
  { id: "books", label: "Pembukuan", icon: ChartNoAxesCombined, manager: true },
  { id: "users", label: "Pengguna", icon: Users, manager: true },
];
const navSubmenus: Record<NavGroup, { create: Tab; sale?: Tab; list: Tab; createLabel: string; saleLabel?: string; listLabel: string }> = {
  orders: { create: "order-create", sale: "sale-create", list: "order-list", createLabel: "Tambah pesanan", saleLabel: "Tambah penjualan", listLabel: "Daftar" },
  menu: { create: "menu-create", list: "menu-list", createLabel: "Tambah", listLabel: "Daftar" },
  stock: { create: "stock-create", list: "stock-list", createLabel: "Tambah", listLabel: "Daftar" },
  purchases: { create: "purchase-create", list: "purchase-list", createLabel: "Tambah", listLabel: "Daftar" },
};
function isNavGroup(id: NavItem["id"]): id is NavGroup {
  return id in navSubmenus;
}

const statusNames: Record<string, string> = {
  RECEIVED: "Diterima",
  PAID: "Dibayar",
  PREPARING: "Disiapkan",
  SHIPPED: "Dikirim",
  COMPLETED: "Selesai",
  CANCELED: "Dibatalkan",
};
const orderSortOptions = [
  { value: "created-desc", label: "Pesanan terbaru" },
  { value: "created-asc", label: "Pesanan terlama" },
  { value: "paid-desc", label: "Pembayaran terbaru" },
  { value: "paid-asc", label: "Pembayaran terlama" },
];
const nextStatus: Record<string, string> = {
  RECEIVED: "PAID",
  PAID: "PREPARING",
  PREPARING: "SHIPPED",
  SHIPPED: "COMPLETED",
};
const orderStatuses = ["RECEIVED", "PAID", "PREPARING", "SHIPPED", "COMPLETED", "CANCELED"] as const;

function dateLabel(date: Date | string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}

function dateFilterValue(date: Date | string) {
  const value = new Date(date);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function dateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateFromValue(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function dateRangeLabel(start: string, end: string) {
  if (!start && !end) return "Pilih rentang tanggal";
  const format = (value: string) => new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dateFromValue(value));
  if (!end || start === end) return format(start || end);
  return `${format(start)}  →  ${format(end)}`;
}

function DateRangePicker({
  label,
  start,
  end,
  open,
  onOpenChange,
  onChange,
}: {
  label: string;
  start: string;
  end: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (range: { start: string; end: string }) => void;
}) {
  const [viewMonth, setViewMonth] = useState(() => {
    const initial = start ? dateFromValue(start) : new Date();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });
  const [pendingRange, setPendingRange] = useState<{
    start: string;
    end: string;
    baseStart: string;
    baseEnd: string;
  } | null>(null);
  const activeDraft = pendingRange && pendingRange.baseStart === start && pendingRange.baseEnd === end
    ? pendingRange
    : null;
  const displayStart = activeDraft?.start ?? start;
  const displayEnd = activeDraft?.end ?? end;

  function chooseDate(value: string) {
    const currentStart = displayStart;
    const currentEnd = displayEnd;
    const nextRange = !currentStart || currentEnd
      ? { start: value, end: "" }
      : value < currentStart
        ? { start: value, end: currentStart }
        : { start: currentStart, end: value };
    if (!nextRange.end) {
      setPendingRange({ ...nextRange, baseStart: start, baseEnd: end });
      return;
    }
    setPendingRange(null);
    onOpenChange(false);
    onChange(nextRange);
  }

  function renderMonth(month: Date) {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const gridStart = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
    const days = Array.from({ length: 42 }, (_, index) =>
      new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index),
    );
    const weekdays = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
    return (
      <div className="date-range-month" key={dateValue(month)}>
        <h4>
          <button type="button" aria-label="Bulan sebelumnya" onClick={() => setViewMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}><ChevronLeft size={20} /></button>
          <span>{new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(month)}</span>
          <button type="button" aria-label="Bulan berikutnya" onClick={() => setViewMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}><ChevronRight size={20} /></button>
        </h4>
        <div className="date-range-calendar-grid">
          {weekdays.map((day) => <span className="date-range-weekday" key={day}>{day}</span>)}
          {days.map((day) => {
            const value = dateValue(day);
            const selected = value === displayStart || value === displayEnd;
            const inRange = displayStart && displayEnd && value > displayStart && value < displayEnd;
            return (
              <button
                type="button"
                key={value}
                className="date-range-day"
                data-outside={day.getMonth() !== month.getMonth() || undefined}
                data-selected={selected || undefined}
                data-in-range={inRange || undefined}
                data-range-start={value === displayStart && !!displayEnd || undefined}
                data-range-end={value === displayEnd && !!displayStart || undefined}
                aria-label={new Intl.DateTimeFormat("id-ID", { dateStyle: "full" }).format(day)}
                aria-pressed={selected}
                onClick={() => chooseDate(value)}
              >
                {day.getDate()}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="date-range-picker" data-open={open || undefined}>
      <button type="button" className="date-range-trigger" aria-label={label} aria-expanded={open} onClick={() => onOpenChange(!open)}>
        <CalendarDays size={17} aria-hidden="true" />
        <span>{dateRangeLabel(displayStart, displayEnd)}</span>
        <ChevronDown size={16} />
      </button>
      {open && <div className="date-range-popover">
        <div className="date-range-selected">
          <CalendarDays size={19} aria-hidden="true" />
          <strong>{dateRangeLabel(displayStart, displayEnd)}</strong>
          <ChevronDown size={18} aria-hidden="true" />
        </div>
        <div className="date-range-calendars">
          <div className="date-range-months">{renderMonth(viewMonth)}</div>
        </div>
      </div>}
    </div>
  );
}

function FormField({ label, children }: { label: ReactNode; children: ReactNode }) {
  return <label className="field">{label}{children}</label>;
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="empty-state">{children}</div>;
}

function ledgerPeriodBounds(period: string) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  const today = new Date(Date.UTC(year, month - 1, day));
  if (period === "today") {
    const value = today.toISOString().slice(0, 10);
    return { from: value, to: value };
  }
  if (period === "week") {
    const monday = new Date(today);
    monday.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7));
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    return { from: monday.toISOString().slice(0, 10), to: sunday.toISOString().slice(0, 10) };
  }
  if (period === "month") {
    const first = new Date(Date.UTC(year, month - 1, 1));
    const last = new Date(Date.UTC(year, month, 0));
    return { from: first.toISOString().slice(0, 10), to: last.toISOString().slice(0, 10) };
  }
  return { from: "", to: "" };
}

function TransactionDateFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedPeriod = searchParams.get("period") ?? "all";
  const period = ["all", "today", "week", "month", "range"].includes(requestedPeriod)
    ? requestedPeriod
    : "all";
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";

  function update(nextPeriod: string, range: { from: string; to: string }) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPeriod === "all") params.delete("period");
    else params.set("period", nextPeriod);
    if (range.from) params.set("from", range.from);
    else params.delete("from");
    if (range.to) params.set("to", range.to);
    else params.delete("to");
    params.delete("page");
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <div className="transaction-date-filter">
      <label className="field">
        Periode transaksi
        <Select
          value={period}
          onValueChange={(nextPeriod) => {
            update(nextPeriod, nextPeriod === "range"
              ? { from: "", to: "" }
              : ledgerPeriodBounds(nextPeriod));
          }}
        >
          <SelectTrigger aria-label="Periode transaksi"><SelectValue /></SelectTrigger>
          <SelectContent position="popper" align="start">
            <SelectItem value="all">Semua waktu</SelectItem>
            <SelectItem value="today">Hari ini</SelectItem>
            <SelectItem value="week">Minggu ini</SelectItem>
            <SelectItem value="month">Bulan ini</SelectItem>
            <SelectItem value="range">Rentang tanggal</SelectItem>
          </SelectContent>
        </Select>
      </label>
      {period === "range" && <form className="transaction-range" onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        update("range", {
          from: String(values.get("from") ?? ""),
          to: String(values.get("to") ?? ""),
        });
      }}>
        <label className="field">Dari tanggal<Input name="from" type="date" defaultValue={from} /></label>
        <label className="field">Sampai tanggal<Input name="to" type="date" defaultValue={to} /></label>
        <button className="button button-outline-green">Terapkan</button>
      </form>}
    </div>
  );
}

export function Dashboard({
  tenantName,
  tenantCreatedAt,
  userName,
  role,
  initialData,
  initialTab,
  editId,
}: {
  tenantName: string;
  tenantCreatedAt?: Date;
  userName: string;
  role: Role;
  initialData: DashboardData;
  initialTab: Tab;
  editId?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const currentSearchParams = useSearchParams();
  const tab = pathTabs[pathname] ?? initialTab;
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  const [noticeError, setNoticeError] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [ingredientEditOverride, setIngredientEditOverride] = useState<Ingredient | null>(null);
  const ingredientEdit = (editId ? initialData.ingredients.find((ingredient) => ingredient.id === editId) : null) ?? ingredientEditOverride;
  const [ingredientName, setIngredientName] = useState(() => initialData.ingredients.find((ingredient) => ingredient.id === editId)?.name ?? "");
  const [ingredientUnit, setIngredientUnit] = useState(() => {
    const item = initialData.ingredients.find((ingredient) => ingredient.id === editId);
    return item ? normalizeUnit(item.unit) : "g";
  });
  const ingredientFormRef = useRef<HTMLFormElement>(null);
  const [menuEditOverride, setMenuEditOverride] = useState<MenuItem | null>(null);
  const menuEdit = (editId ? initialData.menuItems.find((item) => item.id === editId) : null) ?? menuEditOverride;
  const [menuCategory, setMenuCategory] = useState(() => initialData.menuItems.find((item) => item.id === editId)?.category ?? "");
  const [menuCategoryError, setMenuCategoryError] = useState(false);
  const [menuFormKey, setMenuFormKey] = useState(0);
  const [recipeLineIds, setRecipeLineIds] = useState(() => Array.from(
    { length: Math.max(1, initialData.menuItems.find((item) => item.id === editId)?.recipe.length ?? 0) },
    (_, index) => index,
  ));
  const [orderLineIds, setOrderLineIds] = useState([0]);
  const [orderLineTotals, setOrderLineTotals] = useState<Record<number, number>>({});
  const [orderFormKey, setOrderFormKey] = useState(0);
  const [orderPickedUp, setOrderPickedUp] = useState(false);
  const [saleCategory, setSaleCategory] = useState("__all");
  const [saleQuantities, setSaleQuantities] = useState<Record<string, number>>({});
  const [expandedNavGroups, setExpandedNavGroups] = useState<NavGroup[]>(() => {
    if (initialTab.startsWith("menu-")) return ["menu"];
    if (initialTab.startsWith("stock-")) return ["stock"];
    if (initialTab.startsWith("purchase-")) return ["purchases"];
    return ["orders"];
  });
  const [purchaseLineIds, setPurchaseLineIds] = useState([0]);
  const [purchaseFormKey, setPurchaseFormKey] = useState(0);
  const [purchaseTotals, setPurchaseTotals] = useState<Record<number, number>>({});
  const [ingredientLines, setIngredientLines] = useState<Array<{
    key: number;
    name: string;
    unit: string;
    stock: string;
    minStock: string;
    existingId?: string;
  }>>([{ key: 0, name: "", unit: "g", stock: "0", minStock: "0" }]);
  const userFormRef = useRef<HTMLFormElement>(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const canManage = role !== "CASHIER";
  const lowStock = initialData.ingredients.filter((item) => item.stock <= item.minStock);
  const booksPeriod = currentSearchParams.get("period") ?? "all";
  const booksPeriodLabel = ({
    all: "sepanjang waktu",
    today: "hari ini",
    week: "minggu ini",
    month: "bulan ini",
    range: "pada rentang tanggal",
  } as Record<string, string>)[booksPeriod] ?? "sepanjang waktu";
  const shownNav = nav.filter((item) => (!item.manager || canManage) && (!item.owner || role === "OWNER"));
  const updatePurchaseTotal = useCallback((index: number, total: number) => {
    setPurchaseTotals((current) =>
      current[index] === total ? current : { ...current, [index]: total },
    );
  }, []);
  const updateOrderLineTotal = useCallback((lineId: number, total: number) => {
    setOrderLineTotals((current) =>
      current[lineId] === total ? current : { ...current, [lineId]: total },
    );
  }, []);

  function navigateTab(nextTab: Tab, query?: Record<string, string>) {
    if (nextTab.startsWith("menu-")) setExpandedNavGroups((groups) => groups.includes("menu") ? groups : [...groups, "menu"]);
    if (nextTab.startsWith("stock-")) setExpandedNavGroups((groups) => groups.includes("stock") ? groups : [...groups, "stock"]);
    if (nextTab.startsWith("purchase-")) setExpandedNavGroups((groups) => groups.includes("purchases") ? groups : [...groups, "purchases"]);
    if (nextTab.startsWith("order-") || nextTab === "sale-create") setExpandedNavGroups((groups) => groups.includes("orders") ? groups : [...groups, "orders"]);
    const params = new URLSearchParams(query);
    const queryString = params.toString();
    const target = queryString ? `${tabPaths[nextTab]}?${queryString}` : tabPaths[nextTab];
    const currentQuery = currentSearchParams.toString();
    if (target !== (currentQuery ? `${pathname}?${currentQuery}` : pathname)) router.push(target);
  }

  function openCreatePage(group: NavGroup) {
    navigateTab(navSubmenus[group].create);
    setMobileNav(false);
    if (group === "menu") {
      setMenuEditOverride(null);
      setMenuCategory("");
      setMenuCategoryError(false);
      setRecipeLineIds([0]);
      setMenuFormKey((key) => key + 1);
    } else if (group === "stock") {
      setIngredientEditOverride(null);
      setIngredientName("");
      setIngredientUnit("g");
      setIngredientLines([{ key: 0, name: "", unit: "g", stock: "0", minStock: "0" }]);
    } else if (group === "purchases") {
      setPurchaseLineIds([0]);
      setPurchaseTotals({});
      setPurchaseFormKey((key) => key + 1);
    } else if (group === "orders") {
      setOrderLineIds([0]);
      setOrderLineTotals({});
      setOrderPickedUp(false);
      setOrderFormKey((key) => key + 1);
    }
  }

  function openSalePage() {
    navigateTab("sale-create");
    setMobileNav(false);
    setSaleCategory("__all");
    setSaleQuantities({});
  }

  function run(action: Promise<{ success: boolean; message?: string; error?: string }>, after?: () => void) {
    setNotice("");
    startTransition(async () => {
      const result = await action;
      if (!result.success) {
        setNotice(result.error ?? "Tindakan gagal.");
        setNoticeError(true);
        return;
      }
      setNotice(result.message ?? "Berhasil.");
      setNoticeError(false);
      after?.();
      router.refresh();
    });
  }

  function addIngredientLine() {
    setIngredientLines((lines) => {
      const maxKey = lines.reduce((max, line) => Math.max(max, line.key), -1);
      return [...lines, { key: maxKey + 1, name: "", unit: "g", stock: "0", minStock: "0" }];
    });
  }

  function removeIngredientLine(key: number) {
    setIngredientLines((lines) => lines.filter((line) => line.key !== key));
  }

  function updateIngredientLine(key: number, patch: Partial<{
    name: string;
    unit: string;
    stock: string;
    minStock: string;
    existingId?: string;
  }>) {
    setIngredientLines((lines) =>
      lines.map((line) => (line.key === key ? { ...line, ...patch } : line))
    );
  }

  function saveIngredient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (ingredientEdit) {
      const formElement = event.currentTarget;
      const form = new FormData(formElement);
      const name = String(form.get("name") ?? "").trim();
      if (!name) {
        setNotice("Pilih atau masukkan nama bahan.");
        setNoticeError(true);
        return;
      }
      run(saveIngredientAction({
        id: ingredientEdit.id,
        name,
        unit: ingredientUnit || String(form.get("unit") ?? ""),
        stock: form.get("stock"),
        minStock: form.get("minStock"),
      }), () => {
        setIngredientEditOverride(null);
        setIngredientName("");
        setIngredientUnit("g");
        formElement.reset();
        navigateTab("stock-list");
      });
      return;
    }

    if (!ingredientLines.length) {
      setNotice("Minimal 1 bahan harus diisi.");
      setNoticeError(true);
      return;
    }

    for (let i = 0; i < ingredientLines.length; i++) {
      const line = ingredientLines[i];
      if (!line.name.trim()) {
        setNotice(`Nama bahan ke-${i + 1} wajib diisi.`);
        setNoticeError(true);
        return;
      }
    }

    const lowerNames = ingredientLines.map((l) => l.name.trim().toLocaleLowerCase("id-ID"));
    const duplicates = lowerNames.filter((item, index) => lowerNames.indexOf(item) !== index);
    if (duplicates.length > 0) {
      setNotice("Terdapat nama bahan yang duplikat dalam daftar.");
      setNoticeError(true);
      return;
    }

    const payload = ingredientLines.map((line) => ({
      id: line.existingId,
      name: line.name.trim(),
      unit: line.unit,
      stock: Number(line.stock) || 0,
      minStock: Number(line.minStock) || 0,
    }));

    run(saveIngredientAction(payload), () => {
      setIngredientLines([{ key: 0, name: "", unit: "g", stock: "0", minStock: "0" }]);
      navigateTab("stock-list");
    });
  }

  function saveMenu(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!menuCategory.trim()) {
      setMenuCategoryError(true);
      return;
    }
    const form = new FormData(formElement);
    const recipe = Array.from(formElement.querySelectorAll<HTMLFieldSetElement>("[data-recipe-row]")).map((row) => ({
      ingredientId: (row.querySelector('[name="ingredientId"]') as HTMLInputElement).value,
      quantity: (row.querySelector('[name="recipeQuantity"]') as HTMLInputElement).value,
      unit: (row.querySelector('[name="recipeUnit"]') as HTMLInputElement).value,
    })).filter((part) => part.ingredientId);
    run(saveMenuAction({
      id: menuEdit?.id,
      name: form.get("name"),
      category: menuCategory,
      price: form.get("price"),
      imageUrl: form.get("imageUrl"),
      recipe,
    }), () => {
      setMenuEditOverride(null);
      setMenuCategory("");
      setMenuCategoryError(false);
      setMenuFormKey((key) => key + 1);
      setRecipeLineIds([0]);
      formElement.reset();
      navigateTab("menu-list");
    });
  }

  function submitPurchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const lines = Array.from(formElement.querySelectorAll<HTMLFieldSetElement>("[data-purchase-line]")).map((row) => {
      const read = (name: string) => row.querySelector<HTMLInputElement>(`[name="${name}"]`)?.value ?? "";
      const purchaseType = read("purchaseType");
      const name = read("purchaseName").trim();
      const ingredientId = read("ingredientId");
      const isNewStockIngredient = read("newStockIngredient") === "true";
      if (purchaseType === "STOCK" && !ingredientId && !isNewStockIngredient) {
        setNotice("Pilih bahan stok atau tambahkan bahan baru.");
        setNoticeError(true);
        return null;
      }
      if (!name) {
        setNotice("Nama barang wajib diisi.");
        setNoticeError(true);
        return null;
      }
      return {
        purchaseType,
        name,
        ingredientId: ingredientId || undefined,
        newIngredient: isNewStockIngredient
          ? { unit: read("stockUnit"), minStock: read("minStock") }
          : undefined,
        quantity: read("purchaseQuantity"),
        unit: read("purchaseUnit"),
        lineTotal: read("lineTotal"),
      };
    });
    if (lines.some((line) => line === null)) return;
    run(recordPurchaseAction({
      supplier: form.get("supplier"),
      note: form.get("note"),
      lines,
    }), () => {
      setPurchaseLineIds([0]);
      setPurchaseTotals({});
      setPurchaseFormKey((key) => key + 1);
      formElement.reset();
      navigateTab("purchase-list");
    });
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const lines = Array.from(formElement.querySelectorAll<HTMLFieldSetElement>("[data-order-line]")).map((row) => ({
      menuItemId: (row.querySelector('[name="menuItemId"]') as HTMLSelectElement | null)?.value ?? "",
      quantity: (row.querySelector('[name="orderQuantity"]') as HTMLInputElement).value,
    })).filter((line) => line.menuItemId);
    const file = (form.get("transferProof") as File | null) ?? null;
    let transferProof = "";
    if (file?.size) {
      if (file.size > 1_000_000) {
        setNotice("Ukuran bukti transfer maksimal 1 MB.");
        setNoticeError(true);
        return;
      }

      try {
        transferProof = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === "string") resolve(reader.result);
            else reject(new Error("Bukti transfer tidak dapat dibaca."));
          };
          reader.onerror = () => reject(new Error("Gagal membaca bukti transfer."));
          reader.readAsDataURL(file);
        });
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Gagal membaca bukti transfer.");
        setNoticeError(true);
        return;
      }
    }

    run(createOrderAction({
      customer: form.get("customer"),
      customerAddress: orderPickedUp ? "" : form.get("customerAddress"),
      customerPhone: form.get("customerPhone"),
      description: form.get("description"),
      pickedUp: orderPickedUp,
      paid: form.get("paid") === "on",
      transferProof,
      lines,
    }), () => {
      setOrderLineIds([0]);
      setOrderLineTotals({});
      setOrderPickedUp(false);
      setOrderFormKey((key) => key + 1);
    });
  }

  function submitSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const lines = Object.entries(saleQuantities)
      .filter(([, quantity]) => quantity > 0)
      .map(([menuItemId, quantity]) => ({ menuItemId, quantity }));
    if (!lines.length) {
      setNotice("Pilih minimal satu menu untuk mencatat penjualan.");
      setNoticeError(true);
      return;
    }
    run(createOrderAction({ directSale: true, lines }), () => {
      setSaleQuantities({});
      setSaleCategory("__all");
    });
  }

  function submitUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    run(createUserAction({
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
      role: form.get("role"),
    }), () => {
      formElement.reset();
      setShowUserModal(false);
    });
  }

  const pageTitle = ({
    "order-create": "Tambah pesanan",
    "sale-create": "Tambah penjualan",
    "order-list": "Daftar pesanan",
    "menu-create": menuEdit ? `Ubah menu · ${menuEdit.name}` : "Tambah menu",
    "menu-list": "Daftar menu",
    "stock-create": ingredientEdit ? `Ubah bahan · ${ingredientEdit.name}` : "Tambah bahan",
    "stock-list": "Daftar stok bahan",
    "purchase-create": "Tambah pembelian",
    "purchase-list": "Daftar pembelian",
  } as Partial<Record<Tab, string>>)[tab] ?? shownNav.find((item) => item.id === tab)?.label ?? "Ringkasan";
  const monthBalance = initialData.monthSales - initialData.monthExpenses;

  return (
    <div className="app-shell">
      {mobileNav && <button className="mobile-backdrop" aria-label="Tutup menu" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <Image className="brand-mark brand-small" src="/papeca-hood.svg" alt="" width={38} height={38} aria-hidden="true" />
          <div><strong>PAPECA POS</strong><small>KASIR & OPERASIONAL</small></div>
          <button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Tutup"><X size={18} /></button>
        </div>
        <div className="business-switch">
          <span className="business-icon"><Coffee size={18} /></span>
          <span className="business-copy"><strong>{tenantName}</strong><small>{role === "OWNER" ? "Owner" : role === "MANAGER" ? "Manager" : "Kasir"}</small></span>
        </div>
        <p className="nav-caption">WORKSPACE</p>
        <nav className="side-nav">
          {shownNav.map((item) => {
            const Icon = item.icon;
            if (isNavGroup(item.id)) {
              const group = item.id;
              const submenu = navSubmenus[group];
              const groupActive = tab === submenu.create || tab === submenu.sale || tab === submenu.list;
              const expanded = expandedNavGroups.includes(group) || groupActive;
              return <div key={item.id} className="side-nav-group">
                <button className={`nav-link ${groupActive ? "nav-active" : ""}`} aria-expanded={expanded} onClick={() => setExpandedNavGroups((current) => expanded ? current.filter((value) => value !== group) : [...current, group])}>
                  <Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>
                  {group === "stock" && lowStock.length > 0 && <em>{lowStock.length}</em>}
                  {expanded ? <ChevronUp className="nav-chevron" size={15} /> : <ChevronDown className="nav-chevron" size={15} />}
                </button>
                {expanded && <div className="nav-submenu">
                  <button className={`nav-sub-link ${tab === submenu.create ? "nav-sub-active" : ""}`} onClick={() => openCreatePage(group)}>{submenu.createLabel}</button>
                  {submenu.sale && <button className={`nav-sub-link ${tab === submenu.sale ? "nav-sub-active" : ""}`} onClick={openSalePage}>{submenu.saleLabel}</button>}
                  <button className={`nav-sub-link ${tab === submenu.list ? "nav-sub-active" : ""}`} onClick={() => { navigateTab(submenu.list); setMobileNav(false); }}>{submenu.listLabel}</button>
                </div>}
              </div>;
            }
            const pageTab = item.id;
            return <button key={pageTab} className={`nav-link ${tab === pageTab ? "nav-active" : ""}`} onClick={() => { navigateTab(pageTab); setMobileNav(false); }}>
              <Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>

            </button>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="signed-in"><span className="avatar">{userName.slice(0, 1).toUpperCase()}</span><span><strong>{userName}</strong><small>{role === "OWNER" ? "Pemilik bisnis" : role === "MANAGER" ? "Manager" : "Kasir"}</small></span></div>
          <button className="logout-button" onClick={() => signOut({ callbackUrl: "/login" })}><LogOut size={17} />Keluar</button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="Buka menu"><LayoutDashboard size={20} /></button>
          <div><p className="topbar-kicker">PAPECA POS / {pageTitle.toUpperCase()}</p><h1>{pageTitle}</h1></div>
          <div className="topbar-right"><span className="date-pill">{new Intl.DateTimeFormat("id-ID", { dateStyle: "full" }).format(new Date())}</span><span className="avatar avatar-top">{userName.slice(0, 1).toUpperCase()}</span></div>
        </header>

        <div className="content-area">
          {notice && <div className={`notice ${noticeError ? "notice-error" : ""}`} role="status">{notice}<button onClick={() => setNotice("")} aria-label="Tutup"><X size={16} /></button></div>}
          {pending && <div className="saving-indicator">Menyimpan perubahan…</div>}

          {tab === "dashboard" && <section className="page-stack">
            <div className="welcome-card">
              <div><span className="welcome-kicker">RINGKASAN USAHA</span><h2>Halo, {userName.split(" ")[0]} 👋</h2><p>Pantau pesanan, stok bahan, dan kondisi bisnismu hari ini.</p></div>
              <div className="welcome-art"><span>✳</span><ShoppingBag size={68} strokeWidth={1.1} /></div>
            </div>
            {lowStock.length > 0 && <div className="stock-alert"><div className="alert-icon"><CircleAlert size={20} /></div><div className="alert-copy"><strong>Perlu restock · {lowStock.length} bahan menipis</strong><span>{lowStock.map((item) => `${item.name} (${quantity(item.stock)} ${item.unit})`).join(" · ")}</span></div><button className="text-button" onClick={() => { navigateTab("stock-list"); setExpandedNavGroups((groups) => groups.includes("stock") ? groups : [...groups, "stock"]); }}>Lihat stok <ArrowUpRight size={15} /></button></div>}
            <div className="metric-grid">
              <Metric
                icon={<ShoppingBag size={15} />}
                label="Penjualan bulan ini"
                value={money(initialData.monthSales)}
                trend="+18.4%"
                trendUp={true}
                detail="Pesanan yang sudah dibayar"
                tone="orange"
              />
              <Metric
                icon={<ReceiptText size={15} />}
                label="Pengeluaran bulan ini"
                value={money(initialData.monthExpenses)}
                trend={initialData.monthExpenses > 0 ? "+5.2%" : "0%"}
                trendUp={false}
                detail="Termasuk pembelian non-stok"
                tone="blue"
              />
              <Metric
                icon={<ChartNoAxesCombined size={15} />}
                label="Arus kas bersih"
                value={money(monthBalance)}
                trend={monthBalance >= 0 ? "+12.8%" : "-8.4%"}
                trendUp={monthBalance >= 0}
                detail="Penjualan dikurangi pengeluaran"
                tone="green"
              />
              <Metric
                icon={<ClipboardList size={15} />}
                label="Pesanan aktif"
                value={String(initialData.activeOrdersCount)}
                trend={initialData.activeOrdersCount > 0 ? "3.1%" : "0%"}
                trendUp={true}
                detail="Menunggu proses atau pengiriman"
                tone="purple"
              />
            </div>
            <div className="dashboard-columns">
              <section className="panel">
                <PanelHeading title="Pesanan terbaru" subtitle="Aktivitas pesanan yang masuk" action="Semua pesanan" onAction={() => navigateTab("order-list")} />
                <OrderTable orders={initialData.orders.slice(0, 5)} />
              </section>
              <section className="panel">
                <PanelHeading title="Stok bahan" subtitle="Bahan yang perlu dipantau" action="Kelola stok" onAction={() => { navigateTab("stock-list"); setExpandedNavGroups((groups) => groups.includes("stock") ? groups : [...groups, "stock"]); }} />
                {initialData.ingredients.length ? <div className="stock-list">{initialData.ingredients.slice(0, 6).map((item) => <div className="stock-row" key={item.id}><span className="stock-dot" /><span className="stock-name">{item.name}<small>Minimum {quantity(item.minStock)} {item.unit}</small></span><strong className={item.stock <= item.minStock ? "text-danger" : ""}>{quantity(item.stock)} <small>{item.unit}</small></strong></div>)}</div> : <Empty>Tambahkan bahan pertama untuk mulai memantau stok.</Empty>}
              </section>
            </div>
          </section>}

          {tab === "order-create" && <section className="page-stack">
            <section className="panel">
              <div className="panel-heading order-panel-heading">
                <div>
                  <h2>Buat pesanan</h2>
                  <p>Stok bahan pada resep akan otomatis dikurangi saat pesanan diterima.</p>
                </div>
              </div>
              {!initialData.menuItems.some((item) => item.active) ? <Empty>Buat menu aktif terlebih dahulu untuk menerima pesanan.</Empty> : <form className="stack-form app-form order-create-form" onSubmit={submitOrder} key={orderFormKey}>
                <section className="order-customer-section">
                  <div className="form-section-label">Informasi pelanggan</div>
                  <div className="order-customer-fields">
                    <FormField label="Nama pelanggan"><Input name="customer" placeholder="Nama penerima" maxLength={120} required /></FormField>
                    <FormField label="Nomor telepon"><Input name="customerPhone" type="tel" placeholder="Contoh: 081234567890" minLength={8} maxLength={30} title="Nomor telepon minimal 8 karakter." required /></FormField>
                    <label className="order-paid-toggle order-pickup-toggle">
                      <Input name="pickedUp" type="checkbox" role="switch" checked={orderPickedUp} onChange={(event) => setOrderPickedUp(event.target.checked)} />
                      <span>Diambil</span>
                    </label>
                    {!orderPickedUp && <FormField label="Alamat pengiriman"><Input name="customerAddress" placeholder="Alamat lengkap penerima" maxLength={500} required /></FormField>}
                    <FormField label="Deskripsi"><textarea className="order-description" name="description" placeholder="Catatan atau deskripsi pesanan (opsional)" maxLength={500} rows={3} /></FormField>
                  </div>
                </section>
                <section className="order-items-section">
                  <div className="form-section-label">Item pesanan</div>
                  {orderLineIds.map((lineId, index) => <fieldset className="order-line" data-order-line key={lineId}>
                    {index > 0 && <div className="purchase-line-heading">
                      <span>Item {index + 1}</span>
                      <button type="button" className="purchase-remove-button" onClick={() => {
                        setOrderLineIds((ids) => ids.filter((id) => id !== lineId));
                        setOrderLineTotals((totals) => {
                          const next = { ...totals };
                          delete next[lineId];
                          return next;
                        });
                      }}><Trash2 size={13} /> Hapus</button>
                    </div>}
                    <div className="order-line-fields">
                      <OrderLineFields
                        index={index}
                        menus={initialData.menuItems.filter((item) => item.active)}
                        onTotalChange={(total) => updateOrderLineTotal(lineId, total)}
                      />
                    </div>
                  </fieldset>)}
                  <button type="button" className="button button-outline-green" onClick={() => setOrderLineIds((ids) => [...ids, Math.max(-1, ...ids) + 1])}><Plus size={15} /> Tambah item</button>
                </section>
                <div className="purchase-total order-total">
                  <span>Total pembelian</span>
                  <strong>{money(Object.values(orderLineTotals).reduce((sum, total) => sum + total, 0))}</strong>
                </div>
                <section className="order-payment-section">
                  <div className="form-section-label">Pembayaran</div>
                  <div className="order-payment-controls">
                    <label className="order-paid-toggle">
                      <Input name="paid" type="checkbox" role="switch" />
                      <span>Sudah dibayar</span>
                    </label>
                    <FormField label="Bukti transfer (opsional)">
                      <Input name="transferProof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" />
                      <small>JPG, PNG, WebP, atau PDF; ukuran maksimal 1 MB.</small>
                    </FormField>
                  </div>
                </section>
                <div className="form-actions"><button type="button" className="button button-outline-red" onClick={() => navigateTab("order-list")}>Batal</button><button className="button button-primary" disabled={pending}><Plus size={16} /> Terima pesanan</button></div>
              </form>}
            </section>
          </section>}

          {tab === "sale-create" && <section className="page-stack">
            <section className="panel sale-panel">
              <PanelHeading title="Penjualan langsung" subtitle="Pilih menu dan jumlahnya. Pembayaran langsung dicatat lunas tanpa data pengiriman." />
              {(() => {
                const saleMenus = initialData.menuItems.filter((item) => item.active).sort((a, b) => a.name.localeCompare(b.name, "id"));
                const categories = [{ value: "__all", label: "All" }, ...Array.from(new Set(saleMenus.map((item) => item.category))).sort((a, b) => a.localeCompare(b, "id")).map((category) => ({ value: category, label: category }))];
                const visibleMenus = saleCategory === "__all" ? saleMenus : saleMenus.filter((item) => item.category === saleCategory);
                const cartItems = saleMenus.filter((item) => (saleQuantities[item.id] ?? 0) > 0);
                const total = cartItems.reduce((sum, item) => sum + item.price * saleQuantities[item.id], 0);
                return !saleMenus.length ? <Empty>Buat menu aktif terlebih dahulu untuk mencatat penjualan.</Empty> : <form className="stack-form app-form sale-form" onSubmit={submitSale}>
                  <div className="sale-category-tabs" role="tablist" aria-label="Kategori menu">
                    {categories.map((category) => <button key={category.value} type="button" role="tab" aria-selected={saleCategory === category.value} className={`sale-category-tab ${saleCategory === category.value ? "sale-category-active" : ""}`} onClick={() => setSaleCategory(category.value)}>{category.label}</button>)}
                  </div>
                  <div className="sale-menu-grid">
                    {visibleMenus.map((item) => {
                      const count = saleQuantities[item.id] ?? 0;
                      return <article className={`sale-menu-tile ${count ? "sale-menu-selected" : ""}`} key={item.id}>
                        <div className="sale-menu-image">
                          {item.imageUrl
                            ? <Image src={item.imageUrl} alt={item.name} fill sizes="(max-width: 700px) 45vw, (max-width: 1100px) 25vw, 180px" unoptimized />
                            : <ShoppingBag size={28} strokeWidth={1.4} />}
                        </div>
                        <div className="sale-menu-info"><strong>{item.name}</strong><span>{money(item.price)}</span></div>
                        {count > 0
                          ? <div className="sale-menu-quantity" aria-label={`${item.name}, jumlah ${count}`}>
                            <button type="button" aria-label={`Kurangi ${item.name}`} onClick={() => setSaleQuantities((current) => {
                              const next = { ...current };
                              if (count <= 1) delete next[item.id];
                              else next[item.id] = count - 1;
                              return next;
                            })}>−</button>
                            <span>{count}</span>
                            <button type="button" aria-label={`Tambah ${item.name}`} disabled={count >= 999} onClick={() => setSaleQuantities((current) => ({ ...current, [item.id]: Math.min(999, (current[item.id] ?? 0) + 1) }))}>+</button>
                          </div>
                          : <button type="button" className="button button-outline-green sale-add-button" onClick={() => setSaleQuantities((current) => ({ ...current, [item.id]: 1 }))}>Tambah</button>}
                      </article>;
                    })}
                  </div>
                  {!visibleMenus.length && <Empty>Tidak ada menu pada kategori ini.</Empty>}
                  <div className="sale-checkout">
                    <div className="sale-checkout-summary"><span>{cartItems.reduce((sum, item) => sum + saleQuantities[item.id], 0)} item</span><strong>{money(total)}</strong></div>
                    <div className="form-actions"><button type="button" className="button button-outline-red" onClick={() => setSaleQuantities({})}>Kosongkan</button><button className="button button-primary" disabled={pending || !cartItems.length}>Selesaikan penjualan</button></div>
                  </div>
                </form>;
              })()}
            </section>
          </section>}

          {tab === "order-list" && <section className="page-stack">
            <section className="panel">
              <PanelHeading
                title="Daftar pesanan"
                subtitle="Perbarui status mengikuti alur penerimaan hingga selesai."
                actions={<div className="panel-heading-actions">
                  <button type="button" className="button button-outline-green" onClick={() => navigateTab("order-create")}><Plus size={15} /> Pesanan</button>
                  <button type="button" className="button button-outline-green" onClick={() => navigateTab("sale-create")}><Plus size={15} /> Penjualan</button>
                </div>}
              />
              <ListPagination key={initialData.listMeta.search} {...initialData.listMeta} placeholder="Cari nama atau nomor HP pemesan" />
              <OrderTable orders={initialData.orders} detailed onStatus={(id, status) => run(updateOrderStatusAction(id, status))} />
            </section>
          </section>}

          {tab === "menu-create" && <section className="page-stack">
            <section className="panel">
              <PanelHeading title={menuEdit ? `Ubah menu · ${menuEdit.name}` : "Tambah menu"} subtitle="Atur harga jual dan resep pemakaian bahan per porsi." />
              <form className="stack-form app-form" onSubmit={saveMenu} key={`${menuEdit?.id ?? "new-menu"}-${menuFormKey}`}>
                <div className="form-grid"><FormField label="Nama menu"><Input name="name" defaultValue={menuEdit?.name ?? ""} placeholder="Contoh: Nasi ayam" required maxLength={120} /></FormField><FormField label="Kategori"><CategoryCombobox categories={Array.from(new Set(initialData.menuItems.map((item) => item.category))).sort((a, b) => a.localeCompare(b, "id"))} value={menuCategory || menuEdit?.category || ""} onValueChange={(category) => { setMenuCategory(category); setMenuCategoryError(false); }} invalid={menuCategoryError} />{menuCategoryError && <small className="field-error" role="alert">Pilih atau buat kategori terlebih dahulu.</small>}</FormField><FormField label="Harga jual (Rp)"><MoneyInput name="price" defaultValue={menuEdit?.price} /></FormField><FormField label="URL gambar (opsional)"><Input name="imageUrl" type="url" defaultValue={menuEdit?.imageUrl ?? ""} placeholder="https://contoh.com/menu.jpg" maxLength={2048} /></FormField></div>
                <div className="form-section-label">Resep / pemakaian bahan</div>
                {initialData.ingredients.length ? recipeLineIds.map((lineId, index) => <RecipeLineFields key={lineId} index={index} ingredients={initialData.ingredients} recipe={menuEdit?.recipe[index]} onRemove={index > 0 ? () => setRecipeLineIds((ids) => ids.filter((id) => id !== lineId)) : undefined} />) : <p className="form-hint">Tambahkan stok bahan terlebih dahulu untuk mengatur resep.</p>}
                {initialData.ingredients.length > 0 && <button type="button" className="button button-outline-green" onClick={() => setRecipeLineIds((ids) => [...ids, Math.max(-1, ...ids) + 1])}><Plus size={15} /> Tambah bahan resep</button>}
                <p className="form-hint">Setiap porsi mengurangi seluruh bahan sesuai resep.</p>
                <div className="form-actions"><button className="button button-primary" disabled={pending}>{menuEdit ? "Simpan perubahan" : "Simpan menu"}</button><button type="button" className="button button-outline-red" onClick={() => {                 setMenuEditOverride(null); setMenuCategory(""); setMenuCategoryError(false); setRecipeLineIds([0]); navigateTab("menu-list"); }}>Batal</button></div>
              </form>
            </section>
          </section>}

          {tab === "menu-list" && <section className="page-stack">
            <section className="panel"><PanelHeading title="Daftar menu" subtitle={`${initialData.listMeta.total} menu terdaftar`} action="Tambah baru" onAction={() => openCreatePage("menu")} outlineAction /><ListPagination key={initialData.listMeta.search} {...initialData.listMeta} placeholder="Cari nama menu" /><div className="table-wrap"><table><thead><tr><th>Nama menu</th><th>Kategori</th><th>Harga</th><th>Resep</th><th>Status</th><th>Dibuat oleh</th><th></th></tr></thead><tbody>{initialData.menuItems.map((item) => <tr key={item.id}><td className="cell-strong">{item.name}</td><td>{item.category}</td><td>{money(item.price)}</td><td>{item.recipe.length ? item.recipe.map((part) => `${part.ingredient.name} ${quantity(part.quantity)} ${part.ingredient.unit}`).join(", ") : <span className="muted">Belum diatur</span>}</td><td><span className={`status-chip ${item.active ? "status-green" : "status-gray"}`}>{item.active ? "Aktif" : "Nonaktif"}</span></td><td>{item.createdBy?.name ?? "—"}</td><td className="row-actions"><button className="link-button" onClick={() => { setMenuEditOverride(item); setMenuCategory(item.category); setMenuCategoryError(false); setRecipeLineIds(Array.from({ length: Math.max(1, item.recipe.length) }, (_, index) => index)); navigateTab("menu-create", { edit: item.id }); }}>Ubah</button><button className="link-button" onClick={() => run(toggleMenuAction(item.id))}>{item.active ? "Nonaktifkan" : "Aktifkan"}</button></td></tr>)}</tbody></table></div>{!initialData.menuItems.length && <Empty>Belum ada menu yang dibuat.</Empty>}</section>
          </section>}

          {tab === "stock-create" && <section className="page-stack">
            <section className="panel">
              <PanelHeading title={ingredientEdit ? `Ubah bahan · ${ingredientEdit.name}` : "Tambah bahan"} subtitle="Tentukan satuan, jumlah stok awal, dan batas minimum stok." />
              {ingredientEdit ? (
                <form className="stack-form app-form" ref={ingredientFormRef} onSubmit={saveIngredient} key={ingredientEdit.id}>
                  <div className="stock-line">
                    <FormField label="Nama bahan">
                      <Input name="name" value={ingredientName} onChange={(e) => setIngredientName(e.target.value)} placeholder="Contoh: Beras" required maxLength={120} />
                    </FormField>
                    <FormField label={<span className="field-label-with-help">Satuan<TooltipPrimitive.Provider delayDuration={150}><TooltipPrimitive.Root><TooltipPrimitive.Trigger asChild><button type="button" className="unit-help-trigger" aria-label="Informasi konversi satuan"><CircleHelp size={14} /></button></TooltipPrimitive.Trigger><TooltipPrimitive.Portal><TooltipPrimitive.Content className="unit-help-tooltip" side="top" align="start" sideOffset={7}><span>Berat: 1 ton = 1.000 kg</span><span>Cairan: 1 liter = 1.000 ml = 1.000 cc</span><span>Hitung: 1 lusin = 12 pcs, 1 kodi = 20 pcs, 1 gross = 144 pcs, 1 rim = 500 lembar</span><TooltipPrimitive.Arrow className="unit-help-arrow" /></TooltipPrimitive.Content></TooltipPrimitive.Portal></TooltipPrimitive.Root></TooltipPrimitive.Provider></span>}>
                      <UnitSelect name="unit" value={ingredientUnit} onValueChange={(nextUnit) => { const form = ingredientFormRef.current; try { for (const name of ["stock", "minStock"]) { const field = form?.querySelector<HTMLInputElement>(`[name="${name}"]`); if (field) { const converted = convertUnit(Number(field.value || 0), ingredientUnit, nextUnit); field.value = String(Number(converted.toPrecision(10))); } } setIngredientUnit(nextUnit); } catch (error) { setNotice(error instanceof Error ? error.message : "Satuan tidak dapat dikonversi."); setNoticeError(true); } }} includeLegacy={[ingredientEdit.unit]} compatibleWith={ingredientEdit.unit} />
                    </FormField>
                    <FormField label="Stok tersedia">
                      <Input name="stock" type="number" min="0" step="any" defaultValue={ingredientEdit.stock} required />
                    </FormField>
                    <FormField label="Peringatan di bawah">
                      <Input name="minStock" type="number" min="0" step="any" defaultValue={ingredientEdit.minStock} required />
                    </FormField>
                  </div>
                  <div className="form-actions">
                    <button className="button button-primary" disabled={pending}>Simpan</button>
                    <button type="button" className="button button-outline-red" onClick={() => { setIngredientEditOverride(null); setIngredientName(""); setIngredientUnit("g"); navigateTab("stock-list"); }}>Batal</button>
                  </div>
                </form>
              ) : (
                <form className="stack-form app-form" onSubmit={saveIngredient}>
                  {ingredientLines.map((line, index) => (
                    <fieldset className="stock-line" key={line.key}>
                      <div className="stock-line-heading">
                        <span>Bahan {index + 1}</span>
                        {ingredientLines.length > 1 && (
                          <button
                            type="button"
                            className="purchase-remove-button"
                            aria-label={`Hapus bahan ${index + 1}`}
                            onClick={() => removeIngredientLine(line.key)}
                          >
                            <Trash2 size={15} /> Hapus
                          </button>
                        )}
                      </div>
                      <FormField label="Nama bahan">
                        <CategoryCombobox
                          categories={initialData.ingredients.map((ingredient) => ingredient.name)}
                          value={line.name}
                          onValueChange={(value) => {
                            const existing = initialData.ingredients.find((ingredient) => ingredient.name.toLocaleLowerCase("id-ID") === value.toLocaleLowerCase("id-ID"));
                            updateIngredientLine(line.key, {
                              name: value,
                              ...(existing
                                ? {
                                    unit: normalizeUnit(existing.unit),
                                    stock: String(existing.stock),
                                    minStock: String(existing.minStock),
                                    existingId: existing.id,
                                  }
                                : { existingId: undefined }),
                            });
                          }}
                          name={`name_${line.key}`}
                          placeholder="Pilih atau buat bahan"
                          searchPlaceholder="Cari atau ketik nama bahan..."
                          createLabel="Buat"
                          emptyMessage="Belum ada bahan."
                        />
                      </FormField>
                      <FormField label={<span className="field-label-with-help">Satuan<TooltipPrimitive.Provider delayDuration={150}><TooltipPrimitive.Root><TooltipPrimitive.Trigger asChild><button type="button" className="unit-help-trigger" aria-label="Informasi konversi satuan"><CircleHelp size={14} /></button></TooltipPrimitive.Trigger><TooltipPrimitive.Portal><TooltipPrimitive.Content className="unit-help-tooltip" side="top" align="start" sideOffset={7}><span>Berat: 1 ton = 1.000 kg</span><span>Cairan: 1 liter = 1.000 ml = 1.000 cc</span><span>Hitung: 1 lusin = 12 pcs, 1 kodi = 20 pcs, 1 gross = 144 pcs, 1 rim = 500 lembar</span><TooltipPrimitive.Arrow className="unit-help-arrow" /></TooltipPrimitive.Content></TooltipPrimitive.Portal></TooltipPrimitive.Root></TooltipPrimitive.Provider></span>}>
                        <UnitSelect
                          name={`unit_${line.key}`}
                          value={line.unit}
                          onValueChange={(nextUnit) => {
                            try {
                              const nextStock = line.stock
                                ? String(Number(convertUnit(Number(line.stock), line.unit, nextUnit).toPrecision(10)))
                                : line.stock;
                              const nextMinStock = line.minStock
                                ? String(Number(convertUnit(Number(line.minStock), line.unit, nextUnit).toPrecision(10)))
                                : line.minStock;
                              updateIngredientLine(line.key, { unit: nextUnit, stock: nextStock, minStock: nextMinStock });
                            } catch (error) {
                              setNotice(error instanceof Error ? error.message : "Satuan tidak dapat dikonversi.");
                              setNoticeError(true);
                            }
                          }}
                          includeLegacy={line.existingId ? [line.unit] : []}
                          compatibleWith={line.existingId ? line.unit : undefined}
                        />
                      </FormField>
                      <FormField label="Stok tersedia">
                        <Input
                          name={`stock_${line.key}`}
                          type="number"
                          min="0"
                          step="any"
                          value={line.stock}
                          onChange={(e) => updateIngredientLine(line.key, { stock: e.target.value })}
                          required
                        />
                      </FormField>
                      <FormField label="Peringatan di bawah">
                        <Input
                          name={`minStock_${line.key}`}
                          type="number"
                          min="0"
                          step="any"
                          value={line.minStock}
                          onChange={(e) => updateIngredientLine(line.key, { minStock: e.target.value })}
                          required
                        />
                      </FormField>
                    </fieldset>
                  ))}
                  <button type="button" className="button button-quiet button-outline-green" onClick={addIngredientLine}><Plus size={15} /> Tambah bahan</button>
                  <div className="form-actions">
                    <button className="button button-primary" disabled={pending}>
                      {ingredientLines.length > 1 ? `Simpan ${ingredientLines.length} bahan` : "Simpan bahan"}
                    </button>
                    <button
                      type="button"
                      className="button button-outline-red"
                      onClick={() => {
                        setIngredientLines([{ key: 0, name: "", unit: "g", stock: "0", minStock: "0" }]);
                        navigateTab("stock-list");
                      }}
                    >
                      Batal
                    </button>
                  </div>
                </form>
              )}
            </section>
          </section>}

          {tab === "stock-list" && <section className="page-stack">
            <section className="panel"><PanelHeading title="Persediaan bahan" subtitle={`${initialData.listMeta.total} bahan terdaftar`} action="Tambah baru" onAction={() => openCreatePage("stock")} outlineAction /><ListPagination key={initialData.listMeta.search} {...initialData.listMeta} placeholder="Cari nama bahan" /><div className="table-wrap"><table><thead><tr><th>Bahan</th><th>Satuan</th><th>Stok saat ini</th><th>Minimum</th><th>Kondisi</th><th>Dibuat oleh</th><th></th></tr></thead><tbody>{initialData.ingredients.map((item) => <tr key={item.id}><td className="cell-strong">{item.name}</td><td>{item.unit}</td><td>{quantity(item.stock)}</td><td>{quantity(item.minStock)}</td><td><span className={`status-chip ${item.stock <= item.minStock ? "status-red" : "status-green"}`}>{item.stock <= item.minStock ? "Menipis" : "Aman"}</span></td><td>{item.createdBy?.name ?? "—"}</td><td><button className="link-button" onClick={() => { setIngredientEditOverride(item); setIngredientName(item.name); setIngredientUnit(normalizeUnit(item.unit)); navigateTab("stock-create", { edit: item.id }); }}>Ubah</button></td></tr>)}</tbody></table></div>{!initialData.ingredients.length && <Empty>Tambahkan bahan agar stok resep dapat dihitung otomatis.</Empty>}</section>
          </section>}

          {tab === "purchase-create" && <section className="page-stack">
            <section className="panel"><PanelHeading title="Catat pembelian" subtitle="Pilih bahan untuk menambah stok, atau catat sebagai pengeluaran di luar stok." />
              <form className="stack-form app-form" onSubmit={submitPurchase} key={purchaseFormKey}>
                <div className="form-grid"><FormField label="Pemasok (opsional)"><Input name="supplier" placeholder="Nama pemasok" maxLength={160} /></FormField><FormField label="Catatan"><Input name="note" placeholder="Contoh: belanja operasional" maxLength={500} /></FormField></div>
                {purchaseLineIds.map((lineId, index) => <fieldset className="purchase-line" data-purchase-line key={lineId}><div className="purchase-line-heading"><span>Pembelian {index + 1}</span>{index > 0 && <button type="button" className="purchase-remove-button" aria-label={`Hapus pembelian ${index + 1}`} onClick={() => { setPurchaseLineIds((ids) => ids.filter((id) => id !== lineId)); setPurchaseTotals((totals) => { const next = { ...totals }; delete next[lineId]; return next; }); }}><Trash2 size={15} /> Hapus</button>}</div><PurchaseLineFields index={lineId} ingredients={initialData.ingredients} onTotalChange={updatePurchaseTotal} /></fieldset>)}
                <button type="button" className="button button-quiet button-outline-green" onClick={() => setPurchaseLineIds((ids) => [...ids, Math.max(-1, ...ids) + 1])}><Plus size={15} /> Tambah pembelian</button>
                <div className="purchase-total"><span>Total pembelian</span><strong>{money(Object.values(purchaseTotals).reduce((sum, total) => sum + total, 0))}</strong></div>
                <p className="form-hint">Bahan stok baru akan langsung ditambahkan ke persediaan beserta ambang notifikasinya.</p>
                <div className="form-actions"><button className="button button-primary" disabled={pending}><PackagePlus size={16} /> Simpan pembelian</button><button type="button" className="button button-outline-red" onClick={() => navigateTab("purchase-list")}>Batal</button></div>
              </form>
            </section>
          </section>}

          {tab === "purchase-list" && <section className="page-stack">
            <section className="panel"><PanelHeading title="Riwayat pembelian" subtitle={`${initialData.listMeta.total} transaksi`} action="Tambah baru" onAction={() => openCreatePage("purchases")} outlineAction /><ListPagination key={initialData.listMeta.search} {...initialData.listMeta} placeholder="Cari nama pemasok" /><div className="table-wrap"><table><thead><tr><th>Tanggal</th><th>Pemasok / catatan</th><th>Rincian</th><th>Total</th><th>Dibuat oleh</th></tr></thead><tbody>{initialData.purchases.map((item) => <tr key={item.id}><td>{dateLabel(item.createdAt)}</td><td className="cell-strong">{item.supplier || item.note || "Pembelian"}</td><td>{item.lines.map((line) => `${line.name} × ${quantity(line.quantity)}${line.unit ? ` ${line.unit}` : ""}${line.stockTracked ? " (stok)" : ""}`).join(", ")}</td><td>{money(item.total)}</td><td>{item.createdBy?.name ?? "—"}</td></tr>)}</tbody></table></div>{!initialData.purchases.length && <Empty>Belum ada pembelian yang dicatat.</Empty>}</section>
          </section>}

          {tab === "books" && <section className="page-stack">
            <div className="metric-grid metric-grid-books">
              <Metric
                icon={<ArrowUpRight size={15} />}
                label={`Penjualan terbayar ${booksPeriodLabel}`}
                value={money(initialData.monthSales)}
                trend="+18.4%"
                trendUp={true}
                tone="green"
              />
              <Metric
                icon={<ArrowDownLeft size={15} />}
                label={`Pengeluaran ${booksPeriodLabel}`}
                value={money(initialData.monthExpenses)}
                trend={initialData.monthExpenses > 0 ? "+5.2%" : "0%"}
                trendUp={false}
                tone="orange"
              />
              <Metric
                icon={<ChartNoAxesCombined size={15} />}
                label={`Arus kas bersih ${booksPeriodLabel}`}
                value={money(monthBalance)}
                trend={monthBalance >= 0 ? "+12.8%" : "-8.4%"}
                trendUp={monthBalance >= 0}
                tone="blue"
              />
            </div>
            <section className="panel"><PanelHeading title="Jurnal transaksi" subtitle={`${initialData.listMeta.total} transaksi · penjualan masuk setelah pesanan dibayar; pembelian dicatat sebagai pengeluaran.`} /><TransactionDateFilter /><ListPagination key={initialData.listMeta.search} {...initialData.listMeta} placeholder="Cari keterangan transaksi" /><div className="table-wrap"><table><thead><tr><th>Tanggal</th><th>Jenis transaksi</th><th>Keterangan</th><th>Jumlah</th><th>Dibuat oleh</th></tr></thead><tbody>{initialData.ledgerEntries.map((entry) => <tr key={entry.id}><td>{dateLabel(entry.createdAt)}</td><td><span className={`status-chip ${entry.kind === "SALE" ? "status-green" : entry.kind === "REVERSAL" ? "status-red" : "status-orange"}`}>{entry.kind === "SALE" ? "Penjualan" : entry.kind === "REVERSAL" ? "Pembatalan" : "Pengeluaran"}</span></td><td className="cell-strong">{entry.description}</td><td className={entry.amount < 0 ? "text-danger" : ""}>{money(entry.amount)}</td><td>{entry.createdBy?.name ?? "—"}</td></tr>)}</tbody></table></div>{!initialData.ledgerEntries.length && <Empty>Belum ada transaksi pembukuan.</Empty>}</section>
          </section>}

          {tab === "users" && role !== "CASHIER" && <section className="page-stack">
            <section className="panel">
              <PanelHeading title="Status Usaha & Lisensi" subtitle="Informasi status langganan dan masa aktif tenant Anda." />
              <div className="tenant-status-grid">
                <div className="tenant-status-card">
                  <span className="tenant-status-label">Nama Bisnis</span>
                  <strong className="tenant-status-value">{tenantName}</strong>
                  <small className="tenant-status-detail">Tenant Terdaftar</small>
                </div>
                <div className="tenant-status-card">
                  <span className="tenant-status-label">Status Akun</span>
                  <strong className="tenant-status-value">
                    <span className="status-chip status-green">Aktif</span>
                  </strong>
                  <small className="tenant-status-detail">Operasional Berjalan</small>
                </div>
                <div className="tenant-status-card">
                  <span className="tenant-status-label">Masa Berlaku</span>
                  <strong className="tenant-status-value">Lifetime</strong>
                  <small className="tenant-status-detail">Aktif Selamanya</small>
                </div>
                <div className="tenant-status-card">
                  <span className="tenant-status-label">Terdaftar Sejak</span>
                  <strong className="tenant-status-value">{tenantCreatedAt ? dateLabel(tenantCreatedAt) : "-"}</strong>
                  <small className="tenant-status-detail">Akses Penuh</small>
                </div>
              </div>
              <div className="tenant-lifetime-alert">
                <div className="tenant-lifetime-alert-icon">
                  <Sparkles size={18} />
                </div>
                <div className="tenant-lifetime-alert-content">
                  <strong>Masa Aktif: Lifetime (Tidak Ada Batas Waktu)</strong>
                  <p>
                    Akun bisnis Anda berstatus <strong>Aktif</strong> dengan lisensi seumur hidup (<strong>Lifetime Access</strong>). Tidak ada tanggal kedaluwarsa atau biaya perpanjangan berkala. Seluruh fitur operasional kasir, manajemen menu & resep, stok persediaan, dan pembukuan dapat digunakan selamanya.
                  </p>
                </div>
              </div>
            </section>

            {role === "OWNER" && (
              <DialogPrimitive.Root open={showUserModal} onOpenChange={setShowUserModal}>
                <DialogPrimitive.Portal>
                  <DialogPrimitive.Overlay className="modal-overlay" />
                  <DialogPrimitive.Content className="modal-content" aria-describedby={undefined}>
                    <DialogPrimitive.Title className="modal-title">Tambah pengguna</DialogPrimitive.Title>
                    <p className="modal-subtitle">Buat akun manager atau kasir yang hanya dapat mengakses bisnis ini.</p>
                    <form className="stack-form app-form" ref={userFormRef} onSubmit={submitUser}>
                      <div className="form-grid user-form-grid">
                        <FormField label="Nama lengkap">
                          <Input name="name" placeholder="Contoh: Siti Rahma" required minLength={2} maxLength={120} />
                        </FormField>
                        <FormField label="Email">
                          <Input name="email" type="email" placeholder="nama@email.com" required />
                        </FormField>
                        <FormField label="Kata sandi awal">
                          <Input name="password" type="password" placeholder="Minimal 8 karakter" minLength={8} required />
                          <small>Minimal 8 karakter.</small>
                        </FormField>
                        <FormField label="Peran">
                          <Select name="role" defaultValue="CASHIER">
                            <SelectTrigger aria-label="Peran">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent position="popper" align="start">
                              <SelectItem value="CASHIER">Kasir</SelectItem>
                              <SelectItem value="MANAGER">Manager</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormField>
                      </div>
                      <div className="form-actions">
                        <DialogPrimitive.Close asChild>
                          <button type="button" className="button button-outline-red">Batal</button>
                        </DialogPrimitive.Close>
                        <button className="button button-primary" disabled={pending}>
                          <Plus size={16} /> Tambah pengguna
                        </button>
                      </div>
                    </form>
                  </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
              </DialogPrimitive.Root>
            )}

            <section className="panel">
              <PanelHeading
                title="Tim bisnis"
                subtitle={`${initialData.listMeta.total} akun dalam tenant ini`}
                action={role === "OWNER" ? "Tambah pengguna" : undefined}
                onAction={role === "OWNER" ? () => setShowUserModal(true) : undefined}
                outlineAction
              />
              <ListPagination key={initialData.listMeta.search} {...initialData.listMeta} placeholder="Cari nama pengguna" />
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Nama</th>
                      <th>Email</th>
                      <th>Peran</th>
                      <th>Status</th>
                      <th>Dibuat oleh</th>
                      {role === "OWNER" && <th></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {initialData.users.map((member) => (
                      <tr key={member.id}>
                        <td className="cell-strong">{member.name}</td>
                        <td>{member.email}</td>
                        <td>{member.role === "OWNER" ? "Owner" : member.role === "MANAGER" ? "Manager" : "Kasir"}</td>
                        <td>
                          <span className={`status-chip ${member.active ? "status-green" : "status-gray"}`}>
                            {member.active ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td>{member.createdBy?.name ?? "Sistem"}</td>
                        {role === "OWNER" && (
                          <td>
                            {member.role !== "OWNER" && (
                              <button className="link-button" onClick={() => run(setUserActiveAction(member.id, !member.active))}>
                                {member.active ? "Nonaktifkan" : "Aktifkan"}
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!initialData.users.length && <Empty>Belum ada pengguna terdaftar.</Empty>}
            </section>
          </section>}
        </div>
      </main>
    </div>
  );
}

function Metric({
  icon,
  label,
  value,
  trend,
  trendUp = true,
  detail,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  trend?: string;
  trendUp?: boolean;
  detail?: string;
  tone: string;
}) {
  return (
    <article className="metric-card">
      <div className="metric-header">
        <div className="metric-header-left">
          <span className={`metric-icon-small metric-${tone}`}>{icon}</span>
          <span className="metric-label">{label}</span>
        </div>
        <button type="button" className="metric-more-btn" aria-label={`Opsi ${label}`}>
          <MoreHorizontal size={15} />
        </button>
      </div>
      <div className="metric-body">
        <strong className="metric-value">{value}</strong>
        {trend && (
          <span className={`metric-trend-badge ${trendUp ? "metric-trend-up" : "metric-trend-down"}`}>
            {trend} {trendUp ? "↗" : "↘"}
          </span>
        )}
      </div>
      {detail && <small className="metric-detail">{detail}</small>}
    </article>
  );
}

function PanelHeading({ title, subtitle, action, onAction, outlineAction = false, actions }: { title: string; subtitle?: string; action?: string; onAction?: () => void; outlineAction?: boolean; actions?: ReactNode }) {
  return <div className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{actions ?? (action && <button className={outlineAction ? "button button-outline-green" : "text-button"} onClick={onAction}>{outlineAction && <Plus size={15} />}{action}{!outlineAction && <> <ArrowUpRight size={15} /></>}</button>)}</div>;
}

function OrderTable({ orders, detailed = false, onStatus }: { orders: Order[]; detailed?: boolean; onStatus?: (id: string, status: string) => void }) {
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [activeFilter, setActiveFilter] = useState<"status" | "created" | "paid" | "sort" | null>(null);
  useEffect(() => {
    if (!activeFilter) return;
    function closeOnOutside(event: PointerEvent) {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest(".order-filter-content")) return;
      setActiveFilter(null);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setActiveFilter(null);
    }
    document.addEventListener("pointerdown", closeOnOutside, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [activeFilter]);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const statusesParam = searchParams.get("status");
  const statuses: string[] = statusesParam === "all" ? [...orderStatuses] : statusesParam ? statusesParam.split(",") : ["RECEIVED", "PAID", "PREPARING"];
  const createdFrom = searchParams.get("createdFrom") ?? "";
  const createdTo = searchParams.get("createdTo") ?? "";
  const paidFrom = searchParams.get("paidFrom") ?? "";
  const paidTo = searchParams.get("paidTo") ?? "";
  const sortBy = searchParams.get("sort") ?? "created-desc";

  function updateFilters(values: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  if (!detailed) {
    if (!orders.length) return <Empty>Belum ada pesanan.</Empty>;
    return <OrderRows orders={orders} />;
  }

  const filteredOrders = orders
    .filter((order) => statuses.includes(order.status))
    .filter((order) => {
      const created = dateFilterValue(order.createdAt);
      if (createdFrom && created < createdFrom) return false;
      if (createdTo && created > createdTo) return false;
      if (paidFrom || paidTo) {
        if (!order.paidAt) return false;
        const paid = dateFilterValue(order.paidAt);
        if (paidFrom && paid < paidFrom) return false;
        if (paidTo && paid > paidTo) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === "paid-desc" || sortBy === "paid-asc") {
        if (!a.paidAt && !b.paidAt) return b.createdAt.getTime() - a.createdAt.getTime();
        if (!a.paidAt) return 1;
        if (!b.paidAt) return -1;
        const paidOrder = a.paidAt.getTime() - b.paidAt.getTime();
        return sortBy === "paid-desc" ? -paidOrder : paidOrder;
      }
      const createdOrder = a.createdAt.getTime() - b.createdAt.getTime();
      return sortBy === "created-asc" ? createdOrder : -createdOrder;
    });

  function resetFilters() {
    updateFilters({ status: "", createdFrom: "", createdTo: "", paidFrom: "", paidTo: "", sort: "", q: "" });
  }

  return (
    <>
      <div className="order-list-filters">
        <div className="order-filter-heading">
          <button type="button" className="order-filter-toggle" aria-expanded={filtersExpanded} onClick={() => {
            setActiveFilter(null);
            setFiltersExpanded((expanded) => !expanded);
          }}>
            <Filter size={16} />
            Filter pesanan
            {statuses.length !== orderStatuses.length && <span className="order-filter-count">{statuses.length} status</span>}
            {filtersExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
        {filtersExpanded && <div className="order-filter-content">
          <div className="order-status-picker" data-open={activeFilter === "status" || undefined}>
            <button type="button" className="order-status-trigger" aria-expanded={activeFilter === "status"} onClick={() => setActiveFilter((current) => current === "status" ? null : "status")}>
              <span>Status pesanan</span>
              <span className="order-status-summary">
                {statuses.length === orderStatuses.length
                  ? "Semua status"
                  : statuses.length
                    ? statuses.map((status) => statusNames[status]).join(", ")
                    : "Tidak ada status"}
              </span>
              <ChevronDown size={15} />
            </button>
            {activeFilter === "status" && <div className="order-status-options">
              {orderStatuses.map((status) => (
                <label key={status}>
                  <Input
                    type="checkbox"
                    checked={statuses.some((selected) => selected === status)}
                    onChange={(event) => {
                      const next = event.target.checked
                        ? [...statuses, status]
                        : statuses.filter((value) => value !== status);
                      const normalized = orderStatuses.filter((value) => next.includes(value));
                      const defaultStatuses = ["RECEIVED", "PAID", "PREPARING"] as const;
                      updateFilters({
                        status: normalized.length === orderStatuses.length
                          ? "all"
                          : normalized.length === defaultStatuses.length && defaultStatuses.every((value) => normalized.includes(value))
                            ? ""
                            : normalized.join(","),
                      });
                    }}
                  />
                  {statusNames[status]}
                </label>
              ))}
            </div>}
          </div>
          <div className="order-date-filters">
            <label>Pesanan dibuat<DateRangePicker label="Pesanan dibuat" start={createdFrom} end={createdTo} open={activeFilter === "created"} onOpenChange={(open) => setActiveFilter(open ? "created" : null)} onChange={({ start, end }) => updateFilters({ createdFrom: start, createdTo: end })} /></label>
            <label>Waktu pembayaran<DateRangePicker label="Waktu pembayaran" start={paidFrom} end={paidTo} open={activeFilter === "paid"} onOpenChange={(open) => setActiveFilter(open ? "paid" : null)} onChange={({ start, end }) => updateFilters({ paidFrom: start, paidTo: end })} /></label>
            <label className="field order-sort-field">Urutkan
              <span className="order-sort-picker" data-open={activeFilter === "sort" || undefined}>
                <button type="button" className="order-sort-trigger" aria-label="Urutkan" aria-haspopup="listbox" aria-expanded={activeFilter === "sort"} onClick={() => setActiveFilter((current) => current === "sort" ? null : "sort")}>
                  <span>{orderSortOptions.find((option) => option.value === sortBy)?.label ?? orderSortOptions[0].label}</span>
                  <ChevronsUpDown size={16} aria-hidden="true" />
                </button>
                {activeFilter === "sort" && <span className="order-sort-options" role="listbox" aria-label="Urutkan pesanan">
                  {orderSortOptions.map((option) => (
                    <button type="button" role="option" aria-selected={sortBy === option.value} key={option.value} onClick={() => {
                      updateFilters({ sort: option.value });
                      setActiveFilter(null);
                    }}>{option.label}</button>
                  ))}
                </span>}
              </span>
            </label>
            <button type="button" className="button button-outline-green order-filter-reset" onClick={resetFilters}>Reset</button>
          </div>
        </div>}
      </div>
      {filteredOrders.length ? <OrderRows orders={filteredOrders} detailed onStatus={onStatus} /> : <Empty>Tidak ada pesanan yang sesuai filter.</Empty>}
    </>
  );
}

function OrderRows({ orders, detailed = false, onStatus }: { orders: Order[]; detailed?: boolean; onStatus?: (id: string, status: string) => void }) {
  const [orderToCancel, setOrderToCancel] = useState<Order | null>(null);
  if (!orders.length) return <Empty>Belum ada pesanan.</Empty>;
  return (
    <>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Pesanan</th>
              <th>Pelanggan</th>
              <th>Ringkasan</th>
              <th>Total</th>
              <th>Status</th>
              <th>Dibuat oleh</th>
              {detailed && <><th>Waktu pesanan</th><th>Waktu pembayaran</th><th>Aksi</th></>}
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="cell-strong">#{String(order.number).padStart(4, "0")}</td>
                <td>
                  <div className="order-customer-summary">
                    <strong>{order.customer || (order.description === "Penjualan langsung" ? "Penjualan langsung" : "Pelanggan umum")}</strong>
                    {order.customerPhone && <small>{order.customerPhone}</small>}
                    {order.customer && order.pickedUp && <small>Diambil</small>}
                    {!order.pickedUp && order.customerAddress && <small>{order.customerAddress}</small>}
                    {order.description && order.description !== "Penjualan langsung" && <small>{order.description}</small>}
                    {order.hasTransferProof && <a className="link-button" href={`/api/orders/${encodeURIComponent(order.id)}/proof`} target="_blank" rel="noreferrer">Lihat bukti transfer</a>}
                  </div>
                </td>
                <td>{order.lines.map((line) => `${line.name} ×${line.quantity} · ${money(line.unitPrice * line.quantity)}`).join(", ")}</td>
                <td>{money(order.total)}</td>
                <td>
                  <span className={`status-chip ${order.status === "COMPLETED" ? "status-green" : order.status === "CANCELED" ? "status-red" : order.status === "PAID" ? "status-blue" : "status-orange"}`}>
                    {statusNames[order.status] ?? order.status}
                  </span>
                </td>
                <td>{order.createdBy?.name ?? "—"}</td>
                {detailed && (
                  <>
                    <td>{dateLabel(order.createdAt)}</td>
                    <td>{order.paidAt ? dateLabel(order.paidAt) : "—"}</td>
                    <td>
                      <div className="order-actions">
                        {order.status !== "CANCELED" && order.status !== "COMPLETED" && (
                          <div className="button-row">
                            {onStatus && nextStatus[order.status] && (
                              <button className="mini-button" onClick={() => onStatus(order.id, nextStatus[order.status])}>
                                → {statusNames[nextStatus[order.status]]}
                              </button>
                            )}
                            {onStatus && (
                              <button
                                type="button"
                                className="mini-button mini-danger"
                                onClick={() => setOrderToCancel(order)}
                              >
                                Batalkan
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {orderToCancel && (
        <DialogPrimitive.Root open={!!orderToCancel} onOpenChange={(open) => { if (!open) setOrderToCancel(null); }}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="modal-overlay" />
            <DialogPrimitive.Content className="modal-content modal-confirm-content" aria-describedby={undefined}>
              <DialogPrimitive.Title className="modal-title">Batalkan pesanan?</DialogPrimitive.Title>
              <p className="modal-subtitle">Tindakan ini akan membatalkan pesanan dan mengembalikan stok bahan resep.</p>
              <div className="modal-confirm-detail">
                <strong>Pesanan #{String(orderToCancel.number).padStart(4, "0")} · {orderToCancel.customer || (orderToCancel.description === "Penjualan langsung" ? "Penjualan langsung" : "Pelanggan umum")}</strong>
                <span>Total transaksi: {money(orderToCancel.total)}</span>
                <span>{orderToCancel.lines.map((l) => `${l.name} ×${l.quantity}`).join(", ")}</span>
              </div>
              <p className="modal-confirm-body">
                Apakah Anda yakin ingin membatalkan pesanan ini? Status pesanan akan diubah menjadi <strong>Dibatalkan</strong> dan stok bahan akan dikembalikan secara otomatis.
              </p>
              <div className="form-actions">
                <DialogPrimitive.Close asChild>
                  <button type="button" className="button button-outline-red">Batal</button>
                </DialogPrimitive.Close>
                <button
                  type="button"
                  className="button button-danger"
                  onClick={() => {
                    if (onStatus) {
                      onStatus(orderToCancel.id, "CANCELED");
                    }
                    setOrderToCancel(null);
                  }}
                >
                  Ya, batalkan pesanan
                </button>
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      )}
    </>
  );
}
