import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Youtube, AlertCircle } from "lucide-react";
import { useAnalyzeNiche, useGetRecentVideos, getGetRecentVideosQueryKey } from "@workspace/api-client-react";
import NicheReportView from "@/components/NicheReport";
import RecentVideos from "@/components/RecentVideos";
import "../niche-3d.css";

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
    })),
  []);

  return (
    <div className="particles-container">
      {particles.map((p) => (
        <div
          key={p.id}
          className="particle"
          style={{
            left: p.left,
            top: p.top,
            animationDelay: p.delay,
            animationDuration: p.duration,
            width: p.size,
            height: p.size,
            opacity: p.opacity,
          }}
        />
      ))}
    </div>
  );
}

export default function AnalyzerPage() {
  const [searchInput, setSearchInput] = useState("");
  const [analyzedKeyword, setAnalyzedKeyword] = useState<string | null>(null);

  const analyzeMutation = useAnalyzeNiche();
  const { data: recentVideos, isLoading: videosLoading } = useGetRecentVideos(
    { keyword: analyzedKeyword || "" },
    { query: { enabled: !!analyzedKeyword, queryKey: getGetRecentVideosQueryKey({ keyword: analyzedKeyword || "" }) } }
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim() || analyzeMutation.isPending) return;
    analyzeMutation.mutate(
      { data: { keyword: searchInput } },
      { onSuccess: (data) => setAnalyzedKeyword(data.keyword) }
    );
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
            <div className="logo-icon-wrap">
              <Youtube size={18} />
            </div>
            <span>Niche<span className="logo-accent">Analyzer</span></span>
            <span className="logo-badge">AI</span>
          </div>

          <NavTabs active="niche" />

          <form onSubmit={handleSearch} className="na3d-search-form" style={{ flex: "1 1 320px", minWidth: 0 }}>
            <div className="search-glow" />
            <div className="na3d-search">
              <Search size={15} className="search-icon" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Enter a YouTube niche (e.g. 'mechanical keyboards', 'personal finance')"
                className="search-input"
              />
              <motion.button
                type="submit"
                className="search-btn"
                disabled={!searchInput.trim() || analyzeMutation.isPending}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
              >
                {analyzeMutation.isPending ? (
                  <span className="loading-dots">
                    Analyzing<span>.</span><span>.</span><span>.</span>
                  </span>
                ) : "Analyze"}
              </motion.button>
            </div>
          </form>
        </motion.header>

        <AnimatePresence mode="wait">
          {/* Loading */}
          {analyzeMutation.isPending && (
            <motion.div
              key="loading"
              className="na3d-loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className="loading-orb" />
              <div>
                <p className="loading-title">Extracting Intelligence</p>
                <p className="loading-sub">Scanning YouTube data &amp; generating AI analysis…</p>
              </div>
            </motion.div>
          )}

          {/* Error */}
          {analyzeMutation.isError && !analyzeMutation.isPending && (
            <motion.div
              key="error"
              className="na3d-error"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className="error-box">
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <AlertCircle size={18} style={{ color: "#f87171", flexShrink: 0 }} />
                  <p className="error-title">Analysis Failed</p>
                </div>
                <p className="error-msg">
                  {analyzeMutation.error?.message || "Something went wrong. Please try a different keyword."}
                </p>
              </div>
            </motion.div>
          )}

          {/* Idle */}
          {!analyzeMutation.isPending && !analyzeMutation.data && !analyzeMutation.isError && (
            <motion.div
              key="idle"
              className="na3d-idle"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              <div className="idle-icon">
                <Search size={32} />
              </div>
              <h2 className="idle-title">Ready to Analyze</h2>
              <p className="idle-sub">Enter a niche keyword above to get a full AI-powered market research report with real YouTube data.</p>
            </motion.div>
          )}

          {/* Results */}
          {analyzeMutation.data && !analyzeMutation.isPending && (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <NicheReportView report={analyzeMutation.data} />

              {/* Recent Videos */}
              {analyzedKeyword && (
                <div>
                  <div className="na3d-section-header">
                    <h2 className="na3d-section-title">Recent Uploads</h2>
                    <span className="na3d-section-badge">Live Data</span>
                  </div>
                  <RecentVideos videos={recentVideos?.videos} isLoading={videosLoading} />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
