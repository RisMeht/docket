import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { createFamilyLink, getFamily, removeFamily, updateFamily } from "@/lib/family";

const shape = async (userId: string, request: Request) => {
  const f = await getFamily(userId);
  return { family: f && { url: `${new URL(request.url).origin}/family/${userId}.${f.key}`, emails: f.emails, digest: f.digest, opens: f.opens ?? [] } };
};

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    return NextResponse.json(await shape(user.id, request));
  } catch (err) {
    return handleApiError(err);
  }
}

/** Creates the link, or replaces it (the old one stops working). */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    await createFamilyLink(user.id);
    return NextResponse.json(await shape(user.id, request));
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = z.object({ emails: z.array(z.string().email().max(200)).max(5).optional(), digest: z.boolean().optional() });

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    await updateFamily(user.id, patchSchema.parse(await request.json()));
    return NextResponse.json(await shape(user.id, request));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    await removeFamily(user.id);
    return NextResponse.json(await shape(user.id, request));
  } catch (err) {
    return handleApiError(err);
  }
}
