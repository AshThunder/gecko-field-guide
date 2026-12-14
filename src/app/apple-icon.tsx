import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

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
          backgroundColor: "#F7F3E8",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 10,
            left: 10,
            right: 10,
            bottom: 10,
            border: "2px solid #C7BEA8",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg
            width="136"
            height="136"
            viewBox="0 0 64 64"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="32" cy="32" r="30" fill="#1B6B4A" />
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke="#F7F3E8"
              strokeWidth="1.3"
              strokeOpacity="0.8"
            />
            <circle
              cx="32"
              cy="32"
              r="22.8"
              fill="none"
              stroke="#D7B26D"
              strokeWidth="0.9"
              strokeOpacity="0.7"
            />
            <path
              d="M32 13 C42.5 18.5 47.5 29.5 44.5 40.5 C41.5 48.5 36.2 51.5 32 51.5 C27.8 51.5 22.5 48.5 19.5 40.5 C16.5 29.5 21.5 18.5 32 13 Z"
              fill="none"
              stroke="#F7F3E8"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path
              d="M32 15.5 L32 53"
              fill="none"
              stroke="#F7F3E8"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M32 23 L24.5 28.5 M32 23 L39.5 28.5 M32 32 L22.5 37.5 M32 32 L41.5 37.5 M32 41 L25.5 45.2 M32 41 L38.5 45.2"
              fill="none"
              stroke="#F7F3E8"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <circle cx="32" cy="19.5" r="2.2" fill="#F7F3E8" />
          </svg>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
