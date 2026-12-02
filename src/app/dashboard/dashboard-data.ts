"use server";

import { OrderStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

const dashboardRequestSchema = z.object({
  initialTab: z.enum([
    "dashboard",
    "order-create",
    "sale-create",
    "order-list",
    "menu-create",
    "menu-list",
    "stock-create",
    "stock-list",
    "purchase-create",
    "purchase-list",
    "books",
    "users",
  ]),
  searchParams: z.record(z.string(), z.union([
    z.string().max(500),
    z.array(z.string().max(500)).max(10),
  ]).optional()).optional(),
});

function validDateParam(value: string | string[] | undefined) {
  const date = Array.isArray(value) ? value[0] : value;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
  const parsed = new Date(`${date}T00:00:00Z`);
  return parsed.toISOString().slice(0, 10) === date ? date : undefined;
}

export async function loadDashboardAction(input: unknown) {
  const parsedInput = dashboardRequestSchema.safeParse(input);
  if (!parsedInput.success) {
    return { success: false as const, error: "Parameter dashboard tidak valid." };
  }
  const { initialTab, searchParams = {} } = parsedInput.data;
  const session = await auth();
  if (!session?.user?.id || !session.user.tenantId) {
    return { success: false as const, error: "Sesi tidak valid. Silakan masuk kembali.", redirectTo: "/login" };
  }

  const tenantId = session.user.tenantId;
  const member = await db.user.findFirst({
    where: { id: session.user.id, tenantId, active: true },
    select: { name: true, role: true, tenant: { select: { name: true, createdAt: true } } },
  });
  if (!member) {
    return { success: false as const, error: "Akun tidak aktif atau tidak ditemukan.", redirectTo: "/login" };
  }
  const canManage = member.role !== "CASHIER";
  if ((!canManage && initialTab.startsWith("menu-")) ||
      (!canManage && initialTab.startsWith("stock-")) ||
      (!canManage && initialTab.startsWith("purchase-")) ||
      (initialTab === "books" && !canManage) ||
      (initialTab === "users" && member.role === "CASHIER")) {
    return { success: false as const, error: "Anda tidak memiliki izin untuk membuka halaman ini.", redirectTo: "/dashboard" };
  }
  const month = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = Number(month.find((part) => part.type === "year")?.value);
  const monthNumber = Number(month.find((part) => part.type === "month")?.value);
  const monthStart = new Date(Date.UTC(year, monthNumber - 1, 1, -7));
  const pageSize = 10;
  const requestedPage = Number(Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const search = (Array.isArray(searchParams.q) ? searchParams.q[0] : searchParams.q ?? "").trim();
  const allowedStatuses: OrderStatus[] = ["RECEIVED", "PAID", "PREPARING", "SHIPPED", "COMPLETED", "CANCELED"];
  const rawStatuses = Array.isArray(searchParams.status) ? searchParams.status[0] : searchParams.status;
  const statuses: OrderStatus[] = !rawStatuses
    ? ["RECEIVED", "PAID", "PREPARING"]
    : rawStatuses === "all"
      ? allowedStatuses
      : rawStatuses.split(",").filter((status): status is OrderStatus => allowedStatuses.some((allowed) => allowed === status));
  const createdFrom = Array.isArray(searchParams.createdFrom) ? searchParams.createdFrom[0] : searchParams.createdFrom;
  const createdTo = Array.isArray(searchParams.createdTo) ? searchParams.createdTo[0] : searchParams.createdTo;
  const paidFrom = Array.isArray(searchParams.paidFrom) ? searchParams.paidFrom[0] : searchParams.paidFrom;
  const paidTo = Array.isArray(searchParams.paidTo) ? searchParams.paidTo[0] : searchParams.paidTo;
  const transactionFrom = validDateParam(searchParams.from);
  const transactionTo = validDateParam(searchParams.to);
  const rawTransactionPeriod = Array.isArray(searchParams.period) ? searchParams.period[0] : searchParams.period;
  const transactionPeriod = ["all", "today", "week", "month", "range"].includes(rawTransactionPeriod ?? "")
    ? rawTransactionPeriod!
    : "all";
  const dateBounds = (from?: string, to?: string) => ({
    ...(from ? { gte: new Date(`${from}T00:00:00+07:00`) } : {}),
    ...(to ? { lt: new Date(new Date(`${to}T00:00:00+07:00`).getTime() + 24 * 60 * 60 * 1000) } : {}),
  });
  const skip = (page - 1) * pageSize;
  const isDashboard = initialTab === "dashboard";
  const isMenuList = initialTab === "menu-list";
  const isStockList = initialTab === "stock-list";
  const isOrderList = initialTab === "order-list";
  const isPurchaseList = initialTab === "purchase-list";
  const isBooksList = initialTab === "books";
  const isUsersList = initialTab === "users";
  const needsIngredients = isDashboard || initialTab === "menu-create" || initialTab === "stock-create" || initialTab === "purchase-create";
  const needsMenus = isDashboard || initialTab === "order-create" || initialTab === "sale-create" || initialTab === "menu-create";
  const needsOrders = isDashboard || isOrderList;
  const ingredientWhere = { tenantId, ...(isStockList && search ? { name: { contains: search } } : {}) };
  const menuWhere = { tenantId, ...(isMenuList && search ? { name: { contains: search } } : {}) };
  const legacyPaidOrders = isOrderList && (paidFrom || paidTo)
    ? await db.ledgerEntry.findMany({
      where: { tenantId, kind: "SALE", createdAt: dateBounds(paidFrom, paidTo), referenceId: { not: null } },
      select: { referenceId: true },
    })
    : [];
  const orderConditions: Prisma.OrderWhereInput[] = [];
  if (isOrderList && (paidFrom || paidTo)) {
    orderConditions.push({
      OR: [
        { paidAt: dateBounds(paidFrom, paidTo) },
        { id: { in: legacyPaidOrders.map((entry) => entry.referenceId).filter((id): id is string => id !== null) } },
      ],
    });
  }
  if (isOrderList && search) {
    orderConditions.push({
      OR: [
        { customer: { contains: search } },
        { customerPhone: { contains: search } },
      ],
    });
  }
  const orderWhere: Prisma.OrderWhereInput = {
    tenantId,
    ...(isOrderList ? { status: { in: statuses } } : {}),
    ...(isOrderList && (createdFrom || createdTo) ? {
      createdAt: dateBounds(createdFrom, createdTo),
    } : {}),
    ...(orderConditions.length ? { AND: orderConditions } : {}),
  };
  const purchaseWhere = {
    tenantId,
    ...(isPurchaseList && search ? {
      OR: [
        { supplier: { contains: search } },
        { note: { contains: search } },
      ],
    } : {}),
  };
  const ledgerWhere = {
    tenantId,
    ...(isBooksList && search ? { description: { contains: search } } : {}),
    ...(isBooksList && transactionPeriod !== "all" && (transactionFrom || transactionTo) ? {
      createdAt: dateBounds(transactionFrom, transactionTo),
    } : {}),
  };
  const metricDateWhere = isBooksList
    ? transactionPeriod !== "all" && (transactionFrom || transactionTo) ? dateBounds(transactionFrom, transactionTo) : {}
    : { gte: monthStart };
  const userWhere = { tenantId, ...(isUsersList && search ? { name: { contains: search } } : {}) };

  const [
    ingredients,
    menuItems,
    orders,
    ordersWithProof,
    recentPurchases,
    ledgerEntries,
    users,
    listTotal,
    activeOrdersCount,
    sales,
    expenses,
  ] = await Promise.all([
      needsIngredients
        ? db.ingredient.findMany({
            where: { tenantId },
            orderBy: { name: "asc" },
            include: { createdBy: { select: { id: true, name: true } } },
          })
        : isStockList
          ? db.ingredient.findMany({
              where: ingredientWhere,
              orderBy: { name: "asc" },
              skip,
              take: pageSize,
              include: { createdBy: { select: { id: true, name: true } } },
            })
          : Promise.resolve([]),
      needsMenus
        ? db.menuItem.findMany({
        where: { tenantId },
        orderBy: { name: "asc" },
        include: {
          recipe: {
            where: { tenantId },
            include: { ingredient: { select: { id: true, name: true, unit: true } } },
          },
          createdBy: { select: { id: true, name: true } },
        },
      })
        : isMenuList
          ? db.menuItem.findMany({
            where: menuWhere,
            orderBy: { name: "asc" },
            skip,
            take: pageSize,
            include: {
              recipe: {
                where: { tenantId },
                include: { ingredient: { select: { id: true, name: true, unit: true } } },
              },
              createdBy: { select: { id: true, name: true } },
            },
          })
          : Promise.resolve([]),
      needsOrders ? db.order.findMany({
        where: orderWhere,
        orderBy: isOrderList && (Array.isArray(searchParams.sort) ? searchParams.sort[0] : searchParams.sort)?.startsWith("paid-")
          ? [{ paidAt: (Array.isArray(searchParams.sort) ? searchParams.sort[0] : searchParams.sort) === "paid-asc" ? "asc" : "desc" }, { createdAt: "desc" }]
          : { createdAt: (Array.isArray(searchParams.sort) ? searchParams.sort[0] : searchParams.sort) === "created-asc" ? "asc" : "desc" },
        skip: isOrderList ? skip : 0,
        take: isOrderList ? pageSize : 5,
        select: {
          id: true,
          number: true,
          customer: true,
          customerAddress: true,
          customerPhone: true,
          description: true,
          status: true,
          paidAt: true,
          pickedUp: true,
          total: true,
          createdAt: true,
          createdBy: {
            select: { id: true, name: true },
          },
          lines: {
            select: {
              id: true,
              menuItemId: true,
              name: true,
              quantity: true,
              unitPrice: true,
            },
          },
        },
      }) : Promise.resolve([]),
      Promise.resolve([]),
      isDashboard || isPurchaseList
        ? db.purchase.findMany({
            where: isPurchaseList ? purchaseWhere : { tenantId },
            orderBy: { createdAt: "desc" },
            skip: isPurchaseList ? skip : 0,
            take: isPurchaseList ? pageSize : 15,
            include: {
              lines: true,
              createdBy: { select: { id: true, name: true } },
            },
          })
        : Promise.resolve([]),
      isDashboard || isBooksList
        ? db.ledgerEntry.findMany({
            where: isBooksList ? ledgerWhere : { tenantId },
            orderBy: { createdAt: "desc" },
            skip: isBooksList ? skip : 0,
            take: isBooksList ? pageSize : 100,
            include: {
              createdBy: { select: { id: true, name: true } },
            },
          })
        : Promise.resolve([]),
      isUsersList && canManage
        ? db.user.findMany({
            where: userWhere,
            orderBy: [{ role: "asc" }, { name: "asc" }],
            skip,
            take: pageSize,
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              active: true,
              createdBy: { select: { id: true, name: true } },
            },
          })
        : Promise.resolve([]),
      isMenuList ? db.menuItem.count({ where: menuWhere })
        : isStockList ? db.ingredient.count({ where: ingredientWhere })
          : isOrderList ? db.order.count({ where: orderWhere })
            : isPurchaseList ? db.purchase.count({ where: purchaseWhere })
              : isBooksList ? db.ledgerEntry.count({ where: ledgerWhere })
                : isUsersList && canManage ? db.user.count({ where: userWhere })
                  : Promise.resolve(0),
      isDashboard ? db.order.count({ where: { tenantId, status: { notIn: ["COMPLETED", "CANCELED"] } } }) : Promise.resolve(0),
      isDashboard || isBooksList ? db.ledgerEntry.aggregate({
        where: { tenantId, kind: { in: ["SALE", "REVERSAL"] }, createdAt: metricDateWhere },
        _sum: { amount: true },
      }) : Promise.resolve({ _sum: { amount: null } }),
      isDashboard || isBooksList ? db.ledgerEntry.aggregate({
        where: { tenantId, kind: "EXPENSE", createdAt: metricDateWhere },
        _sum: { amount: true },
      }) : Promise.resolve({ _sum: { amount: null } }),
    ]);
  const proofRecords = orders.length ? await db.order.findMany({
    where: { id: { in: orders.map((order) => order.id) }, transferProof: { not: null } },
    select: { id: true },
  }) : ordersWithProof;
  const proofOrderIds = new Set(proofRecords.map((order) => order.id));
  const saleTimes = orders.length ? await db.ledgerEntry.findMany({
    where: { tenantId, kind: "SALE", referenceId: { in: orders.map((order) => order.id) } },
    orderBy: { createdAt: "asc" },
    select: { referenceId: true, createdAt: true },
  }) : [];
  const paidAtByOrderId = new Map<string, Date>();
  for (const entry of saleTimes) {
    if (entry.referenceId && !paidAtByOrderId.has(entry.referenceId)) {
      paidAtByOrderId.set(entry.referenceId, entry.createdAt);
    }
  }
  const dashboardOrders = orders.map((order) => ({
    ...order,
    paidAt: order.paidAt ?? paidAtByOrderId.get(order.id) ?? null,
    hasTransferProof: proofOrderIds.has(order.id),
  }));

  return {
    success: true as const,
    tenantName: member.tenant.name,
    tenantCreatedAt: member.tenant.createdAt,
    userName: member.name,
    role: member.role,
    initialData: {
        ingredients,
        menuItems,
        orders: dashboardOrders,
        purchases: recentPurchases,
        ledgerEntries,
        users,
        monthSales: sales._sum.amount ?? 0,
        monthExpenses: expenses._sum.amount ?? 0,
        activeOrdersCount,
        listMeta: { total: listTotal, page, pageSize, search, statuses },
    },
  };
}
