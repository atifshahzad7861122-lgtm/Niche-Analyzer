import { useState } from "react";
import { motion } from "framer-motion";
import {
  Users, Eye, ThumbsUp, Video, Calendar, Clock, TrendingUp,
  Zap, Target, Lightbulb, BarChart3, Star, CheckCircle2,
  AlertCircle, ExternalLink,
} from "lucide-react";
import type { ChannelRoadmapReport } from "@workspace/api-client-react";
import MonetizationCard from "./MonetizationCard";

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function Card({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={`glass-card ${className}`}
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

function CardHeader({ icon: Icon, title }: { icon: React.ComponentType<{ size: number }>; title: string }) {
  return (
    <div className="card-header">
      <Icon size={14} className="card-icon" />
      <span>{title}</span>
    </div>
  );
}

function StatPill({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
      <span style={{ fontSize: 22, fontWeight: 700, color: "#f5c518", fontVariantNumeric: "tabular-nums" }}>{value}</span>
      <span style={{ fontSize: 11, color: "#a0aec0", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</span>
      {sub && <span style={{ fontSize: 10, color: "#718096" }}>{sub}</span>}
    </div>
  );
}

function ListItem({ text, index, color = "#f5c518" }: { text: string; index: number; color?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.05 * index, duration: 0.35 }}
      style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "7px 0", borderBottom: "1px solid rgba(255,255,255,0.04)" }}
    >
      <span style={{
        minWidth: 22, height: 22, borderRadius: 6, background: `${color}22`,
        border: `1px solid ${color}44`, display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 11, fontWeight: 700, color, flexShrink: 0,
      }}>{index + 1}</span>
      <span style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.5 }}>{text}</span>
    </motion.div>
  );
}

