import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Wand2, Tag, FileText, AlertCircle, Copy, Check, Zap } from "lucide-react";
import { useGenerateTitles, useGenerateTags, useGenerateDescription } from "@workspace/api-client-react";
import AppLayout from "@/components/AppLayout";

type StudioTab = "titles" | "tags" | "description";

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <button onClick={copy} style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 6, padding: "3px 8px", cursor: "pointer", display: "flex", alignItems: "center", gap: 4, color: copied ? "#22c55e" : "#94a3b8", fontSize: 11 }}>
      {copied ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy</>}
    </button>
  );
}

function CtrBar({ score }: { score: number }) {
  const color = score >= 85 ? "#22c55e" : score >= 70 ? "#f59e0b" : "#ef4444";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, height: 4, background: "rgba(255,255,255,0.08)", borderRadius: 99, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${score}%`, background: color, borderRadius: 99, transition: "width 0.8s ease" }} />
      </div>
      <span style={{ fontSize: 11, fontWeight: 700, color, minWidth: 28 }}>{score}</span>
    </div>
  );
}

function TagPill({ tag, color = "#60a5fa" }: { tag: string; color?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard.writeText(tag); setCopied(true); setTimeout(() => setCopied(false), 1200); };
  return (
    <button onClick={copy} title="Click to copy" style={{
      background: `${color}12`, border: `1px solid ${color}30`, color, borderRadius: 99,
      padding: "4px 12px", fontSize: 12, cursor: "pointer", transition: "all 0.15s",
      fontWeight: copied ? 700 : 500,
    }}>
      {copied ? "✓" : tag}
    </button>
  );
}

export default function AIStudio() {
  const [activeTab, setActiveTab] = useState<StudioTab>("titles");
  const [topic, setTopic] = useState("");
  const [niche, setNiche] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [keyPoints, setKeyPoints] = useState("");

  const titlesMutation = useGenerateTitles();
  const tagsMutation = useGenerateTags();
  const descMutation = useGenerateDescription();

  const handleTitles = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || titlesMutation.isPending) return;
    titlesMutation.mutate({ data: { topic: topic.trim(), niche: niche.trim() || undefined } });
  };
  const handleTags = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || tagsMutation.isPending) return;
    tagsMutation.mutate({ data: { topic: topic.trim(), videoTitle: videoTitle.trim() || undefined } });
  };
  const handleDesc = (e: React.FormEvent) => {
    e.preventDefault();
    const vt = videoTitle.trim() || topic.trim();
    if (!topic.trim() || !vt || descMutation.isPending) return;
    descMutation.mutate({ data: { topic: topic.trim(), videoTitle: vt, keyPoints: keyPoints.split("\n").map((s) => s.trim()).filter(Boolean) } });
  };

  const tabs: { id: StudioTab; label: string; icon: React.ComponentType<{ size: number }> }[] = [
    { id: "titles", label: "Title Generator", icon: Wand2 },
    { id: "tags", label: "Tag Generator", icon: Tag },
    { id: "description", label: "Description Writer", icon: FileText },
  ];

  return (
    <AppLayout activePath="/studio">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {/* Sub-tabs */}
        <div style={{ display: "flex", gap: 6, background: "rgba(255,255,255,0.04)", padding: 5, borderRadius: 12, border: "1px solid rgba(255,255,255,0.07)", alignSelf: "flex-start", flexWrap: "wrap" }}>
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setActiveTab(id)} style={{
              display: "flex", alignItems: "center", gap: 7, padding: "8px 16px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", border: "none",
              background: activeTab === id ? "#f5c518" : "transparent",
              color: activeTab === id ? "#000" : "#94a3b8", transition: "all 0.18s",
            }}>
              <Icon size={14} />{label}
            </button>
          ))}
        </div>

        {/* Shared inputs */}
        <motion.div className="glass-card" key={activeTab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          {activeTab === "titles" && (
            <form onSubmit={handleTitles} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="card-header"><Wand2 size={14} className="card-icon" /><span>AI Title Generator</span></div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b", display: "block", marginBottom: 5 }}>VIDEO TOPIC *</label>
                  <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. How to edit videos on iPhone" className="search-input" style={{ width: "100%", padding: "9px 12px", borderRadius: 8, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#e2e8f0", fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b", display: "block", marginBottom: 5 }}>YOUR NICHE (optional)</label>
                  <input value={niche} onChange={(e) => setNiche(e.target.value)} placeholder="e.g. tech tutorials" className="search-input" style={{ width: "100%", padding: "9px 12px", borderRadius: 8, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#e2e8f0", fontSize: 13 }} />
                </div>
              </div>
              <motion.button type="submit" className="search-btn" disabled={!topic.trim() || titlesMutation.isPending} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} style={{ alignSelf: "flex-start", padding: "9px 24px" }}>
                {titlesMutation.isPending ? <span className="loading-dots">Generating<span>.</span><span>.</span><span>.</span></span> : "Generate 12 Titles"}
              </motion.button>
            </form>
          )}
          {activeTab === "tags" && (
            <form onSubmit={handleTags} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="card-header"><Tag size={14} className="card-icon" /><span>AI Tag Generator</span></div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b", display: "block", marginBottom: 5 }}>TOPIC / KEYWORD *</label>
                  <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. beginner guitar lessons" className="search-input" style={{ width: "100%", padding: "9px 12px", borderRadius: 8, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#e2e8f0", fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b", display: "block", marginBottom: 5 }}>VIDEO TITLE (optional)</label>
                  <input value={videoTitle} onChange={(e) => setVideoTitle(e.target.value)} placeholder="Paste your video title" className="search-input" style={{ width: "100%", padding: "9px 12px", borderRadius: 8, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#e2e8f0", fontSize: 13 }} />
                </div>
              </div>
              <motion.button type="submit" className="search-btn" disabled={!topic.trim() || tagsMutation.isPending} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} style={{ alignSelf: "flex-start", padding: "9px 24px" }}>
                {tagsMutation.isPending ? <span className="loading-dots">Generating<span>.</span><span>.</span><span>.</span></span> : "Generate Tags"}
              </motion.button>
            </form>
          )}
          {activeTab === "description" && (
            <form onSubmit={handleDesc} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="card-header"><FileText size={14} className="card-icon" /><span>AI Description Writer</span></div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b", display: "block", marginBottom: 5 }}>TOPIC *</label>
                  <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. budget travel tips" className="search-input" style={{ width: "100%", padding: "9px 12px", borderRadius: 8, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#e2e8f0", fontSize: 13 }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b", display: "block", marginBottom: 5 }}>VIDEO TITLE *</label>
                  <input value={videoTitle} onChange={(e) => setVideoTitle(e.target.value)} placeholder="Your exact video title" className="search-input" style={{ width: "100%", padding: "9px 12px", borderRadius: 8, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#e2e8f0", fontSize: 13 }} />
                </div>
              </div>
              <div>
                <label style={{ fontSize: 11, color: "#64748b", display: "block", marginBottom: 5 }}>KEY POINTS (one per line, optional)</label>
                <textarea value={keyPoints} onChange={(e) => setKeyPoints(e.target.value)} placeholder={"My #1 budget hack\nBest apps for travel\nHow to find cheap flights"} rows={3} style={{ width: "100%", padding: "9px 12px", borderRadius: 8, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "#e2e8f0", fontSize: 13, resize: "vertical", fontFamily: "inherit" }} />
              </div>
              <motion.button type="submit" className="search-btn" disabled={!topic.trim() || descMutation.isPending} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} style={{ alignSelf: "flex-start", padding: "9px 24px" }}>
                {descMutation.isPending ? <span className="loading-dots">Writing<span>.</span><span>.</span><span>.</span></span> : "Write Description"}
              </motion.button>
            </form>
          )}
        </motion.div>

        {/* Error */}
        {(titlesMutation.isError || tagsMutation.isError || descMutation.isError) && (
          <div className="error-box">
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}><AlertCircle size={16} style={{ color: "#f87171" }} /><p className="error-title">Generation Failed</p></div>
            <p className="error-msg">{(titlesMutation.error || tagsMutation.error || descMutation.error)?.message}</p>
          </div>
        )}

        {/* Titles results */}
        <AnimatePresence>
          {activeTab === "titles" && titlesMutation.data && (
            <motion.div key="titles-result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {titlesMutation.data.titles.map((t, i) => (
                <motion.div key={i} className="glass-card" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                  style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <span style={{ minWidth: 24, height: 24, borderRadius: 7, background: "#f5c51818", border: "1px solid #f5c51830", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "#f5c518", flexShrink: 0 }}>{i + 1}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 13.5, fontWeight: 600, color: "#e2e8f0", margin: "0 0 6px" }}>{t.title}</p>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <span style={{ fontSize: 10, color: "#60a5fa", background: "#60a5fa15", border: "1px solid #60a5fa25", borderRadius: 99, padding: "2px 8px" }}>{t.style}</span>
                      <div style={{ flex: 1, maxWidth: 140 }}><CtrBar score={t.ctrScore} /></div>
                      <span style={{ fontSize: 10, color: "#64748b" }}>CTR Score</span>
                    </div>
                  </div>
                  <CopyBtn text={t.title} />
                </motion.div>
              ))}
            </motion.div>
          )}

          {activeTab === "tags" && tagsMutation.data && (
            <motion.div key="tags-result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {[
                { label: "Primary Tags", tags: tagsMutation.data.primaryTags, color: "#f5c518" },
                { label: "Secondary Tags", tags: tagsMutation.data.secondaryTags, color: "#60a5fa" },
                { label: "Long-Tail Tags", tags: tagsMutation.data.longTailTags, color: "#a78bfa" },
              ].map(({ label, tags, color }) => (
                <motion.div key={label} className="glass-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.07em" }}>{label}</span>
                    <CopyBtn text={tags.join(", ")} />
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {tags.map((tag) => <TagPill key={tag} tag={tag} color={color} />)}
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}

          {activeTab === "description" && descMutation.data && (
            <motion.div key="desc-result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <motion.div className="glass-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <div className="card-header" style={{ margin: 0 }}><FileText size={14} className="card-icon" /><span>Generated Description</span></div>
                  <CopyBtn text={descMutation.data.description} />
                </div>
                <pre style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.7, whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{descMutation.data.description}</pre>
              </motion.div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                <motion.div className="glass-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                  <div className="card-header" style={{ marginBottom: 10 }}><Tag size={14} className="card-icon" /><span>Hashtags</span></div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {descMutation.data.hashtags.map((h) => <TagPill key={h} tag={h} color="#22c55e" />)}
                  </div>
                </motion.div>
                <motion.div className="glass-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
                  <div className="card-header" style={{ marginBottom: 10 }}><Zap size={14} className="card-icon" /><span>SEO Tips</span></div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {descMutation.data.seoTips.map((tip, i) => (
                      <div key={i} style={{ fontSize: 12.5, color: "#cbd5e1", padding: "5px 10px", background: "rgba(96,165,250,0.06)", borderRadius: 7, borderLeft: "2px solid #60a5fa" }}>{tip}</div>
                    ))}
                  </div>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AppLayout>
  );
}
