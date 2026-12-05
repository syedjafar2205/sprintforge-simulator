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
          borderRadius: 36,
        }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 256 256"
          width="180"
          height="180"
        >
          <rect
            x="14"
            y="14"
            width="228"
            height="228"
            rx="48"
            fill="#fadd7c"
            stroke="#2b2a27"
            strokeWidth="18"
          />
          <path
            d="M 68 122 A 62 62 0 0 1 174 82"
            fill="none"
            stroke="#2b2a27"
            strokeWidth="26"
            strokeLinecap="round"
          />
          <path d="M 192 64 L 192 114 L 146 98 Z" fill="#2b2a27" />
          <path
            d="M 188 134 A 62 62 0 0 1 82 174"
            fill="none"
            stroke="#3554f5"
            strokeWidth="26"
            strokeLinecap="round"
          />
          <path d="M 64 192 L 64 142 L 110 158 Z" fill="#3554f5" />
          <circle cx="128" cy="128" r="16" fill="#2b2a27" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
