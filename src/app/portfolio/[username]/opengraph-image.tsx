import { ImageResponse } from "next/og";
import {
  getPortfolioByUsername,
  hydratePortfolioByUsernameFromPostgres,
} from "../../../repositories/store";

export const alt = "RoleLoop Verified Engineering Portfolio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  await hydratePortfolioByUsernameFromPostgres(username);
  const portfolio = getPortfolioByUsername(username);
  const displayName = portfolio?.user.name ?? `@${username}`;
  const college = portfolio?.user.college ?? "RoleLoop Engineering Cohort";
  const reliability = portfolio ? `${portfolio.reliabilityScore}%` : "Verified";
  const roles = portfolio ? `${portfolio.rolesCoveredCount}/14 Roles` : "14-Role SDLC";
  const hash = portfolio?.verificationHash ?? "ROLELOOP-PROOF";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#f8f5ee",
          color: "#232321",
          padding: "56px",
          border: "12px solid #232321",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div
            style={{
              backgroundColor: "#d8f878",
              border: "4px solid #232321",
              padding: "10px 22px",
              fontSize: 28,
              fontWeight: 900,
              letterSpacing: "0.06em",
            }}
          >
            RoleLoop · Verified Transcript
          </div>
          <div
            style={{
              backgroundColor: "#fadd7c",
              border: "4px solid #232321",
              padding: "10px 20px",
              fontSize: 24,
              fontWeight: 800,
            }}
          >
            {hash}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 68, fontWeight: 900, lineHeight: 1.05 }}>
            {displayName}
          </div>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: "#4f4d46" }}>
            {`@${username} · ${college}`}
          </div>
        </div>

        <div style={{ display: "flex", gap: 24 }}>
          <div
            style={{
              backgroundColor: "#ffffff",
              border: "4px solid #232321",
              padding: "18px 28px",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <span style={{ fontSize: 20, fontWeight: 700, color: "#6b665c" }}>
              RELIABILITY
            </span>
            <span style={{ fontSize: 40, fontWeight: 900 }}>{reliability}</span>
          </div>
          <div
            style={{
              backgroundColor: "#ffffff",
              border: "4px solid #232321",
              padding: "18px 28px",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <span style={{ fontSize: 20, fontWeight: 700, color: "#6b665c" }}>
              COVERAGE
            </span>
            <span style={{ fontSize: 40, fontWeight: 900 }}>{roles}</span>
          </div>
          <div
            style={{
              backgroundColor: "#232321",
              color: "#f8f5ee",
              padding: "18px 28px",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <span style={{ fontSize: 20, fontWeight: 700, color: "#d8f878" }}>
              PROOF-OF-WORK
            </span>
            <span style={{ fontSize: 34, fontWeight: 900 }}>Code · SQL · PRs</span>
          </div>
        </div>
      </div>
    ),
    size
  );
}
