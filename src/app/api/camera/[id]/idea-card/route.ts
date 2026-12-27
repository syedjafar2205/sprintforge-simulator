import { NextResponse } from "next/server";
import { IdeaCardSchema } from "../../../../../domain/camera-types";
import {
  parseBoundedJson,
  readVerifiedSessionFromRequest,
  sanitizeText,
} from "../../../../../domain/security";
import {
  getVideoSubmissionById,
  upsertIdeaCard,
} from "../../../../../repositories/camera-store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = readVerifiedSessionFromRequest(request);
  if (!session || session.type !== "student") {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const sub = await getVideoSubmissionById(id);
  if (!sub || sub.status === "deleted") {
    return NextResponse.json({ error: "Recording not found" }, { status: 404 });
  }
  if (sub.userId !== session.id) {
    return NextResponse.json({ error: "You do not own this recording" }, { status: 403 });
  }

  const parsedReq = await parseBoundedJson<unknown>(request, 8_192);
  if (!parsedReq.ok) {
    return NextResponse.json({ error: parsedReq.error }, { status: parsedReq.status });
  }
  const parsed = IdeaCardSchema.safeParse(parsedReq.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please fill a title (3+ chars), problem (10+ chars), and solution (10+ chars)." },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const ideaCard = await upsertIdeaCard({
    submissionId: sub.id,
    userId: session.id,
    title: sanitizeText(input.title, 90),
    problem: sanitizeText(input.problem, 500),
    solution: sanitizeText(input.solution, 600),
    architectureNote: sanitizeText(input.architectureNote, 400),
    targetImpact: sanitizeText(input.targetImpact, 240),
    tags: Array.from(
      new Set(
        input.tags
          .map((t) => sanitizeText(t, 28).trim())
          .filter(Boolean)
      )
    ).slice(0, 6),
  });

  return NextResponse.json({ ok: true, ideaCard });
}
