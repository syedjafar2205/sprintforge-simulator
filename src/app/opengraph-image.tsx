import { ImageResponse } from "next/og";

export const alt = "RoleLoop — Learn Java, Python & SQL Visually";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#eee9df",
          color: "#2b2a27",
          padding: "56px",
          border: "12px solid #2b2a27",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              backgroundColor: "#fadd7c",
              border: "4px solid #2b2a27",
              padding: "12px 24px",
              fontSize: 34,
              fontWeight: 900,
            }}
          >
            RoleLoop
          </div>
          <div
            style={{
              display: "flex",
              backgroundColor: "#c9f07a",
              border: "4px solid #2b2a27",
              padding: "10px 20px",
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            www.roleloop.in
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 900, lineHeight: 1.08 }}>
            Learn Java, Python &amp; SQL by Building Real Apps
          </div>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: "#4f4d46" }}>
            Step-by-step animations, live coding labs, mock interviews &amp; team sprints.
          </div>
        </div>

        <div style={{ display: "flex", gap: 18 }}>
          <div
            style={{
              display: "flex",
              backgroundColor: "#ffffff",
              border: "4px solid #2b2a27",
              padding: "12px 22px",
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            350+ Visual Lessons
          </div>
          <div
            style={{
              display: "flex",
              backgroundColor: "#7cdbe4",
              border: "4px solid #2b2a27",
              padding: "12px 22px",
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            Java, Python &amp; SQL Consoles
          </div>
          <div
            style={{
              display: "flex",
              backgroundColor: "#fa9387",
              border: "4px solid #2b2a27",
              padding: "12px 22px",
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            14-Role Team Projects
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
