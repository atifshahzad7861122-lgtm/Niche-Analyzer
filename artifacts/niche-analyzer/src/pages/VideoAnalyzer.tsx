import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link2, AlertCircle, Eye, ThumbsUp, MessageSquare, Clock, Tag, FileText, Sparkles, CheckCircle2, ExternalLink } from "lucide-react";
import { useAnalyzeVideo } from "@workspace/api-client-react";
import AppLayout from "@/components/AppLayout";

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function ScoreGauge({ score }: { score: number }) {
  const color = score >= 75 ? "#22c55e" : score >= 50 ? "#f59e0b" : "#ef4444";
  const label = score >= 75 ? "Great" : score >= 50 ? "Needs Work" : "Poor";
  const r = 54, circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
      <div style={{ position: "relative", width: 130, height: 130 }}>
        <svg width={130} height={130} style={{ transform: "rotate(-90deg)" }}>
          <circle cx={65} cy={65} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={10} />
          <circle cx={65} cy={65} r={r} fill="none" stroke={color} strokeWidth={10}
            strokeDasharray={`${dash} ${circ}`} strokeLinecap="round" style={{ transition: "stroke-dasharray 1.2s ease" }} />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontSize: 32, fontWeight: 800, color }}>{score}</span>
          <span style={{ fontSize: 11, color: "#64748b" }}>/100</span>
        </div>
      </div>
      <span style={{ fontSize: 14, fontWeight: 700, color }}>{label}</span>
      <span style={{ fontSize: 11, color: "#64748b" }}>Overall SEO Score</span>
    </div>
  );
}

