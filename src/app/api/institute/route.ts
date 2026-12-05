import { NextResponse } from "next/server";
import { getInstituteDashboard } from "../../../repositories/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const institutionId = searchParams.get("institutionId") ?? "inst-vit";
  try {
    return NextResponse.json(getInstituteDashboard(institutionId));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Institution not found" },
      { status: 404 }
    );
  }
}
