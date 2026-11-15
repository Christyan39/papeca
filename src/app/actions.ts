"use server";

import { Prisma, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { convertUnit, normalizeUnit } from "@/lib/units";

type ActionResult = { success: true; message: string } | { success: false; error: string };

class ActionError extends Error {}
class InventoryError extends ActionError {}

async function getActor(roles?: UserRole[]) {
  const session = await auth();
  const userId = session?.user?.id;
  const tenantId = session?.user?.tenantId;
  if (!userId || !tenantId) throw new ActionError("Sesi tidak valid. Silakan masuk kembali.");

  const user = await db.user.findFirst({
    where: { id: userId, tenantId, active: true },
    select: { id: true, tenantId: true, role: true },
  });
  if (!user || (roles && !roles.includes(user.role))) {
    throw new ActionError("Anda tidak memiliki izin untuk tindakan ini.");
  }
  return user;
}

function failure(error: unknown): ActionResult {
  if (error instanceof ActionError) {
    return { success: false, error: error.message };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return { success: false, error: "Nama atau data tersebut sudah digunakan di tenant ini." };
  }
  console.error("Papeca action failed:", error);
  return { success: false, error: "Terjadi kesalahan. Silakan coba lagi." };
}

const registrationSchema = z.object({
  tenantName: z.string().trim().min(2).max(160),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(100),
});

export async function registerTenantAction(input: unknown): Promise<ActionResult> {
  try {
    const data = registrationSchema.parse(input);
    const email = data.email.toLowerCase();
    const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) return { success: false, error: "Email sudah terdaftar." };

    const baseSlug =
      data.tenantName
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 130) || "bisnis";
    const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;
    const passwordHash = await bcrypt.hash(data.password, 12);

    await db.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: { name: data.tenantName, slug },
      });
      await tx.user.create({
        data: {
          tenantId: tenant.id,
          name: data.name,
          email,
          passwordHash,
          role: "OWNER",
        },
      });
    });
    return { success: true, message: "Bisnis berhasil didaftarkan. Silakan masuk." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0]?.message ?? "Data pendaftaran tidak valid." };
    }
    return failure(error);
  }
}

const ingredientSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Nama bahan wajib diisi.").max(120),
  unit: z.string().trim().min(1, "Satuan wajib diisi.").max(30).transform(normalizeUnit),
  stock: z.coerce.number().finite().min(0),
  minStock: z.coerce.number().finite().min(0),
});

const saveIngredientInputSchema = z.union([
  ingredientSchema,
  z.array(ingredientSchema).min(1, "Minimal 1 bahan harus diisi."),
  z.object({
    ingredients: z.array(ingredientSchema).min(1, "Minimal 1 bahan harus diisi."),
  }),
]);

