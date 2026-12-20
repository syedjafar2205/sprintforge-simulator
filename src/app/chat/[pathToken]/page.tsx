import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LiveAgentChatView } from "../../../components/workflows/LiveAgentChatView";
import { issueWorkflowUiToken } from "../../../domain/workflows/public-ui-token";
import { lookupPublishedFormByPathToken } from "../../../repositories/workflow-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live AI Agent Chat — RoleLoop",
  description:
    "Interactive published AI workflow chat endpoint hosted on RoleLoop.",
  robots: { index: false, follow: false },
};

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

  const uiToken = issueWorkflowUiToken(pathToken, "public-chat");

  return (
    <LiveAgentChatView
      pathToken={pathToken}
      uiToken={uiToken}
      workflowName={loaded.workflow.name}
      workflowDescription={loaded.workflow.description}
      defaultMode={isWhatsAppDefault ? "whatsapp" : "chatgpt"}
    />
  );
}
