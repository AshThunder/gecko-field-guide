import { ImageResponse } from "next/og";

export const alt =
  "The Gecko Field Guide: A living naturalist's atlas of Solana's long tail";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: "#F7F3E8",
          padding: "28px",
          color: "#132A1E",
          fontFamily: "Georgia, serif",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#FDFBF5",
            border: "2px solid #C7BEA8",
            padding: "42px 48px",
            position: "relative",
          }}
        >
          {/* Inner Offset Copperplate Rule */}
          <div
            style={{
              position: "absolute",
              top: 8,
              left: 8,
              right: 8,
              bottom: 8,
              border: "1px solid #DDD5C3",
              display: "flex",
            }}
          />

          {/* Top Masthead Line */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: "1px solid #C7BEA8",
              paddingBottom: "18px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <svg
                width="42"
                height="42"
                viewBox="0 0 64 64"
                xmlns="http://www.w3.org/2000/svg"
              >
                <circle cx="32" cy="32" r="30" fill="#1B6B4A" />
                <circle
                  cx="32"
                  cy="32"
                  r="25.5"
                  fill="none"
                  stroke="#F7F3E8"
                  strokeWidth="1.4"
                />
                <path
                  d="M32 14 C42 19 46.5 30 43.5 40 C40.5 48 36 51 32 51 C28 51 23.5 48 20.5 40 C17.5 30 22 19 32 14 Z"
                  fill="none"
                  stroke="#F7F3E8"
                  strokeWidth="2.2"
                />
                <path
                  d="M32 16 L32 52 M32 24 L24.5 29 M32 24 L39.5 29 M32 33 L23 38 M32 33 L41 38"
                  fill="none"
                  stroke="#F7F3E8"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span
                  style={{
                    fontSize: "14px",
                    letterSpacing: "0.18em",
                    textTransform: "uppercase",
                    color: "#4E6155",
                    fontFamily: "monospace",
                  }}
                >
                  THE GECKO FIELD GUIDE | VOL. IV | SOLANA LONG-TAIL ATLAS
                </span>
              </div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                backgroundColor: "#E4EFE8",
                border: "1px solid #1B6B4A",
                borderRadius: "999px",
                padding: "6px 16px",
                fontSize: "14px",
                color: "#145339",
                fontFamily: "monospace",
              }}
            >
              COINGECKO LIVE TELEMETRY
            </div>
          </div>

          {/* Middle 2-Column Editorial Spread */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "40px",
              flex: 1,
              paddingTop: "24px",
              paddingBottom: "24px",
            }}
          >
            {/* Left Editorial Title Column */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                width: "680px",
                gap: "20px",
              }}
            >
              <div
                style={{
                  fontSize: "58px",
                  lineHeight: 1.06,
                  fontWeight: 700,
                  color: "#132A1E",
                  letterSpacing: "-0.015em",
                }}
              >
                A living naturalist&apos;s atlas of Solana&apos;s long tail.
              </div>
              <div
                style={{
                  fontSize: "22px",
                  lineHeight: 1.45,
                  color: "#3A5044",
                  fontFamily: "sans-serif",
                }}
              >
                Live empirical dispatches on Paper Canopy liquidity, narrative biome
                migration, public SOL treasuries, and copperplate token anatomy.
              </div>

              {/* Taxonomy Species Row */}
              <div style={{ display: "flex", gap: "12px", marginTop: "6px" }}>
                <div
                  style={{
                    display: "flex",
                    backgroundColor: "#E4EFE8",
                    color: "#145339",
                    border: "1px solid #1B6B4A",
                    borderRadius: "999px",
                    padding: "6px 14px",
                    fontSize: "15px",
                    fontFamily: "sans-serif",
                  }}
                >
                  Old-Growth Oak
                </div>
                <div
                  style={{
                    display: "flex",
                    backgroundColor: "#F5EBD6",
                    color: "#734B10",
                    border: "1px solid #9E6B1E",
                    borderRadius: "999px",
                    padding: "6px 14px",
                    fontSize: "15px",
                    fontFamily: "sans-serif",
                  }}
                >
                  Golden Finch RWA
                </div>
                <div
                  style={{
                    display: "flex",
                    backgroundColor: "#F7ECE8",
                    color: "#8E3529",
                    border: "1px dashed #B83227",
                    borderRadius: "999px",
                    padding: "6px 14px",
                    fontSize: "15px",
                    fontFamily: "sans-serif",
                  }}
                >
                  Glass Orchid
                </div>
                <div
                  style={{
                    display: "flex",
                    backgroundColor: "#E3EEF0",
                    color: "#224B54",
                    border: "1px solid #2E5D66",
                    borderRadius: "999px",
                    padding: "6px 14px",
                    fontSize: "15px",
                    fontFamily: "sans-serif",
                  }}
                >
                  Sunburst Butterfly
                </div>
              </div>
            </div>

            {/* Right Copperplate Botanical Specimen Plate */}
            <div
              style={{
                width: "310px",
                height: "330px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "space-between",
                backgroundColor: "#F7F3E8",
                border: "1.5px solid #C7BEA8",
                padding: "16px",
              }}
            >
              <div
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "12px",
                  fontFamily: "monospace",
                  color: "#4E6155",
                }}
              >
                <span>PLATE IV.01</span>
                <span style={{ color: "#1B6B4A" }}>QUERCUS LIQUIDA</span>
              </div>
              <svg
                width="220"
                height="220"
                viewBox="0 0 240 240"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Soil Datum */}
                <line
                  x1="26"
                  y1="164"
                  x2="214"
                  y2="164"
                  stroke="#6B786D"
                  strokeWidth="1.2"
                  strokeDasharray="6 4"
                />
                {/* Oak Canopy Clusters */}
                <circle cx="120" cy="72" r="46" fill="#E4EFE8" stroke="#132A1E" strokeWidth="1.6" />
                <circle cx="84" cy="92" r="30" fill="#E4EFE8" stroke="#132A1E" strokeWidth="1.4" />
                <circle cx="156" cy="92" r="30" fill="#E4EFE8" stroke="#132A1E" strokeWidth="1.4" />
                <circle cx="120" cy="54" r="24" fill="#FDFBF5" stroke="#1B6B4A" strokeWidth="1.1" />
                {/* Trunk & Branches */}
                <path
                  d="M111 164 C112 138 113 118 112 100 L88 84 M129 164 C128 138 127 118 128 100 L152 84 M120 164 L120 64"
                  fill="none"
                  stroke="#132A1E"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {/* Deep Liquidity Roots */}
                <path
                  d="M120 164 L120 220 M115 164 C104 184 82 196 62 208 M125 164 C136 184 158 196 178 208 M117 164 C108 192 98 206 90 222 M123 164 C132 192 142 206 150 222"
                  fill="none"
                  stroke="#132A1E"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                {/* Gilded Acorns */}
                <circle cx="94" cy="78" r="4.5" fill="#9E6B1E" />
                <circle cx="146" cy="78" r="4.5" fill="#9E6B1E" />
                <circle cx="120" cy="46" r="4.5" fill="#9E6B1E" />
                {/* Concentric Age Rings Medallion */}
                <circle cx="192" cy="196" r="20" fill="#FDFBF5" stroke="#132A1E" strokeWidth="1.3" />
                <circle cx="192" cy="196" r="14" fill="none" stroke="#9E6B1E" strokeWidth="1.1" />
                <circle cx="192" cy="196" r="8" fill="none" stroke="#1B6B4A" strokeWidth="1" />
                <circle cx="192" cy="196" r="3" fill="#132A1E" />
              </svg>
              <div
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  borderTop: "1px solid #DDD5C3",
                  paddingTop: "8px",
                  fontSize: "12px",
                  fontFamily: "monospace",
                  color: "#3A5044",
                }}
              >
                <span>CANOPY: FDV</span>
                <span>ROOTS: LIQUIDITY</span>
              </div>
            </div>
          </div>

          {/* Bottom Attribution Strip */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderTop: "1px solid #C7BEA8",
              paddingTop: "16px",
              fontSize: "14px",
              fontFamily: "monospace",
              color: "#4E6155",
            }}
          >
            <span>
              LIVE DATA BY COINGECKO API | GECKOTERMINAL | HELIUS | JUPITER
            </span>
            <span style={{ color: "#1B6B4A", fontWeight: 700 }}>
              gecko-field-guide.vercel.app
            </span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