export async function saveIngredientAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await getActor(["OWNER", "MANAGER"]);
    const parsed = saveIngredientInputSchema.parse(input);
    const items = Array.isArray(parsed)
      ? parsed
      : "ingredients" in parsed
        ? parsed.ingredients
        : [parsed];

    const seenNames = new Set<string>();
    for (const item of items) {
      const lower = item.name.toLocaleLowerCase("id-ID");
      if (seenNames.has(lower)) {
        throw new ActionError(`Nama bahan tidak boleh duplikat: ${item.name}`);
      }
      seenNames.add(lower);
    }

    await db.$transaction(async (tx) => {
      for (const data of items) {
        if (data.id) {
          const existing = await tx.ingredient.findFirst({
            where: { id: data.id, tenantId: actor.tenantId },
            select: { stock: true, unit: true },
          });
          if (!existing) throw new ActionError("Bahan tidak ditemukan di tenant ini.");
          let previousStock: number;
          try {
            previousStock = convertUnit(existing.stock, existing.unit, data.unit);
            const recipes = await tx.recipeItem.findMany({
              where: { tenantId: actor.tenantId, ingredientId: data.id },
            });
            for (const recipe of recipes) {
              await tx.recipeItem.update({
                where: { id: recipe.id },
                data: { quantity: convertUnit(recipe.quantity, existing.unit, data.unit) },
              });
            }
          } catch {
            throw new ActionError("Satuan lama tidak dapat dikonversi. Pilih satuan dari kelompok yang sama.");
          }
          await tx.ingredient.update({
            where: { id: data.id },
            data: { name: data.name, unit: data.unit, stock: data.stock, minStock: data.minStock },
          });
          if (previousStock !== data.stock) {
            await tx.stockMovement.create({
              data: {
                tenantId: actor.tenantId,
                ingredientId: data.id,
                quantity: data.stock - previousStock,
                reason: "ADJUSTMENT",
                createdById: actor.id,
              },
            });
          }
        } else {
          const existingByName = await tx.ingredient.findFirst({
            where: { tenantId: actor.tenantId, name: data.name },
            select: { id: true, stock: true, unit: true },
          });
          if (existingByName) {
            let previousStock: number;
            try {
              previousStock = convertUnit(existingByName.stock, existingByName.unit, data.unit);
              const recipes = await tx.recipeItem.findMany({
                where: { tenantId: actor.tenantId, ingredientId: existingByName.id },
              });
              for (const recipe of recipes) {
                await tx.recipeItem.update({
                  where: { id: recipe.id },
                  data: { quantity: convertUnit(recipe.quantity, existingByName.unit, data.unit) },
                });
              }
            } catch {
              throw new ActionError(`Bahan "${data.name}" sudah ada dengan satuan berbeda yang tidak kompatibel.`);
            }
            await tx.ingredient.update({
              where: { id: existingByName.id },
              data: { unit: data.unit, stock: data.stock, minStock: data.minStock },
            });
            if (previousStock !== data.stock) {
              await tx.stockMovement.create({
                data: {
                  tenantId: actor.tenantId,
                  ingredientId: existingByName.id,
                  quantity: data.stock - previousStock,
                  reason: "ADJUSTMENT",
                  createdById: actor.id,
                },
              });
            }
          } else {
            const ingredient = await tx.ingredient.create({
              data: { ...data, tenantId: actor.tenantId, createdById: actor.id },
            });
            if (data.stock > 0) {
              await tx.stockMovement.create({
                data: {
                  tenantId: actor.tenantId,
                  ingredientId: ingredient.id,
                  quantity: data.stock,
                  reason: "INITIAL",
                  createdById: actor.id,
                },
              });
            }
          }
        }
      }
    });

    revalidatePath("/");
    const message = items.length > 1
      ? `${items.length} bahan berhasil disimpan.`
      : "Bahan berhasil disimpan.";
    return { success: true, message };
  } catch (error) {
    if (error instanceof z.ZodError) return { success: false, error: error.issues[0]?.message ?? "Data bahan tidak valid." };
    return failure(error);
  }
}

const menuSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(80),
  price: z.coerce.number().int().min(0),
  imageUrl: z.union([
    z.literal(""),
    z.string().trim().url().max(2048).refine((value) => /^https?:\/\//i.test(value), "URL gambar harus menggunakan HTTP atau HTTPS."),
  ]).optional().default(""),
  recipe: z.array(z.object({
    ingredientId: z.string().min(1),
    quantity: z.coerce.number().finite().positive(),
    unit: z.string().trim().min(1).max(30).transform(normalizeUnit),
  })).max(100),
});

export async function saveMenuAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await getActor(["OWNER", "MANAGER"]);
    const data = menuSchema.parse(input);
    if (new Set(data.recipe.map((item) => item.ingredientId)).size !== data.recipe.length) {
      return { success: false, error: "Bahan resep tidak boleh dipilih lebih dari sekali." };
    }
    const ingredients = await db.ingredient.findMany({
      where: { tenantId: actor.tenantId, id: { in: data.recipe.map((item) => item.ingredientId) } },
      select: { id: true, unit: true },
    });
    if (ingredients.length !== data.recipe.length) {
      return { success: false, error: "Salah satu bahan resep bukan milik tenant ini." };
    }
    const ingredientsById = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]));
    let recipeQuantities: number[];
    try {
      recipeQuantities = data.recipe.map((item) =>
        convertUnit(item.quantity, item.unit, ingredientsById.get(item.ingredientId)!.unit),
      );
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : "Satuan resep tidak valid." };
    }

    await db.$transaction(async (tx) => {
      let menuId = data.id;
      if (menuId) {
        const updated = await tx.menuItem.updateMany({
          where: { id: menuId, tenantId: actor.tenantId },
          data: { name: data.name, category: data.category, price: data.price, imageUrl: data.imageUrl || null },
        });
        if (!updated.count) throw new ActionError("Menu tidak ditemukan di tenant ini.");
        await tx.recipeItem.deleteMany({ where: { tenantId: actor.tenantId, menuItemId: menuId } });
      } else {
        const item = await tx.menuItem.create({
          data: {
            tenantId: actor.tenantId,
            name: data.name,
            category: data.category,
            price: data.price,
            imageUrl: data.imageUrl || null,
            createdById: actor.id,
          },
        });
        menuId = item.id;
      }
      if (data.recipe.length) {
        await tx.recipeItem.createMany({
          data: data.recipe.map((item, index) => ({
            tenantId: actor.tenantId,
            menuItemId: menuId!,
            ingredientId: item.ingredientId,
            quantity: recipeQuantities[index],
          })),
        });
      }
    });
    revalidatePath("/");
    return { success: true, message: "Menu dan resep berhasil disimpan." };
  } catch (error) {
    if (error instanceof z.ZodError) return { success: false, error: error.issues[0]?.message ?? "Data menu tidak valid." };
    return failure(error);
  }
}

