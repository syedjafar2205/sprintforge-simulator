import React from "react";
import { notFound } from "next/navigation";
import { LiveAgentChatView } from "../../../components/workflows/LiveAgentChatView";
import { lookupPublishedFormByPathToken } from "../../../repositories/workflow-store";

export const dynamic = "force-dynamic";

export default async function PublicWorkflowChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ pathToken: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { pathToken } = await params;
  const sp = await searchParams;
  const loaded = await lookupPublishedFormByPathToken(pathToken);
  if (!loaded) {
    notFound();
  }

  const isWhatsAppDefault =
    sp.mode === "whatsapp" || /whatsapp/i.test(loaded.workflow.name);

  return (
    <LiveAgentChatView
      pathToken={pathToken}
      workflowName={loaded.workflow.name}
      workflowDescription={loaded.workflow.description}
      defaultMode={isWhatsAppDefault ? "whatsapp" : "chatgpt"}
    />
  );
}