function ScoreCard({ title, score, feedback, tips, icon: Icon, color }: {
  title: string; score: number; feedback: string; tips: string[]; icon: React.ComponentType<{ size: number }>; color: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <motion.div className="glass-card" style={{ cursor: "pointer" }} onClick={() => setOpen(!open)} whileHover={{ scale: 1.01 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Icon size={14} style={{ color }} />
        <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: "#e2e8f0" }}>{title}</span>
        <div style={{ flex: 2, maxWidth: 120 }}>
          <div style={{ height: 5, background: "rgba(255,255,255,0.08)", borderRadius: 99, overflow: "hidden" }}>
            <motion.div initial={{ width: 0 }} animate={{ width: `${score}%` }} transition={{ duration: 1, ease: "easeOut" }}
              style={{ height: "100%", background: color, borderRadius: 99 }} />
          </div>
        </div>
        <span style={{ fontSize: 15, fontWeight: 700, color, minWidth: 30, textAlign: "right" }}>{score}</span>
        <span style={{ color: "#64748b", fontSize: 12 }}>{open ? "▲" : "▼"}</span>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: "hidden" }}>
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              <p style={{ fontSize: 13, color: "#94a3b8", marginBottom: 10 }}>{feedback}</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {tips.map((tip, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                    <span style={{ fontSize: 12, color: "#60a5fa", flexShrink: 0, marginTop: 1 }}>→</span>
                    <span style={{ fontSize: 12.5, color: "#cbd5e1" }}>{tip}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function VideoAnalyzer() {
  const [input, setInput] = useState("");
  const mutation = useAnalyzeVideo();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || mutation.isPending) return;
    mutation.mutate({ data: { videoUrl: input.trim() } });
  };

  const report = mutation.data;

  return (
    <AppLayout activePath="/video-analyzer" searchSlot={
      <form onSubmit={handleSubmit} className="na3d-search-form" style={{ flex: "1 1 300px", minWidth: 0 }}>
        <div className="na3d-search">
          <Link2 size={14} className="search-icon" />
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste any YouTube video URL (e.g. youtube.com/watch?v=...)" className="search-input" />
          <motion.button type="submit" className="search-btn" disabled={!input.trim() || mutation.isPending} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
            {mutation.isPending ? <span className="loading-dots">Analyzing<span>.</span><span>.</span><span>.</span></span> : "Analyze"}
          </motion.button>
        </div>
      </form>
    }>
      <AnimatePresence mode="wait">
        {mutation.isPending && (
          <motion.div key="loading" className="na3d-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="loading-orb" /><div><p className="loading-title">Analyzing Video SEO</p><p className="loading-sub">Fetching video data &amp; scoring SEO factors…</p></div>
          </motion.div>
        )}
        {mutation.isError && !mutation.isPending && (
          <motion.div key="error" className="na3d-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="error-box"><div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}><AlertCircle size={18} style={{ color: "#f87171" }} /><p className="error-title">Analysis Failed</p></div><p className="error-msg">{mutation.error?.message}</p></div>
          </motion.div>
        )}
        {!mutation.isPending && !report && !mutation.isError && (
          <motion.div key="idle" className="na3d-idle" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="idle-icon"><Sparkles size={32} /></div>
            <h2 className="idle-title">Video SEO Analyzer</h2>
            <p className="idle-sub">Paste any YouTube video URL to get a detailed SEO score across title, description, tags, and engagement — with specific improvement tips.</p>
          </motion.div>
        )}
        {report && !mutation.isPending && (
          <motion.div key="results" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Video hero */}
            <motion.div className="glass-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
              <div style={{ position: "relative", flexShrink: 0 }}>
                <img src={report.thumbnailUrl} alt={report.title} style={{ width: 240, height: 135, objectFit: "cover", borderRadius: 10 }} />
                {report.duration && <span style={{ position: "absolute", bottom: 8, right: 8, background: "rgba(0,0,0,0.85)", color: "#fff", fontSize: 12, padding: "3px 7px", borderRadius: 5, fontWeight: 600 }}>{report.duration}</span>}
              </div>
              <div style={{ flex: 1, minWidth: 200, display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: "#f0f4ff", margin: 0, lineHeight: 1.4, flex: 1 }}>{report.title}</h3>
                  <a href={`https://youtube.com/watch?v=${report.videoId}`} target="_blank" rel="noopener noreferrer" style={{ color: "#60a5fa", flexShrink: 0, marginTop: 2 }}><ExternalLink size={14} /></a>
                </div>
                <span style={{ fontSize: 12, color: "#f5c518" }}>{report.channelTitle}</span>
                <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                  {report.viewCount != null && <span style={{ fontSize: 12, color: "#94a3b8", display: "flex", alignItems: "center", gap: 4 }}><Eye size={12} />{fmt(report.viewCount)}</span>}
                  {report.likeCount != null && <span style={{ fontSize: 12, color: "#94a3b8", display: "flex", alignItems: "center", gap: 4 }}><ThumbsUp size={12} />{fmt(report.likeCount)}</span>}
                  {report.commentCount != null && <span style={{ fontSize: 12, color: "#94a3b8", display: "flex", alignItems: "center", gap: 4 }}><MessageSquare size={12} />{fmt(report.commentCount)}</span>}
                </div>
                {report.tags && report.tags.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                    {report.tags.slice(0, 6).map((t) => <span key={t} style={{ fontSize: 10, color: "#64748b", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 99, padding: "2px 7px" }}>{t}</span>)}
                    {report.tags.length > 6 && <span style={{ fontSize: 10, color: "#64748b" }}>+{report.tags.length - 6} more</span>}
                  </div>
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "0 20px" }}>
                <ScoreGauge score={report.seoScore} />
              </div>
            </motion.div>

            {/* Score breakdowns */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <ScoreCard title="Title" score={report.titleScore.score} feedback={report.titleScore.feedback} tips={report.titleScore.tips} icon={Wand2Fake} color="#f5c518" />
              <ScoreCard title="Description" score={report.descriptionScore.score} feedback={report.descriptionScore.feedback} tips={report.descriptionScore.tips} icon={FileText} color="#60a5fa" />
              <ScoreCard title="Tags" score={report.tagsScore.score} feedback={report.tagsScore.feedback} tips={report.tagsScore.tips} icon={Tag} color="#a78bfa" />
              <ScoreCard title="Engagement" score={report.engagementScore.score} feedback={report.engagementScore.feedback} tips={report.engagementScore.tips} icon={ThumbsUp} color="#22c55e" />
            </div>

            {/* Improved title + recommendations */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
              {report.improvedTitle && (
                <motion.div className="glass-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                  <div className="card-header" style={{ marginBottom: 10 }}><Sparkles size={14} className="card-icon" /><span>Improved Title</span></div>
                  <p style={{ fontSize: 14, color: "#f5c518", fontWeight: 600, lineHeight: 1.5, margin: 0 }}>{report.improvedTitle}</p>
                </motion.div>
              )}
              <motion.div className="glass-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
                <div className="card-header" style={{ marginBottom: 10 }}><CheckCircle2 size={14} className="card-icon" /><span>Recommendations</span></div>
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  {report.recommendations.map((r, i) => (
                    <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                      <span style={{ minWidth: 18, height: 18, borderRadius: 5, background: "#f5c51818", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: "#f5c518", flexShrink: 0 }}>{i + 1}</span>
                      <span style={{ fontSize: 12.5, color: "#cbd5e1", lineHeight: 1.5 }}>{r}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
}

// Inline icon component (can't import Wand2 twice without alias)
function Wand2Fake({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="m17.8 11.8 1.4 1.4"/><path d="M15 9h.01"/><path d="m11.2 7.2 1.4-1.4"/><path d="M5 5 3.5 6.5"/><path d="M5 19 3.5 17.5"/><path d="M15 9 3 21"/></svg>;
}
