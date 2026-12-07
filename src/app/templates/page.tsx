import { redirect } from "next/navigation";

export default function TemplatesRemovedRedirectPage() {
  redirect("/workspace");
}
