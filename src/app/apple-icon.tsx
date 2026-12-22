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
        }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 256 256"
          width="180"
          height="180"
        >
          <rect width="256" height="256" fill="#fadd7c" />
          <g transform="translate(128 128) scale(1.06) translate(-128 -128)">
            <path
              d="M 80.9 114.49 A 14 14 0 0 1 53.98 106.78 A 77 77 0 0 1 182.45 73.55 L 189.52 66.48 L 201.94 112.85 L 155.58 100.42 L 162.65 93.35 A 49 49 0 0 0 80.9 114.49 Z"
              fill="#2b2a27"
            />
            <path
              d="M 175.1 141.51 A 14 14 0 0 1 202.02 149.22 A 77 77 0 0 1 73.55 182.45 L 66.48 189.52 L 54.06 143.15 L 100.42 155.58 L 93.35 162.65 A 49 49 0 0 0 175.1 141.51 Z"
              fill="#3554f5"
            />
            <circle cx="128" cy="128" r="19" fill="#2b2a27" />
          </g>
        </svg>
      </div>
    ),
    { ...size }
  );
}
