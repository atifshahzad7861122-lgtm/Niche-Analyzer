import { useMemo } from "react";
import { motion } from "framer-motion";
import { Youtube } from "lucide-react";
import "../niche-3d.css";

const NAV_ITEMS = [
  { label: "Niche Analyzer", path: "/" },
  { label: "Trending Niches", path: "/trending-niches" },
  { label: "Channel Roadmap", path: "/channel" },
  { label: "Outlier Finder", path: "/outliers" },
  { label: "Keyword Tool", path: "/keyword" },
  { label: "Trend Finder", path: "/trends" },
  { label: "AI Studio", path: "/studio" },
  { label: "Video Analyzer", path: "/video-analyzer" },
];

function GridBackground() {
  return <div className="grid-bg"><div className="grid-lines" /></div>;
}

function FloatingParticles() {
  const particles = useMemo(() =>
    Array.from({ length: 28 }, (_, i) => ({
      id: i, left: `${(i * 37.3) % 100}%`, top: `${(i * 53.7) % 100}%`,
      delay: `${(i * 0.41) % 8}s`, duration: `${6 + (i * 0.73) % 10}s`,
      size: `${1 + (i * 0.17) % 3}px`, opacity: 0.2 + (i * 0.019) % 0.4,
    })), []);
  return (
    <div className="particles-container">
      {particles.map((p) => (
        <div key={p.id} className="particle" style={{ left: p.left, top: p.top, animationDelay: p.delay, animationDuration: p.duration, width: p.size, height: p.size, opacity: p.opacity }} />
      ))}
    </div>
  );
}

export function NavBar({ activePath }: { activePath: string }) {
  return (
    <div style={{ display: "flex", gap: 3, overflowX: "auto", padding: "2px 0", flexShrink: 0 }}>
      {NAV_ITEMS.map((item) => {
        const isActive = activePath === item.path;
        return (
          <a key={item.path} href={item.path} style={{ textDecoration: "none", flexShrink: 0 }}>
            <div style={{
              padding: "6px 14px", borderRadius: 8, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap",
              background: isActive ? "#f5c518" : "rgba(255,255,255,0.06)",
              color: isActive ? "#000" : "#94a3b8",
              border: isActive ? "none" : "1px solid rgba(255,255,255,0.08)",
              transition: "all 0.18s",
            }}>
              {item.label}
            </div>
          </a>
        );
      })}
    </div>
  );
}

export default function AppLayout({
  activePath,
  children,
  searchSlot,
}: {
  activePath: string;
  children: React.ReactNode;
  searchSlot?: React.ReactNode;
}) {
  return (
    <div className="na3d-root">
      <GridBackground />
      <FloatingParticles />
      <div className="na3d-inner">
        <motion.header
          className="na3d-header"
          style={{ flexDirection: "column", alignItems: "stretch", gap: 10, padding: "14px 20px" }}
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, justifyContent: "space-between", flexWrap: "wrap" }}>
            <div className="na3d-logo">
              <div className="logo-icon-wrap"><Youtube size={18} /></div>
              <span>Niche<span className="logo-accent">Analyzer</span></span>
              <span className="logo-badge">AI</span>
            </div>
            {searchSlot}
          </div>
          <NavBar activePath={activePath} />
        </motion.header>
        {children}
      </div>
    </div>
  );
}
