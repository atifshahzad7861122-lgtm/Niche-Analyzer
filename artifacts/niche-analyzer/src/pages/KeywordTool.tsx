import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, AlertCircle, TrendingUp, Eye, Zap, Lightbulb, BarChart3, Target } from "lucide-react";
import { useResearchKeyword } from "@workspace/api-client-react";
import AppLayout from "@/components/AppLayout";

function ScoreRing({ score, label, color }: { score: number; label: string; color: string }) {
  const r = 36, circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <div style={{ position: "relative", width: 90, height: 90 }}>
        <svg width={90} height={90} style={{ transform: "rotate(-90deg)" }}>
          <circle cx={45} cy={45} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={7} />
          <circle cx={45} cy={45} r={r} fill="none" stroke={color} strokeWidth={7}
            strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
            style={{ transition: "stroke-dasharray 1s ease" }} />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontSize: 20, fontWeight: 800, color }}>{score}</span>
        </div>
      </div>
      <span style={{ fontSize: 11, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</span>
    </div>
  );
}

function CompBadge({ level }: { level: string }) {
  const c = level === "low" ? "#22c55e" : level === "medium" ? "#f59e0b" : "#ef4444";
  return <span style={{ fontSize: 10, fontWeight: 700, color: c, background: `${c}20`, border: `1px solid ${c}40`, borderRadius: 99, padding: "2px 8px", textTransform: "capitalize" }}>{level}</span>;
}

