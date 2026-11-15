import { notFound } from "next/navigation";
import { DashboardContent } from "../dashboard-content";
import type { DashboardTab } from "@/components/dashboard";

const routeTabs: Record<string, DashboardTab> = {
  "orders/create": "order-create",
  "sales/create": "sale-create",
  "orders/list": "order-list",
  "menu/create": "menu-create",
  "menu/list": "menu-list",
  "stock/create": "stock-create",
  "stock/list": "stock-list",
  "purchases/create": "purchase-create",
  "purchases/list": "purchase-list",
  books: "books",
  users: "users",
};

export default async function DashboardSectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ section }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const initialTab = routeTabs[section.join("/")];
  if (!initialTab) notFound();
  const rawEditId = resolvedSearchParams.edit;
  const editId = typeof rawEditId === "string" && rawEditId.length <= 120 ? rawEditId : undefined;

  return <DashboardContent initialTab={initialTab} editId={editId} searchParams={resolvedSearchParams} />;
}
