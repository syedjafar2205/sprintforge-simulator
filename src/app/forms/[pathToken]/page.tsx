import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HostedFormView } from "../../../components/workflows/HostedFormView";
import { issueWorkflowUiToken } from "../../../domain/workflows/public-ui-token";
import { lookupPublishedFormByPathToken } from "../../../repositories/workflow-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hosted Workflow Form — RoleLoop",
  description:
    "Submit input to trigger a published RoleLoop automated workflow.",
  robots: { index: false, follow: false },
};

export default async function PublicWorkflowFormPage({
  params,
}: {
  params: Promise<{ pathToken: string }>;
}) {
  const { pathToken } = await params;
  const loaded = await lookupPublishedFormByPathToken(pathToken);
  if (!loaded) {
    notFound();
  }

  const cfg = loaded.formNode.config ?? {};
  const fields =
    Array.isArray(cfg.formFields) && cfg.formFields.length > 0
      ? cfg.formFields
      : [
          { name: "name", label: "Full Name", type: "text" as const, required: true },
          { name: "email", label: "Email", type: "email" as const, required: true },
          { name: "message", label: "Details", type: "textarea" as const, required: true },
        ];

  const uiToken = issueWorkflowUiToken(pathToken, "hosted-form");

  return (
    <HostedFormView
      pathToken={pathToken}
      uiToken={uiToken}
      workflowName={loaded.workflow.name}
      formTitle={cfg.formTitle || loaded.workflow.name}
      formDescription={
        cfg.formDescription || "Fill in the fields below to trigger this automated workflow."
      }
      fields={fields}
    />
  );
}
