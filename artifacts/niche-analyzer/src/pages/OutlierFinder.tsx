import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Link2, AlertCircle, Flame, TrendingUp, TrendingDown, Minus,
  Eye, Zap, Lightbulb, BarChart2, ExternalLink, Users, Clock
} from "lucide-react";
import { useFindChannelOutliers } from "@workspace/api-client-react";
import AppLayout from "@/components/AppLayout";

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function getStatusColor(status: string): string {
  if (status === "Viral") return "#ef4444";
  if (status === "Overperforming") return "#f59e0b";
  if (status === "Normal") return "#60a5fa";
  return "#64748b";
}

function getStatusIcon(status: string) {
  if (status === "Viral") return <Flame size={11} />;
  if (status === "Overperforming") return <TrendingUp size={11} />;
  if (status === "Normal") return <Minus size={11} />;
  return <TrendingDown size={11} />;
}

function ScoreBadge({ score, status }: { score: number; status: string }) {
  const color = getStatusColor(status);
  const label = score >= 5 ? `${score.toFixed(1)}×` : score >= 1 ? `${score.toFixed(1)}×` : `${(score * 100).toFixed(0)}%`;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      fontSize: 11, fontWeight: 800, color, background: `${color}15`,
      border: `1px solid ${color}35`, borderRadius: 99, padding: "2px 9px", whiteSpace: "nowrap",
    }}>
      {getStatusIcon(status)} {label}
    </span>
  );
}

type OutlierVideo = {
  videoId: string; title: string; thumbnailUrl: string; publishedAt: string | Date;
  viewCount: number; likeCount?: number; duration?: string; outlierScore: number;
  status: string; daysOld: number; vph: number;
};

type Filter = "all" | "viral" | "overperforming" | "normal" | "underperforming";

function VideoRow({ video, index, medianViews }: { video: OutlierVideo; index: number; medianViews: number }) {
  const color = getStatusColor(video.status);
  const barPct = Math.min(100, (video.viewCount / (medianViews * 8)) * 100);

  return (
    <motion.div
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.025 }}
      style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,0.04)" }}
    >
      {/* Rank */}
      <span style={{ minWidth: 26, fontSize: 11, fontWeight: 700, color: "#475569", textAlign: "right", flexShrink: 0 }}>#{index + 1}</span>

      {/* Thumbnail */}
      <a href={`https://youtube.com/watch?v=${video.videoId}`} target="_blank" rel="noopener noreferrer" style={{ flexShrink: 0, position: "relative", display: "block" }}>
        <img src={video.thumbnailUrl} alt={video.title} style={{ width: 90, height: 51, objectFit: "cover", borderRadius: 6, display: "block" }} />
        {video.duration && (
          <span style={{ position: "absolute", bottom: 3, right: 3, background: "rgba(0,0,0,0.85)", color: "#fff", fontSize: 9, padding: "1px 4px", borderRadius: 3, fontWeight: 600 }}>{video.duration}</span>
        )}
      </a>

      {/* Title + bar */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <a href={`https://youtube.com/watch?v=${video.videoId}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>
          <p style={{ fontSize: 12.5, fontWeight: 600, color: "#e2e8f0", lineHeight: 1.4, margin: "0 0 5px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{video.title}</p>
        </a>
        {/* Outlier bar */}
        <div style={{ height: 4, background: "rgba(255,255,255,0.06)", borderRadius: 99, overflow: "hidden" }}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${barPct}%` }}
            transition={{ duration: 0.8, delay: index * 0.025, ease: "easeOut" }}
            style={{ height: "100%", background: color, borderRadius: 99 }}
          />
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, flexShrink: 0, minWidth: 80 }}>
        <ScoreBadge score={video.outlierScore} status={video.status} />
        <span style={{ fontSize: 11, color: "#94a3b8", display: "flex", alignItems: "center", gap: 3 }}>
          <Eye size={10} />{fmt(video.viewCount)}
        </span>
        <span style={{ fontSize: 10, color: "#64748b" }}>{video.daysOld}d ago</span>
      </div>
    </motion.div>
  );
}

