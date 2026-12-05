import { ImageResponse } from "next/og";

export const alt = "RoleLoop Campus Recruiter Shortlist";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#232321",
          color: "#f8f5ee",
          padding: "56px",
          border: "12px solid #d8f878",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div
            style={{
              backgroundColor: "#d8f878",
              color: "#232321",
              padding: "10px 22px",
              fontSize: 28,
              fontWeight: 900,
              letterSpacing: "0.06em",
            }}
          >
            RoleLoop · Recruiter Portal
          </div>
          <div
            style={{
              display: "flex",
              backgroundColor: "#33322e",
              border: "3px solid #d8f878",
              padding: "10px 20px",
              fontSize: 24,
              fontWeight: 800,
            }}
          >
            {`COHORT ${code.toUpperCase()}`}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 64, fontWeight: 900, lineHeight: 1.08 }}>
            Verified Engineering Shortlist
          </div>
          <div style={{ fontSize: 32, fontWeight: 600, color: "#cfcbc0" }}>
            Inspect real student sprint deliverables, SQL/Python work, reliability metrics, and plagiarism-screened candidates.
          </div>
        </div>

        <div style={{ display: "flex", gap: 20, fontSize: 26, fontWeight: 800 }}>
          <div style={{ backgroundColor: "#fadd7c", color: "#232321", padding: "14px 24px" }}>
            Zero Unverified Resumes
          </div>
          <div style={{ backgroundColor: "#a7f3d0", color: "#232321", padding: "14px 24px" }}>
            &gt;=85% Copy-Screened
          </div>
        </div>
      </div>
    ),
    size
  );
}