export async function toggleMenuAction(id: string): Promise<ActionResult> {
  try {
    const actor = await getActor(["OWNER", "MANAGER"]);
    const menu = await db.menuItem.findFirst({ where: { id, tenantId: actor.tenantId } });
    if (!menu) throw new ActionError("Menu tidak ditemukan di tenant ini.");
    await db.menuItem.update({ where: { id: menu.id }, data: { active: !menu.active } });
    revalidatePath("/");
    return { success: true, message: "Status menu diperbarui." };
  } catch (error) {
    return failure(error);
  }
}

const purchaseSchema = z.object({
  supplier: z.string().trim().max(160).optional(),
  note: z.string().trim().max(500).optional(),
  lines: z.array(z.object({
    purchaseType: z.enum(["STOCK", "NON_STOCK"]),
    name: z.string().trim().min(1).max(120),
    ingredientId: z.string().optional(),
    quantity: z.coerce.number().finite().positive(),
    unit: z.string().trim().min(1).max(30).transform(normalizeUnit),
    newIngredient: z.object({
      unit: z.string().trim().min(1).max(30).transform(normalizeUnit),
      minStock: z.coerce.number().finite().min(0),
    }).optional(),
    lineTotal: z.coerce.number().int().min(0),
  }).superRefine((line, context) => {
    if (line.purchaseType === "STOCK") {
      if (Boolean(line.ingredientId) === Boolean(line.newIngredient)) {
        context.addIssue({
          code: "custom",
          message: "Pilih bahan stok atau isi data bahan baru.",
          path: ["ingredientId"],
        });
      }
    } else if (line.ingredientId || line.newIngredient) {
      context.addIssue({
        code: "custom",
        message: "Pembelian non-stok tidak boleh terhubung ke bahan stok.",
        path: ["purchaseType"],
      });
    }
  })).min(1).max(100),
});

