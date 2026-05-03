import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { NicheReport } from "@workspace/api-client-react";
import {
  TrendingUp, Eye, Users, Zap, Target, Star, ChevronRight,
  BarChart3, Lightbulb, Trophy, Layers, ThumbsUp,
} from "lucide-react";

function Card3D({ children, className = "", delay = 0, tiltable = false }: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  tiltable?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!tiltable || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const cx = e.clientX - rect.left - rect.width / 2;
    const cy = e.clientY - rect.top - rect.height / 2;
    setTilt({ x: (cy / 50) * -8, y: (cx / 50) * 8 });
  };
  const handleMouseLeave = () => setTilt({ x: 0, y: 0 });

  return (
    <motion.div
      ref={ref}
      className={`glass-card ${className}`}
      initial={{ opacity: 0, y: 36, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] }}
      style={{
        rotateX: tiltable ? tilt.x : 0,
        rotateY: tiltable ? tilt.y : 0,
        transformPerspective: 800,
        transition: "box-shadow 0.2s",
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {children}
    </motion.div>
  );
}

function StatBadge({ icon: Icon, label, value, color }: {
  icon: React.ComponentType<{ size: number }>;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <motion.div
      className="stat-badge"
      whileHover={{ scale: 1.04, y: -2 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
    >
      <div className="stat-icon" style={{ color }}>
        <Icon size={16} />
      </div>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
      </div>
    </motion.div>
  );
}

function TrendPill({ status }: { status: string }) {
  const s = status.toLowerCase();
  const color = s.includes("grow") ? "#4ade80" : s.includes("declin") ? "#f87171" : "#60a5fa";
  const bg = s.includes("grow") ? "rgba(74,222,128,0.12)" : s.includes("declin") ? "rgba(248,113,113,0.12)" : "rgba(96,165,250,0.12)";
  const label = s.includes("grow") ? "Growing" : s.includes("declin") ? "Declining" : "Stable";
  return (
    <span className="trend-pill" style={{ color, background: bg, borderColor: `${color}30` }}>
      <TrendingUp size={11} />
      {label}
    </span>
  );
}

function LevelBar({ level, delay = 0.8 }: { level: string; delay?: number }) {
  const levels = ["low", "medium", "high", "very high"];
  const idx = Math.max(0, levels.indexOf(level.toLowerCase()));
  const pct = ((idx + 1) / levels.length) * 100;
  const colors = ["#4ade80", "#facc15", "#fb923c", "#f87171"];
  return (
    <div className="level-bar-wrap">
      <div className="level-bar-track">
        <motion.div
          className="level-bar-fill"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1, delay, ease: "easeOut" }}
          style={{ background: colors[idx] ?? colors[1] }}
        />
      </div>
      <span className="level-label" style={{ color: colors[idx] ?? colors[1] }}>
        {level.charAt(0).toUpperCase() + level.slice(1)}
      </span>
    </div>
  );
}

