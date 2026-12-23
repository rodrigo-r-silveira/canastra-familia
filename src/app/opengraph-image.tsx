import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Canastra da Família Silveira — Placar ao Vivo & Hall da Fama";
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
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background:
            "linear-gradient(135deg, #014A24 0%, #012E16 65%, #000000 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
          border: "12px solid #F59E0B",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              padding: "10px 22px",
              borderRadius: "999px",
              background: "rgba(245, 158, 11, 0.18)",
              border: "2px solid rgba(245, 158, 11, 0.5)",
              color: "#FCD34D",
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            ♠ ♥ ♦ ♣ TORNEIO OFICIAL
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "76px",
              height: "76px",
              borderRadius: "20px",
              background: "#FF0513",
              fontSize: 44,
              fontWeight: 800,
              color: "#FFFFFF",
            }}
          >
            ♠
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: 66,
              fontWeight: 800,
              lineHeight: 1.08,
              color: "#FFFFFF",
            }}
          >
            Canastra da Família Silveira
          </div>
          <div
            style={{
              fontSize: 30,
              color: "#D1FAE5",
              lineHeight: 1.35,
            }}
          >
            Placar ao vivo, ranking da edição e Hall da Fama histórico (2005–Atual)
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "24px",
            fontSize: 22,
            color: "#FCD34D",
            fontWeight: 700,
          }}
        >
          <span>● Placar em Tempo Real</span>
          <span>● Análise de Trios 3×3</span>
          <span>● Hall da Fama 2005+</span>
        </div>
      </div>
    ),
    { ...size }
  );
}

