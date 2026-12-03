import { ImageResponse } from "next/og";

export const alt = "Topchart — everyday, connected. Data bundles and digital essentials in Ghana.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#f3f6fb", padding: "64px 72px", color: "#12386e", flexDirection: "column", position: "relative", overflow: "hidden" }}>
      <div style={{ display: "flex", position: "absolute", width: 530, height: 530, borderRadius: "50%", border: "76px solid #dce7f8", right: -130, top: 40 }} />
      <div style={{ display: "flex", position: "absolute", width: 240, height: 240, borderRadius: "50%", background: "#1648a3", right: -35, top: 185 }} />
      <div style={{ display: "flex", fontSize: 38, fontWeight: 700, letterSpacing: "-2px" }}>topchart</div>
      <div style={{ display: "flex", marginTop: 64, flexDirection: "column", fontSize: 80, fontWeight: 700, lineHeight: 1.07, letterSpacing: "-4px", maxWidth: 850 }}>
        <span>Everyday,</span><span style={{ color: "#1648a3" }}>connected.</span>
      </div>
      <div style={{ display: "flex", marginTop: 26, fontSize: 27, color: "#43546e", maxWidth: 750 }}>Data bundles & digital essentials in Ghana.</div>
      <div style={{ display: "flex", marginTop: "auto", fontSize: 22, color: "#52627a" }}>topchart.store</div>
    </div>,
    size,
  );
}