function CounterNumber({ value, delay = 0 }: { value: number; delay?: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    setDisplay(0);
    const timer = setTimeout(() => {
      let current = 0;
      const step = value / 60;
      const interval = setInterval(() => {
        current += step;
        if (current >= value) { setDisplay(value); clearInterval(interval); }
        else setDisplay(Math.floor(current));
      }, 16);
      return () => clearInterval(interval);
    }, delay * 1000);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return <>{display.toLocaleString()}</>;
}

function fmtNum(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
}

function parseDur(iso: string) {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return iso;
  const h = parseInt(m[1] ?? "0");
  const min = parseInt(m[2] ?? "0");
  const s = parseInt(m[3] ?? "0");
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${min}:${String(s).padStart(2, "0")}`;
}

export default function NicheReportView({ report }: { report: NicheReport }) {
  return (
    <>
      {/* Hero banner */}
      <motion.div
        className="hero-banner"
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, delay: 0.1 }}
      >
        <div className="hero-kw-label">Analyzing niche:</div>
        <h1 className="hero-kw">{report.keyword}</h1>
        <TrendPill status={report.trendStatus} />
      </motion.div>

      {/* Stat strip */}
      <motion.div
        className="stat-strip"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.25 }}
      >
        <StatBadge icon={Eye} label="Avg Views" value={fmtNum(report.avgViewsPerVideo)} color="#facc15" />
        <StatBadge icon={Users} label="Active Channels" value={String(report.channelCount.active)} color="#60a5fa" />
        <StatBadge icon={BarChart3} label="Avg Channel Size" value={`${fmtNum(report.avgChannelSize)} subs`} color="#a78bfa" />
        <StatBadge icon={Zap} label="Monetization" value={report.monetizationPotential} color="#4ade80" />
        <StatBadge icon={Layers} label="Best Format" value={report.bestFormat} color="#fb923c" />
      </motion.div>

      {/* 3-column grid */}
      <div className="main-grid">
        {/* Col 1 — Competition + Channels */}
        <div className="grid-col">
          <Card3D delay={0.1} tiltable>
            <div className="card-header">
              <Target size={14} className="card-icon" />
              <span>Competition</span>
            </div>
            <div className="card-section-label">Level</div>
            <LevelBar level={report.competitionLevel} delay={0.8} />
            <div className="card-section-label" style={{ marginTop: 12 }}>Video Quality Bar</div>
            <LevelBar level={report.videoQualityBar} delay={1.0} />
            <div className="card-section-label" style={{ marginTop: 12 }}>Monetization</div>
            <LevelBar level={report.monetizationPotential} delay={1.2} />
          </Card3D>

          <Card3D delay={0.2} tiltable>
            <div className="card-header">
              <Users size={14} className="card-icon" />
              <span>Channel Breakdown</span>
            </div>
            <div className="channel-donut-row">
              <div className="channel-donut">
                <svg viewBox="0 0 60 60" width="80" height="80">
                  <circle cx="30" cy="30" r="24" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
                  <circle cx="30" cy="30" r="24" fill="none" stroke="#4ade80" strokeWidth="8"
                    strokeDasharray={`${(report.channelCount.active / Math.max(report.channelCount.total, 1)) * 150.8} 150.8`}
                    strokeLinecap="round" transform="rotate(-90 30 30)" />
                  <circle cx="30" cy="30" r="24" fill="none" stroke="#f87171" strokeWidth="8"
                    strokeDasharray={`${(report.channelCount.dead / Math.max(report.channelCount.total, 1)) * 150.8} 150.8`}
                    strokeLinecap="round"
                    transform={`rotate(${(report.channelCount.active / Math.max(report.channelCount.total, 1)) * 360 - 90} 30 30)`}
                  />
                  <text x="30" y="34" textAnchor="middle" fontSize="11" fill="white" fontWeight="bold">
                    {report.channelCount.total}
                  </text>
                </svg>
              </div>
              <div className="channel-legend">
                <div className="legend-item"><span className="dot" style={{ background: "#4ade80" }} /><span>Active <b>{report.channelCount.active}</b></span></div>
                <div className="legend-item"><span className="dot" style={{ background: "#f87171" }} /><span>Dead <b>{report.channelCount.dead}</b></span></div>
                <div className="legend-item" style={{ marginTop: 4 }}>
                  <span style={{ fontSize: 10, color: "rgba(255,255,255,0.3)" }}>Avg Subs</span>
                  <b style={{ marginLeft: 4, fontSize: 12 }}>{fmtNum(report.avgChannelSize)}</b>
                </div>
              </div>
            </div>
          </Card3D>
        </div>

        {/* Col 2 — Video Ideas */}
        <div className="grid-col">
          <Card3D delay={0.15} className="ideas-card" tiltable>
            <div className="card-header">
              <Lightbulb size={14} className="card-icon yellow" />
              <span>10 Video Ideas</span>
            </div>
            <div className="ideas-list">
              {report.videoIdeas.map((idea, i) => (
                <motion.div
                  key={i}
                  className="idea-item"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.05 }}
                  whileHover={{ x: 4, backgroundColor: "rgba(250,204,21,0.06)" }}
                >
                  <span className="idea-num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="idea-text">{idea}</span>
                  <ChevronRight size={12} className="idea-arrow" />
                </motion.div>
              ))}
            </div>
          </Card3D>
        </div>

        {/* Col 3 — Sub-niches + Verdict */}
        <div className="grid-col">
          <Card3D delay={0.2} tiltable>
            <div className="card-header">
              <Star size={14} className="card-icon yellow" />
              <span>Top Sub-Niches</span>
            </div>
            <div className="subniche-tags">
              {report.topSubNiches.map((s, i) => (
                <motion.span
                  key={i}
                  className="subniche-tag"
                  initial={{ opacity: 0, scale: 0.82 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.4 + i * 0.07 }}
                  whileHover={{ scale: 1.06, y: -2 }}
                >
                  {s}
                </motion.span>
              ))}
            </div>

            <div className="card-section-label" style={{ marginTop: 14 }}>Title Patterns</div>
            <div className="patterns-list">
              {report.titlePatterns.slice(0, 3).map((p, i) => (
                <div key={i} className="pattern-item">
                  <span className="pattern-dot" />
                  <span>{p}</span>
                </div>
              ))}
            </div>
          </Card3D>

          <Card3D delay={0.3} tiltable>
            <div className="card-header">
              <Trophy size={14} className="card-icon yellow" />
              <span>Final Verdict</span>
            </div>
            <p className="verdict-text">{report.finalVerdict}</p>
            <div className="card-section-label" style={{ marginTop: 12 }}>Action Plan</div>
            <div className="action-list">
              {report.actionPlan.map((step, i) => (
                <motion.div
                  key={i}
                  className="action-item"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.7 + i * 0.07 }}
                >
                  <span className="action-num">{i + 1}</span>
                  <span>{step}</span>
                </motion.div>
              ))}
            </div>
          </Card3D>
        </div>
      </div>

      {/* Thumbnail + Length card */}
      <Card3D delay={0.35}>
        <div className="card-header">
          <Eye size={14} className="card-icon" />
          <span>Thumbnail Standard &amp; Best Video Length</span>
        </div>
        <div className="thumb-row">
          <div className="thumb-preview">
            <div className="thumb-bg" />
            <div className="thumb-text-overlay">
              {report.keyword.split(" ").slice(0, 2).join(" ").toUpperCase()}
            </div>
            <div className="thumb-badge">#{String(new Date(report.analyzedAt).getMinutes()).padStart(2, "0")}</div>
          </div>
          <div className="thumb-info">
            <p className="thumb-desc">{report.thumbnailStandard}</p>
            <div className="thumb-meta">
              <div className="thumb-meta-item">
                <span className="meta-label">Best Length</span>
                <span className="meta-val">{report.bestVideoLength}</span>
              </div>
              <div className="thumb-meta-item">
                <span className="meta-label">Format</span>
                <span className="meta-val">{report.bestFormat}</span>
              </div>
            </div>
          </div>
        </div>
      </Card3D>

      {/* Top Performing Videos */}
      {report.topVideos && report.topVideos.length > 0 && (
        <div>
          <div className="na3d-section-header" style={{ marginTop: 28 }}>
            <Trophy size={16} style={{ color: "#facc15", flexShrink: 0 }} />
            <h2 className="na3d-section-title">Top Performing Videos</h2>
            <span className="na3d-section-badge">Most Viewed</span>
          </div>
          <div className="top-videos-grid">
            {report.topVideos.map((video, idx) => (
              <a
                key={video.videoId}
                href={`https://youtube.com/watch?v=${video.videoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="top-video-card"
              >
                <div className="top-video-thumb">
                  <img src={video.thumbnailUrl} alt={video.title} loading="lazy" />
                  <div className="top-video-rank">#{idx + 1}</div>
                  {video.viewCount && (
                    <div className="top-video-views">
                      <Eye size={10} />{fmtNum(video.viewCount)}
                    </div>
                  )}
                  {video.duration && (
                    <div className="top-video-dur">{parseDur(video.duration)}</div>
                  )}
                </div>
                <div className="top-video-info">
                  <p className="top-video-title">{video.title}</p>
                  <div className="top-video-meta">
                    <span className="top-video-channel">{video.channelTitle}</span>
                    {video.likeCount && video.likeCount > 0 && (
                      <span className="top-video-likes">
                        <ThumbsUp size={9} />{fmtNum(video.likeCount)}
                      </span>
                    )}
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
