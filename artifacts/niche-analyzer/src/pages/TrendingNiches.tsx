import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Flame, TrendingUp, Eye, Clock, Users, Zap, Lightbulb,
  ChevronDown, ChevronUp, ExternalLink, Globe, RefreshCw,
  DollarSign, Calendar, Target, BookOpen, Play, Star,
  AlertTriangle,
} from "lucide-react";
import { useGetTrendingNiches } from "@workspace/api-client-react";
import type { TrendingNicheItem } from "@workspace/api-client-react";
import AppLayout from "@/components/AppLayout";

function fmt(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

function fmtVph(vph: number): string {
  if (vph >= 1000) return `${(vph / 1000).toFixed(1)}K/hr`;
  return `${Math.round(vph)}/hr`;
}

function ScoreRing({ score, color, size = 56 }: { score: number; color: string; size?: number }) {
  const r = (size - 10) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={6} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={6}
          strokeDasharray={`${dash} ${circ}`} strokeLinecap="round" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontSize: size * 0.26, fontWeight: 800, color }}>{score}</span>
      </div>
    </div>
  );
}

function CompBadge({ level }: { level: string }) {
  const color = level === "low" ? "#22c55e" : level === "medium" ? "#f59e0b" : level === "high" ? "#ef4444" : "#dc2626";
  const label = level === "very high" ? "Very High" : level.charAt(0).toUpperCase() + level.slice(1);
  return (
    <span style={{ fontSize: 10, fontWeight: 700, color, background: `${color}15`, border: `1px solid ${color}35`, borderRadius: 99, padding: "2px 8px" }}>
      {label} Competition
    </span>
  );
}

function BlueprintSection({ icon: Icon, title, color, children }: {
  icon: React.ElementType; title: string; color: string; children: React.ReactNode;
}) {
  return (
    <div style={{ padding: "14px 16px", background: "rgba(255,255,255,0.03)", borderRadius: 10, border: `1px solid rgba(255,255,255,0.06)` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10 }}>
        <Icon size={13} style={{ color }} />
        <span style={{ fontSize: 11, fontWeight: 700, color, textTransform: "uppercase", letterSpacing: "0.07em" }}>{title}</span>
      </div>
      {children}
    </div>
  );
}

