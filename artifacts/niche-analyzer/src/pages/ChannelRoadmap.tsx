import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link2, Youtube, AlertCircle, Map } from "lucide-react";
import { useAnalyzeChannel } from "@workspace/api-client-react";
import ChannelReport from "@/components/ChannelReport";
import "../niche-3d.css";
import { useMemo } from "react";

function GridBackground() {
  return (
    <div className="grid-bg">
      <div className="grid-lines" />
    </div>
  );
}

function FloatingParticles() {
  const particles = useMemo(() =>
    Array.from({ length: 28 }, (_, i) => ({
      id: i,
      left: `${(i * 37.3) % 100}%`,
      top: `${(i * 53.7) % 100}%`,
      delay: `${(i * 0.41) % 8}s`,
      duration: `${6 + (i * 0.73) % 10}s`,
      size: `${1 + (i * 0.17) % 3}px`,
      opacity: 0.2 + (i * 0.019) % 0.4,
    })), []);
  return (
    <div className="particles-container">
      {particles.map((p) => (
        <div key={p.id} className="particle" style={{ left: p.left, top: p.top, animationDelay: p.delay, animationDuration: p.duration, width: p.size, height: p.size, opacity: p.opacity }} />
      ))}
    </div>
  );
}

function NavTabs({ active }: { active: "niche" | "channel" }) {
  return (
    <div style={{ display: "flex", gap: 4, background: "rgba(255,255,255,0.05)", borderRadius: 10, padding: 4, border: "1px solid rgba(255,255,255,0.08)" }}>
      <a href="/" style={{ textDecoration: "none" }}>
        <div style={{
          padding: "6px 16px", borderRadius: 7, fontSize: 13, fontWeight: 600, cursor: "pointer",
          background: active === "niche" ? "#f5c518" : "transparent",
          color: active === "niche" ? "#000" : "#94a3b8",
          transition: "all 0.2s",
        }}>
          Niche Analyzer
        </div>
      </a>
      <a href="/channel" style={{ textDecoration: "none" }}>
        <div style={{
          padding: "6px 16px", borderRadius: 7, fontSize: 13, fontWeight: 600, cursor: "pointer",
          background: active === "channel" ? "#f5c518" : "transparent",
          color: active === "channel" ? "#000" : "#94a3b8",
          transition: "all 0.2s",
        }}>
          Channel Roadmap
        </div>
      </a>
    </div>
  );
}

export default function ChannelRoadmapPage() {
  const [input, setInput] = useState("");
  const mutation = useAnalyzeChannel();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || mutation.isPending) return;
    mutation.mutate({ data: { channelUrl: input.trim() } });
  };

  return (
    <div className="na3d-root">
      <GridBackground />
      <FloatingParticles />
      <div className="na3d-inner">

        {/* Header */}
        <motion.header
          className="na3d-header"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          style={{ flexWrap: "wrap", gap: 12 }}
        >
          <div className="na3d-logo">
            <div className="logo-icon-wrap"><Youtube size={18} /></div>
            <span>Niche<span className="logo-accent">Analyzer</span></span>
            <span className="logo-badge">AI</span>
          </div>

          <NavTabs active="channel" />

          <form onSubmit={handleSubmit} className="na3d-search-form" style={{ flex: "1 1 320px", minWidth: 0 }}>
            <div className="search-glow" />
            <div className="na3d-search">
              <Link2 size={15} className="search-icon" />
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Paste channel URL or @handle (e.g. @MrBeast, youtube.com/@veritasium)"
                className="search-input"
              />
              <motion.button
                type="submit"
                className="search-btn"
                disabled={!input.trim() || mutation.isPending}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
              >
                {mutation.isPending ? (
                  <span className="loading-dots">Analyzing<span>.</span><span>.</span><span>.</span></span>
                ) : "Analyze"}
              </motion.button>
            </div>
          </form>
        </motion.header>

        <AnimatePresence mode="wait">
          {/* Loading */}
          {mutation.isPending && (
            <motion.div key="loading" className="na3d-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="loading-orb" />
              <div>
                <p className="loading-title">Building Roadmap</p>
                <p className="loading-sub">Fetching channel data, analyzing videos &amp; generating AI strategy…</p>
              </div>
            </motion.div>
          )}

          {/* Error */}
          {mutation.isError && !mutation.isPending && (
            <motion.div key="error" className="na3d-error" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              <div className="error-box">
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <AlertCircle size={18} style={{ color: "#f87171", flexShrink: 0 }} />
                  <p className="error-title">Analysis Failed</p>
                </div>
                <p className="error-msg">{mutation.error?.message || "Channel not found or an error occurred."}</p>
              </div>
            </motion.div>
          )}

          {/* Idle */}
          {!mutation.isPending && !mutation.data && !mutation.isError && (
            <motion.div key="idle" className="na3d-idle" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, delay: 0.1 }}>
              <div className="idle-icon"><Map size={32} /></div>
              <h2 className="idle-title">Channel Roadmap</h2>
              <p className="idle-sub">Paste any YouTube channel URL or @handle above to get a full AI-powered growth roadmap with content strategy, video ideas, monetization plan, and more.</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 16 }}>
                {["@MrBeast", "youtube.com/@veritasium", "youtube.com/channel/UCxxxxxx", "@YourChannel"].map((ex) => (
                  <button
                    key={ex}
                    onClick={() => setInput(ex.startsWith("@") || ex.startsWith("youtube") ? ex : ex)}
                    style={{
                      background: "rgba(245,197,24,0.08)", border: "1px solid rgba(245,197,24,0.25)",
                      color: "#f5c518", borderRadius: 99, padding: "5px 14px", fontSize: 12,
                      cursor: "pointer", fontFamily: "monospace",
                    }}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Results */}
          {mutation.data && !mutation.isPending && (
            <motion.div key="results" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
              <ChannelReport report={mutation.data} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
