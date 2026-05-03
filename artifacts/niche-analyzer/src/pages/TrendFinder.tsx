import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Flame, AlertCircle, TrendingUp, Zap, Eye, Lightbulb, Hash } from "lucide-react";
import { useFindTrends } from "@workspace/api-client-react";
import AppLayout from "@/components/AppLayout";

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function MomentumBar({ score, label }: { score: number; label: string }) {
  const color = score >= 75 ? "#ef4444" : score >= 50 ? "#f59e0b" : "#22c55e";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</span>
        <span style={{ fontSize: 11, fontWeight: 700, color }}>{score}</span>
      </div>
      <div style={{ height: 5, background: "rgba(255,255,255,0.08)", borderRadius: 99, overflow: "hidden" }}>
        <motion.div initial={{ width: 0 }} animate={{ width: `${score}%` }} transition={{ duration: 0.9, ease: "easeOut" }}
          style={{ height: "100%", background: color, borderRadius: 99 }} />
      </div>
    </div>
  );
}

export default function TrendFinder() {
  const [input, setInput] = useState("");
  const mutation = useFindTrends();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || mutation.isPending) return;
    mutation.mutate({ data: { niche: input.trim() } });
  };

  const report = mutation.data;

  return (
    <AppLayout activePath="/trends" searchSlot={
      <form onSubmit={handleSubmit} className="na3d-search-form" style={{ flex: "1 1 300px", minWidth: 0 }}>
        <div className="na3d-search">
          <Flame size={14} className="search-icon" />
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter a niche to find trending topics (e.g. 'fitness', 'cooking')" className="search-input" />
          <motion.button type="submit" className="search-btn" disabled={!input.trim() || mutation.isPending} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            {mutation.isPending ? <span className="loading-dots">Finding<span>.</span><span>.</span><span>.</span></span> : "Find Trends"}
          </motion.button>
        </div>
      </form>
    }>
      <AnimatePresence mode="wait">
        {mutation.isPending && (
          <motion.div key="loading" className="na3d-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="loading-orb" /><div><p className="loading-title">Scanning Trends</p><p className="loading-sub">Analyzing videos from the last 7 days to find what's gaining momentum…</p></div>
          </motion.div>
        )}
        {mutation.isError && !mutation.isPending && (
          <motion.div key="error" className="na3d-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="error-box"><div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}><AlertCircle size={18} style={{ color: "#f87171" }} /><p className="error-title">Failed</p></div><p className="error-msg">{mutation.error?.message}</p></div>
          </motion.div>
        )}
        {!mutation.isPending && !report && !mutation.isError && (
          <motion.div key="idle" className="na3d-idle" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="idle-icon"><Flame size={32} /></div>
            <h2 className="idle-title">Trend Finder</h2>
            <p className="idle-sub">Enter a niche to discover what's trending on YouTube right now — based on real upload velocity from the last 7 days. Find topics before they peak.</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 16 }}>
              {["fitness", "AI tools", "personal finance", "cooking", "travel", "coding"].map((ex) => (
                <button key={ex} onClick={() => setInput(ex)} style={{ background: "rgba(245,197,24,0.08)", border: "1px solid rgba(245,197,24,0.25)", color: "#f5c518", borderRadius: 99, padding: "5px 14px", fontSize: 12, cursor: "pointer" }}>{ex}</button>
              ))}
            </div>
          </motion.div>
        )}
        {report && !mutation.isPending && (
          <motion.div key="results" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ display: "flex", flexDirection: "column", gap: 16 }}>

            {/* Trending Topics */}
            <div>
              <div className="na3d-section-header" style={{ marginBottom: 12 }}>
                <h2 className="na3d-section-title">Trending Topics</h2>
                <span className="na3d-section-badge"><Flame size={11} style={{ display: "inline", marginRight: 4 }} />Last 7 Days</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
                {report.trends.map((trend, i) => (
                  <motion.div key={i} className="glass-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                          <span style={{ minWidth: 22, height: 22, borderRadius: 6, background: "#ef444418", border: "1px solid #ef444430", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "#ef4444", flexShrink: 0 }}>#{i + 1}</span>
                          <h3 style={{ fontSize: 14, fontWeight: 700, color: "#f0f4ff", margin: 0 }}>{trend.topic}</h3>
                        </div>
                        <p style={{ fontSize: 12, color: "#94a3b8", lineHeight: 1.5, margin: 0 }}>{trend.why}</p>
                      </div>
                      <div style={{ textAlign: "center", flexShrink: 0 }}>
                        <span style={{ fontSize: 22, fontWeight: 800, color: "#f5c518" }}>{trend.trendScore}</span>
                        <div style={{ fontSize: 9, color: "#64748b", textTransform: "uppercase" }}>Score</div>
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
                      <MomentumBar score={trend.momentumScore} label="Momentum" />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
                      <Eye size={11} style={{ color: "#64748b" }} />
                      <span style={{ fontSize: 11, color: "#94a3b8" }}>Est. Views: <strong style={{ color: "#e2e8f0" }}>{trend.estimatedViews}</strong></span>
                    </div>
                    <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 10 }}>
                      <p style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Suggested Titles</p>
                      {trend.suggestedTitles.map((t, j) => (
                        <div key={j} style={{ fontSize: 12, color: "#60a5fa", padding: "3px 0", lineHeight: 1.4 }}>→ {t}</div>
                      ))}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Keywords + Sub-niches */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 14 }}>
              <motion.div className="glass-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
                <div className="card-header" style={{ marginBottom: 12 }}><Hash size={14} className="card-icon" /><span>Hot Keywords</span></div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                  {report.hotKeywords.map((kw, i) => (
                    <span key={i} style={{ fontSize: 12.5, color: "#f5c518", background: "#f5c51812", border: "1px solid #f5c51830", borderRadius: 99, padding: "4px 12px", fontWeight: 500 }}>{kw}</span>
                  ))}
                </div>
              </motion.div>
              <motion.div className="glass-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
                <div className="card-header" style={{ marginBottom: 12 }}><Zap size={14} className="card-icon" /><span>Emerging Sub-Niches</span></div>
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  {report.emergingSubNiches.map((sn, i) => (
                    <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <span style={{ minWidth: 18, height: 18, borderRadius: 5, background: "#22c55e18", border: "1px solid #22c55e30", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: "#22c55e" }}>{i + 1}</span>
                      <span style={{ fontSize: 13, color: "#e2e8f0" }}>{sn}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>

            {/* Trending Videos */}
            {report.topVideos.length > 0 && (
              <div>
                <div className="na3d-section-header" style={{ marginBottom: 12 }}><h2 className="na3d-section-title">High-Velocity Videos</h2><span className="na3d-section-badge"><TrendingUp size={11} style={{ display: "inline", marginRight: 4 }} />Views/Hour</span></div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>
                  {report.topVideos.slice(0, 6).map((v, i) => (
                    <motion.a key={v.videoId} href={`https://youtube.com/watch?v=${v.videoId}`} target="_blank" rel="noopener noreferrer" className="glass-card"
                      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.05 }}
                      style={{ display: "block", textDecoration: "none", padding: 0, overflow: "hidden" }}>
                      <div style={{ position: "relative" }}>
                        <img src={v.thumbnailUrl} alt={v.title} style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover" }} />
                        {v.duration && <span style={{ position: "absolute", bottom: 6, right: 6, background: "rgba(0,0,0,0.85)", color: "#fff", fontSize: 11, padding: "2px 6px", borderRadius: 4, fontWeight: 600 }}>{v.duration}</span>}
                        <span style={{ position: "absolute", top: 6, left: 6, background: "#ef4444", color: "#fff", fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 99, display: "flex", alignItems: "center", gap: 3 }}><Flame size={9} />Hot</span>
                      </div>
                      <div style={{ padding: "10px 12px 12px" }}>
                        <p style={{ fontSize: 12.5, fontWeight: 600, color: "#e2e8f0", lineHeight: 1.4, margin: "0 0 6px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{v.title}</p>
                        <div style={{ display: "flex", gap: 10 }}>
                          {v.viewCount != null && <span style={{ fontSize: 11, color: "#94a3b8", display: "flex", alignItems: "center", gap: 3 }}><Eye size={10} />{fmt(v.viewCount)}</span>}
                        </div>
                      </div>
                    </motion.a>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
}