export default function KeywordTool() {
  const [input, setInput] = useState("");
  const mutation = useResearchKeyword();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || mutation.isPending) return;
    mutation.mutate({ data: { keyword: input.trim() } });
  };

  const report = mutation.data;

  return (
    <AppLayout activePath="/keyword" searchSlot={
      <form onSubmit={handleSubmit} className="na3d-search-form" style={{ flex: "1 1 300px", minWidth: 0 }}>
        <div className="na3d-search">
          <Search size={14} className="search-icon" />
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter a keyword to research (e.g. 'budget travel vlog')" className="search-input" />
          <motion.button type="submit" className="search-btn" disabled={!input.trim() || mutation.isPending} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            {mutation.isPending ? <span className="loading-dots">Analyzing<span>.</span><span>.</span><span>.</span></span> : "Research"}
          </motion.button>
        </div>
      </form>
    }>
      <AnimatePresence mode="wait">
        {mutation.isPending && (
          <motion.div key="loading" className="na3d-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="loading-orb" /><div><p className="loading-title">Researching Keyword</p><p className="loading-sub">Fetching YouTube data &amp; scoring competition…</p></div>
          </motion.div>
        )}
        {mutation.isError && !mutation.isPending && (
          <motion.div key="error" className="na3d-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="error-box"><div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}><AlertCircle size={18} style={{ color: "#f87171" }} /><p className="error-title">Research Failed</p></div><p className="error-msg">{mutation.error?.message}</p></div>
          </motion.div>
        )}
        {!mutation.isPending && !report && !mutation.isError && (
          <motion.div key="idle" className="na3d-idle" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="idle-icon"><BarChart3 size={32} /></div>
            <h2 className="idle-title">Keyword Research</h2>
            <p className="idle-sub">Enter any keyword to get volume score, competition score, related keywords, content angles, and top-performing videos — just like VidIQ.</p>
          </motion.div>
        )}
        {report && !mutation.isPending && (
          <motion.div key="results" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Score strip */}
            <motion.div className="glass-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
              <div style={{ display: "flex", gap: 0, alignItems: "center", flexWrap: "wrap", justifyContent: "space-around" }}>
                <div style={{ flex: 1, display: "flex", justifyContent: "center", padding: "8px 0" }}>
                  <ScoreRing score={report.overallScore} label="Overall Score" color="#f5c518" />
                </div>
                <div style={{ width: 1, height: 80, background: "rgba(255,255,255,0.07)", flexShrink: 0 }} />
                <div style={{ flex: 1, display: "flex", justifyContent: "center", padding: "8px 0" }}>
                  <ScoreRing score={report.volumeScore} label="Search Volume" color="#60a5fa" />
                </div>
                <div style={{ width: 1, height: 80, background: "rgba(255,255,255,0.07)", flexShrink: 0 }} />
                <div style={{ flex: 1, display: "flex", justifyContent: "center", padding: "8px 0" }}>
                  <ScoreRing score={report.competitionScore} label="Competition" color="#f59e0b" />
                </div>
                <div style={{ flex: 2, padding: "0 20px", minWidth: 180 }}>
                  <p style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 6 }}>Search Intent</p>
                  <p style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.6 }}>{report.searchIntent}</p>
                </div>
              </div>
            </motion.div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
              {/* Related Keywords */}
              <motion.div className="glass-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <div className="card-header"><TrendingUp size={14} className="card-icon" /><span>Related Keywords</span></div>
                <div style={{ display: "flex", flexDirection: "column", gap: 0, marginTop: 10 }}>
                  {report.relatedKeywords.map((kw, i) => (
                    <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.04 }}
                      style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: i < report.relatedKeywords.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
                      <span style={{ flex: 1, fontSize: 13, color: "#e2e8f0" }}>{kw.keyword}</span>
                      <CompBadge level={kw.competition} />
                      <span style={{ fontSize: 13, fontWeight: 700, color: "#f5c518", minWidth: 28, textAlign: "right" }}>{kw.score}</span>
                    </motion.div>
                  ))}
                </div>
              </motion.div>

              {/* Content Angles + Title Formulas */}
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <motion.div className="glass-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
                  <div className="card-header"><Lightbulb size={14} className="card-icon" /><span>Content Angles</span></div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
                    {report.contentAngles.map((a, i) => (
                      <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                        <span style={{ minWidth: 20, height: 20, borderRadius: 6, background: "#60a5fa18", border: "1px solid #60a5fa30", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: "#60a5fa", flexShrink: 0 }}>{i + 1}</span>
                        <span style={{ fontSize: 12.5, color: "#cbd5e1", lineHeight: 1.5 }}>{a}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
                <motion.div className="glass-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                  <div className="card-header"><Target size={14} className="card-icon" /><span>Best Title Formulas</span></div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
                    {report.bestTitleFormulas.map((f, i) => (
                      <div key={i} style={{ fontSize: 12.5, color: "#cbd5e1", lineHeight: 1.5, padding: "6px 10px", background: "rgba(245,197,24,0.06)", borderRadius: 8, borderLeft: "2px solid #f5c518" }}>{f}</div>
                    ))}
                  </div>
                </motion.div>
              </div>
            </div>

            {/* Top Videos */}
            {report.topVideos.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
                <div className="na3d-section-header" style={{ marginBottom: 12 }}><h2 className="na3d-section-title">Top Ranking Videos</h2><span className="na3d-section-badge"><Eye size={11} style={{ display: "inline", marginRight: 4 }} />Real Data</span></div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>
                  {report.topVideos.slice(0, 6).map((v, i) => (
                    <motion.a key={v.videoId} href={`https://youtube.com/watch?v=${v.videoId}`} target="_blank" rel="noopener noreferrer" className="glass-card"
                      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.05 }}
                      style={{ display: "block", textDecoration: "none", padding: 0, overflow: "hidden" }}>
                      <div style={{ position: "relative" }}>
                        <img src={v.thumbnailUrl} alt={v.title} style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover" }} />
                        {v.duration && <span style={{ position: "absolute", bottom: 6, right: 6, background: "rgba(0,0,0,0.85)", color: "#fff", fontSize: 11, padding: "2px 6px", borderRadius: 4, fontWeight: 600 }}>{v.duration}</span>}
                        <span style={{ position: "absolute", top: 6, left: 6, background: "#f5c518", color: "#000", fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 99 }}>#{i + 1}</span>
                      </div>
                      <div style={{ padding: "10px 12px 12px" }}>
                        <p style={{ fontSize: 12.5, fontWeight: 600, color: "#e2e8f0", lineHeight: 1.4, margin: 0, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{v.title}</p>
                        <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
                          {v.viewCount != null && <span style={{ fontSize: 11, color: "#94a3b8" }}><Eye size={10} style={{ display: "inline", marginRight: 3 }} />{v.viewCount >= 1000 ? `${(v.viewCount / 1000).toFixed(0)}K` : v.viewCount}</span>}
                        </div>
                      </div>
                    </motion.a>
                  ))}
                </div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
}