export async function recordPurchaseAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await getActor(["OWNER", "MANAGER"]);
    const data = purchaseSchema.parse(input);
    const trackedIds = data.lines
      .filter((line) => line.purchaseType === "STOCK")
      .map((line) => line.ingredientId)
      .filter((id): id is string => Boolean(id));
    const found = await db.ingredient.findMany({
      where: { tenantId: actor.tenantId, id: { in: trackedIds } },
      select: { id: true, name: true, unit: true },
    });
    if (found.length !== new Set(trackedIds).size) {
      return { success: false, error: "Bahan pembelian bukan milik tenant ini." };
    }
    const foundById = new Map(found.map((item) => [item.id, item]));
    const total = data.lines.reduce((sum, line) => sum + line.lineTotal, 0);
    if (!Number.isSafeInteger(total)) return { success: false, error: "Total pembelian terlalu besar." };

    await db.$transaction(async (tx) => {
      const resolvedLines: {
        line: (typeof data.lines)[number];
        ingredient: { id: string; name: string; unit: string } | null;
        stockQuantity: number;
      }[] = [];

      for (const line of data.lines) {
        if (line.purchaseType !== "STOCK") {
          resolvedLines.push({ line, ingredient: null, stockQuantity: 0 });
          continue;
        }

        const ingredient = line.newIngredient
          ? await tx.ingredient.create({
              data: {
                tenantId: actor.tenantId,
                name: line.name,
                unit: line.newIngredient.unit,
                stock: 0,
                minStock: line.newIngredient.minStock,
                createdById: actor.id,
              },
              select: { id: true, name: true, unit: true },
            })
          : foundById.get(line.ingredientId!)!;
        let stockQuantity: number;
        try {
          stockQuantity = convertUnit(line.quantity, line.unit, ingredient.unit);
        } catch (error) {
          throw new ActionError(error instanceof Error ? error.message : "Satuan pembelian tidak valid.");
        }
        resolvedLines.push({ line, ingredient, stockQuantity });
      }

      const purchase = await tx.purchase.create({
        data: {
          tenantId: actor.tenantId,
          supplier: data.supplier || null,
          note: data.note || null,
          total,
          createdById: actor.id,
          lines: {
            create: resolvedLines.map(({ line, ingredient }) => ({
              name: ingredient?.name ?? line.name,
              ingredient: ingredient ? { connect: { id: ingredient.id } } : undefined,
              quantity: line.quantity,
              unit: line.unit,
              unitPrice: Math.round(line.lineTotal / line.quantity),
              lineTotal: line.lineTotal,
              stockTracked: Boolean(ingredient),
            })),
          },
        },
      });
      for (const { ingredient, stockQuantity } of resolvedLines) {
        if (!ingredient) continue;
        const updated = await tx.ingredient.updateMany({
          where: { id: ingredient.id, tenantId: actor.tenantId },
          data: { stock: { increment: stockQuantity } },
        });
        if (updated.count !== 1) throw new ActionError("Bahan pembelian tidak ditemukan di tenant ini.");
        await tx.stockMovement.create({
          data: {
            tenantId: actor.tenantId,
            ingredientId: ingredient.id,
            quantity: stockQuantity,
            reason: "PURCHASE",
            referenceId: purchase.id,
            createdById: actor.id,
          },
        });
      }
      await tx.ledgerEntry.create({
        data: {
          tenantId: actor.tenantId,
          kind: "EXPENSE",
          description: `Pembelian${data.supplier ? ` - ${data.supplier}` : ""}`,
          amount: total,
          referenceId: purchase.id,
          createdById: actor.id,
        },
      });
    });
    revalidatePath("/");
    return {
      success: true,
      message: data.lines.some((line) => line.purchaseType === "STOCK")
        ? "Pembelian dicatat dan stok bahan berhasil diperbarui."
        : "Pembelian non-stok berhasil dicatat.",
    };
  } catch (error) {
    if (error instanceof z.ZodError) return { success: false, error: error.issues[0]?.message ?? "Data pembelian tidak valid." };
    return failure(error);
  }
}

const orderSchema = z.object({
  customer: z.string().trim().max(120).optional().default(""),
  customerAddress: z.string().trim().max(500).optional().default(""),
  customerPhone: z.string().trim().max(30).optional().default(""),
  description: z.string().trim().max(500).optional().default(""),
  pickedUp: z.boolean().default(false),
  paid: z.boolean().default(false),
  directSale: z.boolean().default(false),
  transferProof: z
    .string()
    .max(1_500_000, "Ukuran bukti transfer terlalu besar.")
    .optional()
    .default("")
    .refine(
      (value) =>
        !value ||
        /^data:(image\/jpeg|image\/png|image\/webp|application\/pdf);base64,[A-Za-z0-9+/]+={0,2}$/.test(value),
      "Bukti transfer harus berupa gambar JPG, PNG, WebP, atau PDF.",
    ),
  lines: z.array(z.object({ menuItemId: z.string().min(1), quantity: z.coerce.number().int().min(1).max(999) })).min(1).max(100),
}).superRefine((data, ctx) => {
    if (!data.directSale && data.customer.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customer"],
        message: "Nama pelanggan wajib diisi.",
      });
    }
    if (!data.directSale && data.customerPhone.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customerPhone"],
        message: "Nomor telepon minimal 8 karakter.",
      });
    }
    if (!data.directSale && !data.pickedUp && data.customerAddress.length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customerAddress"],
        message: "Alamat pengiriman wajib diisi.",
      });
    }
});