export default function ChannelReport({ report }: { report: ChannelRoadmapReport }) {
  const { roadmap } = report;
  const [imgError, setImgError] = useState(false);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

      {/* Channel Hero */}
      <Card delay={0.05}>
        <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
          {report.avatarUrl && !imgError ? (
            <img
              src={report.avatarUrl}
              alt={report.channelName}
              onError={() => setImgError(true)}
              style={{ width: 72, height: 72, borderRadius: "50%", border: "3px solid #f5c51844", objectFit: "cover", flexShrink: 0 }}
            />
          ) : (
            <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#1a1d2e", border: "3px solid #f5c51844", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <Users size={28} style={{ color: "#f5c518" }} />
            </div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: "#f0f4ff", margin: 0 }}>{report.channelName}</h2>
              {report.handle && (
                <span style={{ fontSize: 13, color: "#f5c518", background: "#f5c51815", padding: "2px 10px", borderRadius: 99, border: "1px solid #f5c51830" }}>
                  {report.handle}
                </span>
              )}
              <a
                href={`https://youtube.com/channel/${report.channelId}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "#60a5fa", display: "flex", alignItems: "center", gap: 4, fontSize: 12 }}
              >
                <ExternalLink size={12} /> View Channel
              </a>
            </div>
            <p style={{ fontSize: 12, color: "#94a3b8", marginTop: 6, lineHeight: 1.5, maxWidth: 600 }}>
              {report.roadmap.niche}
            </p>
          </div>
        </div>

        {/* Stat row */}
        <div style={{ display: "flex", gap: 0, marginTop: 20, borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: 18 }}>
          {[
            { label: "Subscribers", value: fmt(report.subscriberCount) },
            { label: "Total Views", value: fmt(report.totalViews) },
            { label: "Videos", value: fmt(report.videoCount) },
            { label: "Avg Views", value: fmt(Math.round(report.averageViews)) },
            { label: "Avg Likes", value: fmt(Math.round(report.averageLikes)) },
            { label: "Engagement", value: `${report.averageEngagementRate}%` },
          ].map((s, i) => (
            <div key={s.label} style={{ flex: 1, textAlign: "center", borderRight: i < 5 ? "1px solid rgba(255,255,255,0.07)" : "none", padding: "0 8px" }}>
              <StatPill label={s.label} value={s.value} />
            </div>
          ))}
        </div>

        {/* Meta row */}
        <div style={{ display: "flex", gap: 20, marginTop: 14, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#94a3b8" }}>
            <Clock size={12} style={{ color: "#f5c518" }} />
            Upload frequency: <strong style={{ color: "#e2e8f0" }}>{report.uploadFrequency}</strong>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#94a3b8" }}>
            <Calendar size={12} style={{ color: "#f5c518" }} />
            Joined: <strong style={{ color: "#e2e8f0" }}>{new Date(report.joinedAt).getFullYear()}</strong>
          </div>
        </div>
      </Card>

      {/* Monetization Status */}
      {report.monetizationStatus && (
        <MonetizationCard status={report.monetizationStatus} />
      )}

      {/* Summary */}
      <Card delay={0.1}>
        <CardHeader icon={Star} title="Channel Summary" />
        <p style={{ fontSize: 14, color: "#cbd5e1", lineHeight: 1.7, marginTop: 10 }}>{roadmap.summary}</p>
      </Card>

      {/* Strengths & Gaps */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
        <Card delay={0.15}>
          <CardHeader icon={CheckCircle2} title="Current Strengths" />
          <div style={{ marginTop: 8 }}>
            {roadmap.currentStrengths.map((s, i) => (
              <ListItem key={i} text={s} index={i} color="#22c55e" />
            ))}
          </div>
        </Card>
        <Card delay={0.2}>
          <CardHeader icon={AlertCircle} title="Content Gaps" />
          <div style={{ marginTop: 8 }}>
            {roadmap.contentGaps.map((g, i) => (
              <ListItem key={i} text={g} index={i} color="#f59e0b" />
            ))}
          </div>
        </Card>
      </div>

      {/* Growth Strategy */}
      <Card delay={0.22}>
        <CardHeader icon={TrendingUp} title="Growth Strategy" />
        <div style={{ marginTop: 8 }}>
          {roadmap.growthStrategy.map((step, i) => (
            <ListItem key={i} text={step} index={i} color="#60a5fa" />
          ))}
        </div>
      </Card>

      {/* Content Calendar & Monetization */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
        <Card delay={0.25}>
          <CardHeader icon={Calendar} title="Content Calendar" />
          <p style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.7, marginTop: 10 }}>{roadmap.contentCalendar}</p>
        </Card>
        <Card delay={0.28}>
          <CardHeader icon={Zap} title="Monetization Plan" />
          <p style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.7, marginTop: 10 }}>{roadmap.monetizationPlan}</p>
        </Card>
      </div>

      {/* Video Ideas */}
      <Card delay={0.3} className="ideas-card">
        <CardHeader icon={Lightbulb} title="10 Video Ideas for This Channel" />
        <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 0 }}>
          {roadmap.videoIdeas.map((idea, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 + i * 0.04, duration: 0.3 }}
              style={{
                display: "flex", gap: 12, alignItems: "flex-start",
                padding: "9px 0",
                borderBottom: i < roadmap.videoIdeas.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none",
              }}
            >
              <span style={{
                minWidth: 24, height: 24, borderRadius: 7, background: "#f5c51818",
                border: "1px solid #f5c51835", display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: 11, fontWeight: 700, color: "#f5c518", flexShrink: 0,
              }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.5 }}>{idea}</span>
            </motion.div>
          ))}
        </div>
      </Card>

      {/* Growth Timeline & Final Verdict */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
        <Card delay={0.35}>
          <CardHeader icon={BarChart3} title="Growth Timeline" />
          <p style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.7, marginTop: 10 }}>{roadmap.estimatedGrowthTimeline}</p>
        </Card>
        <Card delay={0.38}>
          <CardHeader icon={Target} title="Final Verdict" />
          <p style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.7, marginTop: 10 }}>{roadmap.finalVerdict}</p>
        </Card>
      </div>

      {/* Top Videos */}
      {report.topVideos.length > 0 && (
        <div>
          <div className="na3d-section-header" style={{ marginBottom: 12 }}>
            <h2 className="na3d-section-title">Top Performing Videos</h2>
            <span className="na3d-section-badge">
              <Eye size={11} style={{ display: "inline", marginRight: 4 }} />
              By Views
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 }}>
            {report.topVideos.slice(0, 6).map((video, i) => (
              <motion.a
                key={video.videoId}
                href={`https://youtube.com/watch?v=${video.videoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="glass-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 + i * 0.06, duration: 0.4 }}
                style={{ display: "block", textDecoration: "none", padding: 0, overflow: "hidden" }}
              >
                <div style={{ position: "relative" }}>
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover", display: "block" }}
                  />
                  {video.duration && (
                    <span style={{
                      position: "absolute", bottom: 6, right: 6,
                      background: "rgba(0,0,0,0.85)", color: "#fff",
                      fontSize: 11, padding: "2px 6px", borderRadius: 4, fontWeight: 600,
                    }}>{video.duration}</span>
                  )}
                  <span style={{
                    position: "absolute", top: 6, left: 6,
                    background: "#f5c518", color: "#000",
                    fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 99,
                  }}>#{i + 1}</span>
                </div>
                <div style={{ padding: "10px 12px 12px" }}>
                  <p style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", lineHeight: 1.4, margin: 0, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {video.title}
                  </p>
                  <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
                    {video.viewCount != null && (
                      <span style={{ fontSize: 12, color: "#94a3b8", display: "flex", alignItems: "center", gap: 4 }}>
                        <Eye size={11} />{fmt(video.viewCount)}
                      </span>
                    )}
                    {video.likeCount != null && (
                      <span style={{ fontSize: 12, color: "#94a3b8", display: "flex", alignItems: "center", gap: 4 }}>
                        <ThumbsUp size={11} />{fmt(video.likeCount)}
                      </span>
                    )}
                  </div>
                </div>
              </motion.a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
