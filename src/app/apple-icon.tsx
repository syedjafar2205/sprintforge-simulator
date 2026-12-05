import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#fadd7c",
          border: "14px solid #2b2a27",
          borderRadius: 36,
          color: "#2b2a27",
          fontSize: 78,
          fontWeight: 900,
          letterSpacing: "-0.04em",
        }}
      >
        RL
      </div>
    ),
    { ...size }
  );
}