export async function createOrderAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await getActor();
    const data = orderSchema.parse(input);
    const proofBase64 = data.transferProof
      ? data.transferProof.slice(data.transferProof.indexOf(",") + 1)
      : "";
    if (proofBase64 && Buffer.from(proofBase64, "base64").byteLength > 1_000_000) {
      throw new ActionError("Ukuran bukti transfer maksimal 1 MB.");
    }
    const requested = new Map<string, number>();
    for (const line of data.lines) requested.set(line.menuItemId, (requested.get(line.menuItemId) ?? 0) + line.quantity);

    await db.$transaction(async (tx) => {
      const menus = await tx.menuItem.findMany({
        where: { tenantId: actor.tenantId, active: true, id: { in: [...requested.keys()] } },
        include: { recipe: { include: { ingredient: true } } },
      });
      if (menus.length !== requested.size) {
        throw new ActionError("Salah satu menu tidak aktif atau bukan milik tenant ini.");
      }
      const total = menus.reduce((sum, menu) => sum + menu.price * requested.get(menu.id)!, 0);
      if (!Number.isSafeInteger(total)) throw new ActionError("Total pesanan terlalu besar.");
      const counter = await tx.tenant.update({
        where: { id: actor.tenantId },
        data: { nextOrderNumber: { increment: 1 } },
        select: { nextOrderNumber: true },
      });
      const order = await tx.order.create({
        data: {
          tenantId: actor.tenantId,
          number: counter.nextOrderNumber - 1,
          customer: data.directSale ? null : data.customer,
          customerAddress: data.directSale || data.pickedUp ? null : data.customerAddress,
          customerPhone: data.directSale ? null : data.customerPhone,
          description: data.directSale ? "Penjualan langsung" : data.description || null,
          transferProof: data.transferProof || null,
          status: data.directSale ? "COMPLETED" : data.paid ? "PAID" : "RECEIVED",
          paidAt: data.directSale || data.paid ? new Date() : null,
          pickedUp: data.directSale || data.pickedUp,
          total,
          createdById: actor.id,
          lines: {
            create: menus.map((menu) => ({
              menuItemId: menu.id,
              name: menu.name,
              quantity: requested.get(menu.id)!,
              unitPrice: menu.price,
            })),
          },
        },
      });

      const usage = new Map<string, { quantity: number; name: string; unit: string }>();
      for (const menu of menus) {
        for (const part of menu.recipe) {
          const current = usage.get(part.ingredientId);
          usage.set(part.ingredientId, {
            quantity: (current?.quantity ?? 0) + part.quantity * requested.get(menu.id)!,
            name: part.ingredient.name,
            unit: part.ingredient.unit,
          });
        }
      }
      for (const [ingredientId, part] of usage) {
        const stock = await tx.ingredient.updateMany({
          where: { id: ingredientId, tenantId: actor.tenantId, stock: { gte: part.quantity } },
          data: { stock: { decrement: part.quantity } },
        });
        if (stock.count !== 1) {
          throw new InventoryError(`Stok ${part.name} tidak mencukupi. Pesanan tidak dibuat.`);
        }
        await tx.stockMovement.create({
          data: {
            tenantId: actor.tenantId,
            ingredientId,
            quantity: -part.quantity,
            reason: "ORDER",
            referenceId: order.id,
            createdById: actor.id,
          },
        });
      }
      if (usage.size) {
        await tx.orderIngredient.createMany({
          data: [...usage.entries()].map(([ingredientId, part]) => ({
            tenantId: actor.tenantId,
            orderId: order.id,
            ingredientId,
            name: part.name,
            unit: part.unit,
            quantity: part.quantity,
          })),
        });
      }
      if (data.directSale || data.paid) {
        await tx.ledgerEntry.create({
          data: {
            tenantId: actor.tenantId,
            kind: "SALE",
            description: `${data.directSale ? "Penjualan langsung" : "Penjualan pesanan"} #${String(order.number).padStart(4, "0")}`,
            amount: total,
            referenceId: order.id,
            createdById: actor.id,
          },
        });
      }
    });
    revalidatePath("/");
    return {
      success: true,
      message: data.directSale
        ? "Penjualan langsung dicatat, pembayaran terdaftar, dan stok resep telah dikurangi."
        : data.paid
        ? "Pesanan dibayar dan stok resep telah dikurangi."
        : "Pesanan diterima dan stok resep telah dikurangi.",
    };
  } catch (error) {
    if (error instanceof z.ZodError) return { success: false, error: error.issues[0]?.message ?? "Data pesanan tidak valid." };
    return failure(error);
  }
}

const orderTransitions: Record<string, string> = {
  RECEIVED: "PAID",
  PAID: "PREPARING",
  PREPARING: "SHIPPED",
  SHIPPED: "COMPLETED",
};

