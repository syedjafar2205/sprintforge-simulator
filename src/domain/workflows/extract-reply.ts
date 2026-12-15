export interface ExtractedAgentReply {
  replyText?: string;
  priority?: string;
  summary?: string;
  rawJson: string;
}

/** Extracts a clean human-readable message and metadata from workflow/AI node outputs. */
export function extractAgentReplyPayload(
  output: unknown,
  agentOutput: unknown
): ExtractedAgentReply {
  let replyText: string | undefined;
  let priority: string | undefined;
  let summary: string | undefined;

  const candidates = [agentOutput, output];
  for (const item of candidates) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const inner =
      obj.object && typeof obj.object === "object"
        ? (obj.object as Record<string, unknown>)
        : null;

    if (inner) {
      if (!priority && typeof inner.priority === "string") priority = inner.priority;
      if (!summary && typeof inner.summary === "string") summary = inner.summary;
      if (!replyText) {
        for (const k of ["reply", "answer", "response", "text", "agenda", "summary"] as const) {
          if (typeof inner[k] === "string" && (inner[k] as string).trim()) {
            replyText = (inner[k] as string).trim();
            break;
          }
        }
      }
    }

    if (!priority && typeof obj.priority === "string") priority = obj.priority;
    if (!summary && typeof obj.summary === "string") summary = obj.summary;
    if (!replyText) {
      for (const k of ["reply", "answer", "agentReply", "text", "summary"] as const) {
        if (typeof obj[k] === "string" && (obj[k] as string).trim()) {
          replyText = (obj[k] as string).trim();
          break;
        }
      }
    }
  }

  return {
    replyText,
    priority,
    summary,
    rawJson: JSON.stringify(agentOutput ?? output ?? {}, null, 2),
  };
}