export default function OutlierFinder() {
  const [input, setInput] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const mutation = useFindChannelOutliers();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || mutation.isPending) return;
    mutation.mutate({ data: { channelUrl: input.trim() } });
  };

  const report = mutation.data;

  const filteredVideos = report?.videos.filter((v) => {
    if (filter === "all") return true;
    if (filter === "viral") return v.status === "Viral";
    if (filter === "overperforming") return v.status === "Overperforming";
    if (filter === "normal") return v.status === "Normal";
    if (filter === "underperforming") return v.status === "Underperforming";
    return true;
  }) ?? [];

  const counts = report ? {
    viral: report.videos.filter((v) => v.status === "Viral").length,
    over: report.videos.filter((v) => v.status === "Overperforming").length,
    normal: report.videos.filter((v) => v.status === "Normal").length,
    under: report.videos.filter((v) => v.status === "Underperforming").length,
  } : null;

  const FILTERS: { key: Filter; label: string; color: string }[] = [
    { key: "all", label: "All Videos", color: "#94a3b8" },
    { key: "viral", label: `🔥 Viral${counts ? ` (${counts.viral})` : ""}`, color: "#ef4444" },
    { key: "overperforming", label: `📈 Overperforming${counts ? ` (${counts.over})` : ""}`, color: "#f59e0b" },
    { key: "normal", label: `— Normal${counts ? ` (${counts.normal})` : ""}`, color: "#60a5fa" },
    { key: "underperforming", label: `📉 Under${counts ? ` (${counts.under})` : ""}`, color: "#64748b" },
  ];

  return (
    <AppLayout activePath="/outliers" searchSlot={
      <form onSubmit={handleSubmit} className="na3d-search-form" style={{ flex: "1 1 300px", minWidth: 0 }}>
        <div className="na3d-search">
          <Link2 size={14} className="search-icon" />
          <input value={input} onChange={(e) => setInput(e.target.value)}
            placeholder="Paste channel URL or @handle (e.g. @MrBeast, youtube.com/@mkbhd)"
            className="search-input" />
          <motion.button type="submit" className="search-btn" disabled={!input.trim() || mutation.isPending}
            whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            {mutation.isPending
              ? <span className="loading-dots">Scanning<span>.</span><span>.</span><span>.</span></span>
              : "Find Outliers"}
          </motion.button>
        </div>
      </form>
    }>
      <AnimatePresence mode="wait">
        {mutation.isPending && (
          <motion.div key="loading" className="na3d-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="loading-orb" />
            <div>
              <p className="loading-title">Scanning Videos</p>
              <p className="loading-sub">Fetching recent uploads and calculating outlier scores vs channel median…</p>
            </div>
          </motion.div>
        )}

        {mutation.isError && !mutation.isPending && (
          <motion.div key="error" className="na3d-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="error-box">
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <AlertCircle size={18} style={{ color: "#f87171" }} />
                <p className="error-title">Scan Failed</p>
              </div>
              <p className="error-msg">{mutation.error?.message}</p>
            </div>
          </motion.div>
        )}

        {!mutation.isPending && !report && !mutation.isError && (
          <motion.div key="idle" className="na3d-idle" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="idle-icon"><BarChart2 size={32} /></div>
            <h2 className="idle-title">Video Outlier Finder</h2>
            <p className="idle-sub">Paste any channel URL to see every video ranked by outlier score — videos that far exceeded or underperformed the channel's own average. AI explains exactly why the top ones went viral.</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 16 }}>
              {["@MrBeast", "@mkbhd", "youtube.com/@veritasium", "@YourChannel"].map((ex) => (
                <button key={ex} onClick={() => setInput(ex)} style={{
                  background: "rgba(245,197,24,0.08)", border: "1px solid rgba(245,197,24,0.25)",
                  color: "#f5c518", borderRadius: 99, padding: "5px 14px", fontSize: 12, cursor: "pointer", fontFamily: "monospace",
                }}>{ex}</button>
              ))}
            </div>
          </motion.div>
        )}

        {report && !mutation.isPending && (
          <motion.div key="results" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ display: "flex", flexDirection: "column", gap: 16 }}>

            {/* Channel header + stats */}
            <motion.div className="glass-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
              <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
                {report.avatarUrl && (
                  <img src={report.avatarUrl} alt={report.channelName} style={{ width: 56, height: 56, borderRadius: "50%", border: "2px solid #f5c51844", objectFit: "cover", flexShrink: 0 }} />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <h2 style={{ fontSize: 18, fontWeight: 700, color: "#f0f4ff", margin: 0 }}>{report.channelName}</h2>
                    {report.handle && <span style={{ fontSize: 12, color: "#f5c518", background: "#f5c51815", padding: "2px 9px", borderRadius: 99, border: "1px solid #f5c51830" }}>{report.handle}</span>}
                    <a href={`https://youtube.com/channel/${report.channelId}`} target="_blank" rel="noopener noreferrer" style={{ color: "#60a5fa", display: "flex", alignItems: "center", gap: 3, fontSize: 11 }}>
                      <ExternalLink size={11} /> View
                    </a>
                  </div>
                  <div style={{ display: "flex", gap: 16, marginTop: 8, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 12, color: "#94a3b8", display: "flex", alignItems: "center", gap: 4 }}>
                      <Users size={12} style={{ color: "#f5c518" }} />{fmt(report.subscriberCount)} subs
                    </span>
                    <span style={{ fontSize: 12, color: "#94a3b8", display: "flex", alignItems: "center", gap: 4 }}>
                      <Eye size={12} style={{ color: "#60a5fa" }} />Median: {fmt(report.channelMedianViews)} views
                    </span>
                    <span style={{ fontSize: 12, color: "#94a3b8", display: "flex", alignItems: "center", gap: 4 }}>
                      <BarChart2 size={12} style={{ color: "#a78bfa" }} />Avg: {fmt(report.channelAvgViews)} views
                    </span>
                    <span style={{ fontSize: 12, color: "#94a3b8", display: "flex", alignItems: "center", gap: 4 }}>
                      <Clock size={12} style={{ color: "#94a3b8" }} />{report.totalVideosAnalyzed} videos analyzed
                    </span>
                  </div>
                </div>
                {/* Status pills summary */}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {counts && [
                    { label: `🔥 ${counts.viral} Viral`, color: "#ef4444" },
                    { label: `📈 ${counts.over} Over`, color: "#f59e0b" },
                    { label: `📉 ${counts.under} Under`, color: "#64748b" },
                  ].map(({ label, color }) => (
                    <span key={label} style={{ fontSize: 11, fontWeight: 700, color, background: `${color}15`, border: `1px solid ${color}35`, borderRadius: 99, padding: "3px 10px" }}>{label}</span>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* AI Insights */}
            {report.topOutliers.length > 0 && (
              <div>
                <div className="na3d-section-header" style={{ marginBottom: 12 }}>
                  <h2 className="na3d-section-title">Why These Videos Went Viral</h2>
                  <span className="na3d-section-badge"><Zap size={11} style={{ display: "inline", marginRight: 4 }} />AI Analysis</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
                  {report.topOutliers.map((outlier, i) => (
                    <motion.div key={outlier.videoId} className="glass-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}
                      style={{ padding: 0, overflow: "hidden", border: "1px solid rgba(239,68,68,0.2)" }}>
                      <div style={{ position: "relative" }}>
                        <img src={outlier.thumbnailUrl} alt={outlier.title} style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover", display: "block" }} />
                        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.85) 40%, transparent)" }} />
                        <div style={{ position: "absolute", bottom: 8, left: 10, right: 10 }}>
                          <p style={{ fontSize: 12, fontWeight: 700, color: "#fff", margin: 0, lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{outlier.title}</p>
                          <div style={{ display: "flex", gap: 8, marginTop: 4, alignItems: "center" }}>
                            <span style={{ fontSize: 11, color: "#fbbf24", fontWeight: 700 }}>{outlier.outlierScore.toFixed(1)}× median</span>
                            <span style={{ fontSize: 11, color: "#94a3b8" }}>{fmt(outlier.viewCount)} views</span>
                            <a href={`https://youtube.com/watch?v=${outlier.videoId}`} target="_blank" rel="noopener noreferrer" style={{ marginLeft: "auto", color: "#60a5fa" }}><ExternalLink size={12} /></a>
                          </div>
                        </div>
                      </div>
                      <div style={{ padding: "12px 14px" }}>
                        <div style={{ marginBottom: 8 }}>
                          <span style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em" }}>Why It Worked</span>
                          <p style={{ fontSize: 12.5, color: "#cbd5e1", lineHeight: 1.5, margin: "4px 0 0" }}>{outlier.whyItWorked}</p>
                        </div>
                        <div style={{ padding: "7px 10px", background: "rgba(245,197,24,0.06)", borderRadius: 7, borderLeft: "2px solid #f5c518", marginBottom: 7 }}>
                          <span style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Title Pattern: </span>
                          <span style={{ fontSize: 12, color: "#f5c518", fontWeight: 600 }}>{outlier.titlePattern}</span>
                        </div>
                        <div style={{ padding: "7px 10px", background: "rgba(96,165,250,0.06)", borderRadius: 7, borderLeft: "2px solid #60a5fa" }}>
                          <span style={{ fontSize: 10, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Key Insight: </span>
                          <span style={{ fontSize: 12, color: "#60a5fa" }}>{outlier.keyInsight}</span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* AI Channel Insights */}
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
                <div className="glass-card">
                  <div className="card-header" style={{ marginBottom: 10 }}><Zap size={14} className="card-icon" /><span>Main Success Pattern</span></div>
                  <p style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.6, margin: 0 }}>{report.aiInsights.mainPattern}</p>
                </div>
                <div className="glass-card">
                  <div className="card-header" style={{ marginBottom: 10 }}><Lightbulb size={14} className="card-icon" /><span>Proven Title Formulas</span></div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {report.aiInsights.titleFormulas.map((f, i) => (
                      <div key={i} style={{ fontSize: 12.5, color: "#cbd5e1", padding: "5px 10px", background: "rgba(245,197,24,0.06)", borderRadius: 7, borderLeft: "2px solid #f5c518" }}>{f}</div>
                    ))}
                  </div>
                </div>
                <div className="glass-card">
                  <div className="card-header" style={{ marginBottom: 10 }}><TrendingUp size={14} className="card-icon" /><span>Topics to Replicate</span></div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                    {report.aiInsights.suggestedTopics.map((t, i) => (
                      <div key={i} style={{ display: "flex", gap: 7, alignItems: "flex-start" }}>
                        <span style={{ minWidth: 18, height: 18, borderRadius: 5, background: "#22c55e18", border: "1px solid #22c55e30", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: "#22c55e", flexShrink: 0 }}>{i + 1}</span>
                        <span style={{ fontSize: 12.5, color: "#cbd5e1" }}>{t}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="glass-card">
                  <div className="card-header" style={{ marginBottom: 10 }}><TrendingDown size={14} className="card-icon" style={{ color: "#f87171" }} /><span>What to Avoid</span></div>
                  <p style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.6, margin: 0 }}>{report.aiInsights.whatToAvoid}</p>
                </div>
              </div>
            </motion.div>

            {/* All videos list */}
            <motion.div className="glass-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, flexWrap: "wrap", gap: 8 }}>
                <div className="card-header" style={{ margin: 0 }}><BarChart2 size={14} className="card-icon" /><span>All Videos Ranked by Outlier Score</span></div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {FILTERS.map(({ key, label, color }) => (
                    <button key={key} onClick={() => setFilter(key)} style={{
                      fontSize: 11, fontWeight: 600, padding: "3px 10px", borderRadius: 99, cursor: "pointer", border: "none",
                      background: filter === key ? `${color}25` : "rgba(255,255,255,0.05)",
                      color: filter === key ? color : "#64748b",
                      outline: filter === key ? `1px solid ${color}50` : "1px solid rgba(255,255,255,0.06)",
                      transition: "all 0.15s",
                    }}>{label}</button>
                  ))}
                </div>
              </div>
              <div>
                {filteredVideos.map((video, i) => (
                  <VideoRow key={video.videoId} video={video} index={i} medianViews={report.channelMedianViews} />
                ))}
                {filteredVideos.length === 0 && (
                  <p style={{ fontSize: 13, color: "#64748b", textAlign: "center", padding: "24px 0" }}>No videos match this filter.</p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
}