export async function updateOrderStatusAction(orderId: string, nextStatus: string): Promise<ActionResult> {
  try {
    const actor = await getActor();
    if (nextStatus === "CANCELED" && actor.role === "CASHIER") {
      return { success: false, error: "Hanya owner atau manager yang dapat membatalkan pesanan." };
    }
    await db.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, tenantId: actor.tenantId },
        include: { lines: true, ingredients: true },
      });
      if (!order) throw new ActionError("Pesanan tidak ditemukan di tenant ini.");
      if (nextStatus === "CANCELED") {
        if (order.status === "COMPLETED" || order.status === "CANCELED") {
          throw new ActionError("Pesanan selesai atau dibatalkan tidak dapat dibatalkan lagi.");
        }
        if (order.stockDeducted) {
          for (const part of order.ingredients) {
            if (!part.ingredientId) continue;
            const ingredient = await tx.ingredient.findFirst({
              where: { id: part.ingredientId, tenantId: actor.tenantId },
              select: { unit: true },
            });
            if (!ingredient) continue;
            const restoredQuantity = convertUnit(part.quantity, part.unit, ingredient.unit);
            await tx.ingredient.updateMany({
              where: { id: part.ingredientId, tenantId: actor.tenantId },
              data: { stock: { increment: restoredQuantity } },
            });
            await tx.stockMovement.create({
              data: {
                tenantId: actor.tenantId,
                ingredientId: part.ingredientId,
                quantity: restoredQuantity,
                reason: "ORDER_REVERSAL",
                referenceId: order.id,
                createdById: actor.id,
              },
            });
          }
        }
        await tx.order.update({ where: { id: order.id }, data: { status: "CANCELED", stockDeducted: false } });
        if (order.status === "PAID" || order.status === "PREPARING" || order.status === "SHIPPED") {
          await tx.ledgerEntry.create({
            data: {
              tenantId: actor.tenantId,
              kind: "REVERSAL",
              description: `Pembatalan pesanan #${order.number}`,
              amount: -order.total,
              referenceId: order.id,
              createdById: actor.id,
            },
          });
        }
        return;
      }
      if (orderTransitions[order.status] !== nextStatus) {
        throw new ActionError("Status pesanan hanya dapat dilanjutkan satu tahap.");
      }
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: nextStatus as "PAID" | "PREPARING" | "SHIPPED" | "COMPLETED",
          ...(nextStatus === "PAID" ? { paidAt: new Date() } : {}),
        },
      });
      if (nextStatus === "PAID") {
        await tx.ledgerEntry.create({
          data: {
            tenantId: actor.tenantId,
            kind: "SALE",
            description: `Penjualan pesanan #${order.number}`,
            amount: order.total,
            referenceId: order.id,
            createdById: actor.id,
          },
        });
      }
    });
    revalidatePath("/");
    return { success: true, message: "Status pesanan diperbarui." };
  } catch (error) {
    return failure(error);
  }
}

const userSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(100),
  role: z.enum(["MANAGER", "CASHIER"]),
});

export async function createUserAction(input: unknown): Promise<ActionResult> {
  try {
    const actor = await getActor(["OWNER"]);
    const data = userSchema.parse(input);
    await db.user.create({
      data: {
        tenantId: actor.tenantId,
        name: data.name,
        email: data.email.toLowerCase(),
        passwordHash: await bcrypt.hash(data.password, 12),
        role: data.role,
        createdById: actor.id,
      },
    });
    revalidatePath("/");
    return { success: true, message: "Pengguna berhasil ditambahkan." };
  } catch (error) {
    if (error instanceof z.ZodError) return { success: false, error: error.issues[0]?.message ?? "Data pengguna tidak valid." };
    return failure(error);
  }
}

export async function setUserActiveAction(userId: string, active: boolean): Promise<ActionResult> {
  try {
    const actor = await getActor(["OWNER"]);
    if (userId === actor.id) return { success: false, error: "Akun Anda sendiri tidak dapat dinonaktifkan." };
    const result = await db.user.updateMany({
      where: { id: userId, tenantId: actor.tenantId, role: { not: "OWNER" } },
      data: { active },
    });
    if (!result.count) throw new ActionError("Pengguna tidak ditemukan di tenant ini.");
    revalidatePath("/");
    return { success: true, message: active ? "Pengguna diaktifkan." : "Pengguna dinonaktifkan." };
  } catch (error) {
    return failure(error);
  }
}
