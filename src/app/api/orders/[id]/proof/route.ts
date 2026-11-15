import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

const proofPattern =
  /^data:(image\/jpeg|image\/png|image\/webp|application\/pdf);base64,([A-Za-z0-9+/]+={0,2})$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id || !session.user.tenantId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const member = await db.user.findFirst({
    where: { id: session.user.id, tenantId: session.user.tenantId, active: true },
    select: { id: true },
  });
  if (!member) return new Response("Unauthorized", { status: 401 });

  const { id } = await params;
  const order = await db.order.findFirst({
    where: { id, tenantId: session.user.tenantId },
    select: { transferProof: true },
  });
  if (!order?.transferProof) return new Response("Not found", { status: 404 });

  const match = proofPattern.exec(order.transferProof);
  if (!match) return new Response("Invalid proof", { status: 500 });

  return new Response(Buffer.from(match[2], "base64"), {
    headers: {
      "Content-Type": match[1],
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