function NicheCard({ niche, index }: { niche: TrendingNicheItem; index: number }) {
  const [expanded, setExpanded] = useState(false);

  const trendColor = niche.trendScore >= 75 ? "#ef4444" : niche.trendScore >= 50 ? "#f59e0b" : "#60a5fa";
  const momentumColor = niche.momentumScore >= 75 ? "#22c55e" : niche.momentumScore >= 50 ? "#f59e0b" : "#94a3b8";

  return (
    <motion.div
      className="glass-card"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      style={{ border: `1px solid ${trendColor}25`, padding: 0, overflow: "hidden" }}
    >
      {/* Card Header */}
      <div style={{ padding: "18px 20px" }}>
        <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
          {/* Scores */}
          <div style={{ display: "flex", gap: 10, flexShrink: 0 }}>
            <div style={{ textAlign: "center" }}>
              <ScoreRing score={niche.trendScore} color={trendColor} />
              <p style={{ fontSize: 9, color: "#64748b", marginTop: 3, textTransform: "uppercase", letterSpacing: "0.05em" }}>Trend</p>
            </div>
            <div style={{ textAlign: "center" }}>
              <ScoreRing score={niche.momentumScore} color={momentumColor} />
              <p style={{ fontSize: 9, color: "#64748b", marginTop: 3, textTransform: "uppercase", letterSpacing: "0.05em" }}>Momentum</p>
            </div>
          </div>

          {/* Main info */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
              <span style={{ fontSize: 10, color: trendColor, background: `${trendColor}15`, border: `1px solid ${trendColor}30`, borderRadius: 99, padding: "2px 9px", fontWeight: 700 }}>
                #{index + 1} Trending
              </span>
              <span style={{ fontSize: 10, color: "#64748b", background: "rgba(255,255,255,0.05)", borderRadius: 99, padding: "2px 9px" }}>{niche.category}</span>
              <CompBadge level={niche.competitionLevel} />
            </div>
            <h3 style={{ fontSize: 17, fontWeight: 800, color: "#f0f4ff", margin: "0 0 6px", lineHeight: 1.25 }}>{niche.nicheName}</h3>
            <p style={{ fontSize: 12.5, color: "#94a3b8", lineHeight: 1.55, margin: "0 0 12px" }}>{niche.whyTrending}</p>

            {/* Real stats row */}
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              {[
                { icon: Eye, label: fmt(niche.totalViewsLast7Days) + " views", color: "#60a5fa" },
                { icon: Zap, label: fmtVph(niche.avgVph) + " avg VPH", color: "#f59e0b" },
                { icon: TrendingUp, label: fmtVph(niche.peakVph) + " peak VPH", color: "#ef4444" },
                { icon: Play, label: `${niche.uploadsLast7Days} uploads/7d`, color: "#a78bfa" },
                { icon: Users, label: fmt(niche.avgSubscribersOfTopChannels) + " avg subs", color: "#22c55e" },
              ].map(({ icon: Icon, label, color }) => (
                <span key={label} style={{ fontSize: 11, color: "#94a3b8", display: "flex", alignItems: "center", gap: 4 }}>
                  <Icon size={11} style={{ color }} />{label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Top video thumbnails preview */}
        {niche.topVideos.length > 0 && (
          <div style={{ marginTop: 14, display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>
            {niche.topVideos.slice(0, 5).map((video) => (
              <a key={video.videoId} href={`https://youtube.com/watch?v=${video.videoId}`} target="_blank" rel="noopener noreferrer"
                style={{ position: "relative", flexShrink: 0, display: "block" }}>
                <img src={video.thumbnailUrl} alt={video.title} title={video.title}
                  style={{ width: 110, height: 62, objectFit: "cover", borderRadius: 6, display: "block", border: "1px solid rgba(255,255,255,0.08)" }} />
                <div style={{ position: "absolute", bottom: 3, right: 3, background: "rgba(0,0,0,0.8)", color: "#fff", fontSize: 8, padding: "1px 4px", borderRadius: 3, fontWeight: 700 }}>
                  {fmt(video.viewCount)}
                </div>
                <div style={{ position: "absolute", top: 3, left: 3, background: `${trendColor}cc`, color: "#fff", fontSize: 8, padding: "1px 4px", borderRadius: 3, fontWeight: 700 }}>
                  {fmtVph(video.vph)}
                </div>
              </a>
            ))}
          </div>
        )}

        {/* Expand button */}
        <button
          onClick={() => setExpanded(!expanded)}
          style={{
            marginTop: 14, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
            padding: "9px 0", borderRadius: 8, background: expanded ? `${trendColor}15` : "rgba(255,255,255,0.04)",
            border: `1px solid ${expanded ? trendColor + "40" : "rgba(255,255,255,0.08)"}`,
            color: expanded ? trendColor : "#64748b", fontSize: 12, fontWeight: 700, cursor: "pointer", transition: "all 0.18s",
          }}
        >
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          {expanded ? "Hide Channel Blueprint" : "View Full Channel Replication Blueprint"}
        </button>
      </div>

      {/* Blueprint Panel */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            style={{ overflow: "hidden", borderTop: `1px solid ${trendColor}20` }}
          >
            <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: 14 }}>

              {/* Channel Concept + Audience */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                <BlueprintSection icon={Star} title="Channel Concept" color="#f5c518">
                  <p style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.6, margin: 0 }}>{niche.blueprint.channelConcept}</p>
                </BlueprintSection>
                <BlueprintSection icon={Target} title="Target Audience" color="#60a5fa">
                  <p style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.6, margin: 0 }}>{niche.blueprint.targetAudience}</p>
                </BlueprintSection>
                <BlueprintSection icon={Calendar} title="Posting Schedule" color="#a78bfa">
                  <p style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.6, margin: 0 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: "#a78bfa", display: "block", marginBottom: 4 }}>Format: {niche.blueprint.contentFormat}</span>
                    {niche.blueprint.postingSchedule}
                  </p>
                </BlueprintSection>
              </div>

              {/* First 5 Video Ideas */}
              <BlueprintSection icon={Play} title="Your First 5 Videos — Ready to Film" color="#22c55e">
                <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                  {niche.blueprint.firstVideoIdeas.map((idea, i) => (
                    <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}
                      style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 10px", background: "rgba(34,197,94,0.06)", borderRadius: 8, border: "1px solid rgba(34,197,94,0.15)" }}>
                      <span style={{ minWidth: 22, height: 22, borderRadius: 6, background: "#22c55e20", border: "1px solid #22c55e40", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "#22c55e", flexShrink: 0 }}>{i + 1}</span>
                      <span style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.4, fontWeight: 500 }}>{idea}</span>
                    </motion.div>
                  ))}
                </div>
              </BlueprintSection>

              {/* Title Formulas + Thumbnail Strategy */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
                <BlueprintSection icon={Lightbulb} title="Proven Title Formulas" color="#f59e0b">
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {niche.blueprint.titleFormulas.map((formula, i) => (
                      <div key={i} style={{ fontSize: 12.5, color: "#e2e8f0", padding: "6px 10px", background: "rgba(245,158,11,0.07)", borderRadius: 7, borderLeft: "2px solid #f59e0b", lineHeight: 1.4 }}>
                        {formula}
                      </div>
                    ))}
                  </div>
                </BlueprintSection>
                <BlueprintSection icon={Eye} title="Thumbnail Strategy" color="#ec4899">
                  <p style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.6, margin: 0 }}>{niche.blueprint.thumbnailStrategy}</p>
                </BlueprintSection>
              </div>

              {/* Monetization */}
              <BlueprintSection icon={DollarSign} title="Monetization Path" color="#22c55e">
                <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "8px 16px", alignItems: "start" }}>
                  <span style={{ fontSize: 11, color: "#64748b", fontWeight: 600, paddingTop: 2 }}>Strategy</span>
                  <p style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.6, margin: 0 }}>{niche.blueprint.monetizationPath}</p>
                  <span style={{ fontSize: 11, color: "#64748b", fontWeight: 600, paddingTop: 2 }}>Timeline</span>
                  <p style={{ fontSize: 13, color: "#22c55e", lineHeight: 1.5, margin: 0, fontWeight: 600 }}>{niche.blueprint.timeToFirstRevenue}</p>
                </div>
              </BlueprintSection>

              {/* Quick Wins */}
              <BlueprintSection icon={Zap} title="Quick Wins — Do This Week" color="#fbbf24">
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {niche.blueprint.quickWins.map((win, i) => (
                    <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                      <span style={{ fontSize: 12, color: "#fbbf24", flexShrink: 0, marginTop: 1 }}>⚡</span>
                      <span style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.5 }}>{win}</span>
                    </div>
                  ))}
                </div>
              </BlueprintSection>

              {/* Channels to Study */}
              {niche.blueprint.channelsToStudy.length > 0 && (
                <BlueprintSection icon={BookOpen} title="Channels to Study & Replicate" color="#60a5fa">
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {niche.blueprint.channelsToStudy.map((ch, i) => (
                      <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 10px", background: "rgba(96,165,250,0.06)", borderRadius: 8, border: "1px solid rgba(96,165,250,0.12)" }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: "#e2e8f0" }}>{ch.name}</span>
                            <a href={`https://youtube.com/${ch.handle}`} target="_blank" rel="noopener noreferrer"
                              style={{ fontSize: 11, color: "#60a5fa", display: "flex", alignItems: "center", gap: 2 }}>
                              {ch.handle} <ExternalLink size={10} />
                            </a>
                          </div>
                          <p style={{ fontSize: 12, color: "#94a3b8", margin: 0, lineHeight: 1.5 }}>{ch.why}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </BlueprintSection>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function TrendingNiches() {
  const [region, setRegion] = useState("US");
  const { data: report, isLoading, isError, error, refetch, isFetching } = useGetTrendingNiches(
    { region },
    { query: { staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false } }
  );

  const REGIONS = ["US", "GB", "IN", "CA", "AU", "NG", "PH", "PK", "BR", "DE"];

  return (
    <AppLayout activePath="/trending-niches" searchSlot={
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        <Globe size={13} style={{ color: "#64748b" }} />
        <span style={{ fontSize: 12, color: "#64748b", whiteSpace: "nowrap" }}>Region:</span>
        <select value={region} onChange={(e) => setRegion(e.target.value)} style={{
          background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", color: "#e2e8f0",
          borderRadius: 8, padding: "6px 10px", fontSize: 12, cursor: "pointer", outline: "none",
        }}>
          {REGIONS.map((r) => <option key={r} value={r} style={{ background: "#1a1a2e" }}>{r}</option>)}
        </select>
        <motion.button
          onClick={() => refetch()}
          disabled={isFetching}
          whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
          style={{
            display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", borderRadius: 8,
            background: "rgba(245,197,24,0.12)", border: "1px solid rgba(245,197,24,0.3)", color: "#f5c518",
            fontSize: 12, fontWeight: 700, cursor: isFetching ? "not-allowed" : "pointer", opacity: isFetching ? 0.6 : 1,
          }}
        >
          <RefreshCw size={12} style={{ animation: isFetching ? "spin 1s linear infinite" : "none" }} />
          Refresh
        </motion.button>
      </div>
    }>
      <AnimatePresence mode="wait">
        {isLoading && (
          <motion.div key="loading" className="na3d-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="loading-orb" />
            <div>
              <p className="loading-title">Scanning YouTube Trends</p>
              <p className="loading-sub">Fetching mostPopular videos across 10 categories + computing real VPH for every video uploaded in the last 7 days…</p>
            </div>
          </motion.div>
        )}

        {isError && !isLoading && (
          <motion.div key="error" className="na3d-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="error-box">
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <AlertTriangle size={18} style={{ color: "#f87171" }} />
                <p className="error-title">Scan Failed</p>
              </div>
              <p className="error-msg">{(error as Error)?.message ?? "Unknown error"}</p>
            </div>
          </motion.div>
        )}

        {report && !isLoading && (
          <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {/* Quota notice banner */}
            {report.totalVideosScanned === 0 && (
              <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} style={{
                display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 16,
                padding: "12px 16px", background: "rgba(245,197,24,0.07)", borderRadius: 10,
                border: "1px solid rgba(245,197,24,0.2)",
              }}>
                <AlertTriangle size={15} style={{ color: "#f5c518", flexShrink: 0, marginTop: 1 }} />
                <div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#f5c518" }}>Showing curated sample blueprints</span>
                  <span style={{ fontSize: 11, color: "#94a3b8", marginLeft: 6 }}>
                    YouTube API quota is refreshing (resets daily at midnight PT) — these are hand-picked high-opportunity niches with full AI-generated blueprints. Live data resumes automatically once quota resets.
                  </span>
                </div>
              </motion.div>
            )}

            {/* Header stats bar */}
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} style={{
              display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", marginBottom: 20,
              padding: "12px 16px", background: "rgba(255,255,255,0.03)", borderRadius: 10, border: "1px solid rgba(255,255,255,0.07)",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <Flame size={16} style={{ color: "#ef4444" }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: "#f0f4ff" }}>
                  {report.totalVideosScanned > 0 ? "Real-Time Trending Niches" : "Top Opportunity Niches"}
                </span>
              </div>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginLeft: "auto" }}>
                {report.totalVideosScanned > 0 && (
                  <span style={{ fontSize: 11, color: "#64748b" }}>
                    <span style={{ color: "#f5c518", fontWeight: 700 }}>{report.totalVideosScanned}</span> videos scanned
                  </span>
                )}
                <span style={{ fontSize: 11, color: "#64748b" }}>
                  <span style={{ color: "#22c55e", fontWeight: 700 }}>{report.niches.length}</span> niches found
                </span>
                <span style={{ fontSize: 11, color: "#64748b" }}>
                  Region: <span style={{ color: "#60a5fa", fontWeight: 700 }}>{report.region}</span>
                </span>
                <span style={{ fontSize: 11, color: "#64748b" }}>
                  Updated: <span style={{ color: "#94a3b8" }}>{new Date(report.scannedAt).toLocaleTimeString()}</span>
                </span>
              </div>
            </motion.div>

            {/* Legend */}
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16, fontSize: 11, color: "#64748b" }}>
              <span><span style={{ color: "#ef4444", fontWeight: 700 }}>Trend Score</span> = VPH × total views × upload velocity</span>
              <span>•</span>
              <span><span style={{ color: "#22c55e", fontWeight: 700 }}>Momentum</span> = peak views-per-hour of top video</span>
              {report.totalVideosScanned > 0 && <><span>•</span><span>All data live from YouTube API</span></>}
            </div>

            {/* Niche cards */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {report.niches.map((niche, i) => (
                <NicheCard key={niche.nicheId} niche={niche} index={i} />
              ))}
            </div>

            {/* Disclaimer */}
            <p style={{ fontSize: 11, color: "#475569", marginTop: 20, textAlign: "center", lineHeight: 1.6 }}>
              Data sourced from YouTube Data API v3 — mostPopular chart across 10 categories + recent high-velocity videos for {report.region}.
              VPH = views ÷ hours since published. Refreshes on demand.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
}
