import { useState, useEffect, useRef } from "react";
import { motion, useMotionValue, useTransform, useSpring, AnimatePresence } from "framer-motion";
import { Search, TrendingUp, Users, Eye, Zap, Target, Youtube, Star, ChevronRight, BarChart3, Lightbulb, Trophy, Layers } from "lucide-react";
import "./niche-3d.css";

const MOCK_REPORT = {
  keyword: "mechanical keyboards",
  trendStatus: "growing",
  avgViewsPerVideo: 84200,
  competitionLevel: "medium",
  videoQualityBar: "high",
  monetizationPotential: "high",
  bestFormat: "Long-form",
  bestVideoLength: "10-15 minutes",
  avgChannelSize: 42800,
  channelCount: { total: 312, active: 187, dead: 125 },
  thumbnailStandard: "Close-up keyboard glamour shots with RGB lighting on dark backgrounds, bold product names in yellow or white",
  titlePatterns: [
    "I Spent $500 on the PERFECT Keyboard Setup",
    "The BEST Budget Mechanical Keyboard (Under $50)",
    "Building My Dream Keyboard from Scratch",
    "Why I Switched from [Brand] to [Brand]",
    "[Number] Keyboards Every Enthusiast Should Know",
  ],
  topSubNiches: ["Budget builds", "Custom switches", "Keyboard mods", "Office setups", "Gaming keyboards", "Typing ASMR"],
  videoIdeas: [
    "I Built the Quietest Keyboard on Earth",
    "Cheap vs Expensive: Does It Actually Matter?",
    "$30 vs $300 Keyboard - Can You Tell the Difference?",
    "The Keyboard That Changed My Typing Speed Forever",
    "Inside a $1,000 Custom Keyboard Build",
    "Every Switch Type Explained in 10 Minutes",
    "My Keyboard Collection After 5 Years",
    "Building a Keyboard for My Mom (She Has No Idea)",
    "The Most Satisfying Keyboard Sounds on YouTube",
    "I Tried Using a Keyboard Blindfolded for a Day",
  ],
  finalVerdict: "Mechanical keyboards is a thriving niche with passionate, high-spending audiences. Competition is manageable if you focus on a sub-niche like budget builds or custom mods. New creators can gain traction quickly with satisfying sound tests and budget guides.",
  actionPlan: [
    "Start with budget keyboard reviews — high search volume, easy to produce",
    "Invest in good audio gear; sound quality is your #1 differentiator",
    "Post typing sound tests — viral potential, minimal effort",
    "Build relationships with small keyboard brands for early product access",
    "Create a 'beginner's guide' series as evergreen traffic anchor",
    "Engage in r/MechanicalKeyboards for community growth",
  ],
};

function FloatingParticles() {
  return (
    <div className="particles-container">
      {Array.from({ length: 30 }).map((_, i) => (
        <div
          key={i}
          className="particle"
          style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            animationDelay: `${Math.random() * 8}s`,
            animationDuration: `${6 + Math.random() * 10}s`,
            width: `${1 + Math.random() * 3}px`,
            height: `${1 + Math.random() * 3}px`,
            opacity: 0.2 + Math.random() * 0.4,
          }}
        />
      ))}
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

function Card3D({ children, className = "", delay = 0, tiltable = false }: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  tiltable?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(useTransform(y, [-50, 50], [8, -8]), { stiffness: 300, damping: 30 });
  const rotateY = useSpring(useTransform(x, [-50, 50], [-8, 8]), { stiffness: 300, damping: 30 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!tiltable || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    x.set(e.clientX - rect.left - rect.width / 2);
    y.set(e.clientY - rect.top - rect.height / 2);
  };
  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      className={`glass-card ${className}`}
      initial={{ opacity: 0, y: 40, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] }}
      style={tiltable ? { rotateX, rotateY, transformPerspective: 800 } : {}}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {children}
    </motion.div>
  );
}

function StatBadge({ icon: Icon, label, value, color }: { icon: any; label: string; value: string; color: string }) {
  return (
    <motion.div
      className="stat-badge"
      whileHover={{ scale: 1.05, y: -2 }}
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
  const map: Record<string, { color: string; bg: string; label: string }> = {
    growing: { color: "#4ade80", bg: "rgba(74,222,128,0.12)", label: "Growing" },
    stable: { color: "#60a5fa", bg: "rgba(96,165,250,0.12)", label: "Stable" },
    declining: { color: "#f87171", bg: "rgba(248,113,113,0.12)", label: "Declining" },
  };
  const s = map[status] ?? map.stable;
  return (
    <span className="trend-pill" style={{ color: s.color, background: s.bg, borderColor: `${s.color}30` }}>
      <TrendingUp size={11} />
      {s.label}
    </span>
  );
}

function LevelBar({ level }: { level: string }) {
  const levels = ["low", "medium", "high", "very high"];
  const idx = levels.indexOf(level);
  const pct = ((idx + 1) / levels.length) * 100;
  const colors = ["#4ade80", "#facc15", "#fb923c", "#f87171"];
  return (
    <div className="level-bar-wrap">
      <div className="level-bar-track">
        <motion.div
          className="level-bar-fill"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1, delay: 0.8, ease: "easeOut" }}
          style={{ background: colors[idx] ?? colors[1] }}
        />
      </div>
      <span className="level-label" style={{ color: colors[idx] }}>
        {level.charAt(0).toUpperCase() + level.slice(1)}
      </span>
    </div>
  );
}

function CounterNumber({ value, delay = 0 }: { value: number; delay?: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      let start = 0;
      const step = value / 60;
      const interval = setInterval(() => {
        start += step;
        if (start >= value) { setDisplay(value); clearInterval(interval); }
        else setDisplay(Math.floor(start));
      }, 16);
      return () => clearInterval(interval);
    }, delay * 1000);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return <>{display.toLocaleString()}</>;
}

export function NicheAnalyzer3D() {
  const [inputValue, setInputValue] = useState("mechanical keyboards");
  const [phase, setPhase] = useState<"idle" | "loading" | "results">("results");

  const r = MOCK_REPORT;

  return (
    <div className="na3d-root">
      <GridBackground />
      <FloatingParticles />

      <div className="na3d-inner">
        {/* Header */}
        <motion.header
          className="na3d-header"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="na3d-logo">
            <div className="logo-icon-wrap">
              <Youtube size={18} />
            </div>
            <span>Niche<span className="logo-accent">Analyzer</span></span>
            <span className="logo-badge">3D</span>
          </div>

          <div className="na3d-search-wrap">
            <div className="search-glow" />
            <div className="na3d-search">
              <Search size={15} className="search-icon" />
              <input
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                placeholder="Enter a YouTube niche…"
                className="search-input"
              />
              <motion.button
                className="search-btn"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setPhase("results")}
              >
                Analyze
              </motion.button>
            </div>
          </div>
        </motion.header>

        {/* Hero keyword banner */}
        <motion.div
          className="hero-banner"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.2 }}
        >
          <div className="hero-kw-label">Analyzing niche:</div>
          <h1 className="hero-kw">{r.keyword}</h1>
          <TrendPill status={r.trendStatus} />
        </motion.div>

        {/* Top stat strip */}
        <motion.div
          className="stat-strip"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
        >
          {[
            { icon: Eye, label: "Avg Views", value: `${(r.avgViewsPerVideo / 1000).toFixed(0)}K`, color: "#facc15" },
            { icon: Users, label: "Active Channels", value: String(r.channelCount.active), color: "#60a5fa" },
            { icon: BarChart3, label: "Avg Channel Size", value: `${(r.avgChannelSize / 1000).toFixed(0)}K subs`, color: "#a78bfa" },
            { icon: Zap, label: "Monetization", value: r.monetizationPotential, color: "#4ade80" },
            { icon: Layers, label: "Best Format", value: r.bestFormat, color: "#fb923c" },
          ].map((s, i) => (
            <StatBadge key={i} {...s} />
          ))}
        </motion.div>

        {/* Main 3-column grid */}
        <div className="main-grid">
          {/* Col 1 */}
          <div className="grid-col">
            {/* Competition */}
            <Card3D delay={0.1} tiltable>
              <div className="card-header">
                <Target size={14} className="card-icon" />
                <span>Competition</span>
              </div>
              <div className="card-section-label">Level</div>
              <LevelBar level={r.competitionLevel} />
              <div className="card-section-label mt-8">Video Quality Bar</div>
              <LevelBar level={r.videoQualityBar} />
              <div className="card-section-label mt-8">Monetization</div>
              <LevelBar level={r.monetizationPotential} />
            </Card3D>

            {/* Channel stats */}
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
                      strokeDasharray={`${(r.channelCount.active / r.channelCount.total) * 150.8} 150.8`}
                      strokeLinecap="round" transform="rotate(-90 30 30)" />
                    <circle cx="30" cy="30" r="24" fill="none" stroke="#f87171" strokeWidth="8"
                      strokeDasharray={`${(r.channelCount.dead / r.channelCount.total) * 150.8} 150.8`}
                      strokeLinecap="round"
                      transform={`rotate(${(r.channelCount.active / r.channelCount.total) * 360 - 90} 30 30)`}
                    />
                    <text x="30" y="34" textAnchor="middle" fontSize="11" fill="white" fontWeight="bold">{r.channelCount.total}</text>
                  </svg>
                </div>
                <div className="channel-legend">
                  <div className="legend-item"><span className="dot" style={{ background: "#4ade80" }} /><span>Active <b>{r.channelCount.active}</b></span></div>
                  <div className="legend-item"><span className="dot" style={{ background: "#f87171" }} /><span>Dead <b>{r.channelCount.dead}</b></span></div>
                </div>
              </div>
            </Card3D>
          </div>

          {/* Col 2 — video ideas */}
          <div className="grid-col">
            <Card3D delay={0.15} className="ideas-card" tiltable>
              <div className="card-header">
                <Lightbulb size={14} className="card-icon yellow" />
                <span>10 Video Ideas</span>
              </div>
              <div className="ideas-list">
                {r.videoIdeas.map((idea, i) => (
                  <motion.div
                    key={i}
                    className="idea-item"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.5 + i * 0.06 }}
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

          {/* Col 3 */}
          <div className="grid-col">
            {/* Sub-niches */}
            <Card3D delay={0.2} tiltable>
              <div className="card-header">
                <Star size={14} className="card-icon yellow" />
                <span>Top Sub-Niches</span>
              </div>
              <div className="subniche-tags">
                {r.topSubNiches.map((s, i) => (
                  <motion.span
                    key={i}
                    className="subniche-tag"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.4 + i * 0.07 }}
                    whileHover={{ scale: 1.06, y: -2 }}
                  >
                    {s}
                  </motion.span>
                ))}
              </div>

              <div className="card-section-label mt-12">Title Patterns</div>
              <div className="patterns-list">
                {r.titlePatterns.slice(0, 3).map((p, i) => (
                  <div key={i} className="pattern-item">
                    <span className="pattern-dot" />
                    <span>{p}</span>
                  </div>
                ))}
              </div>
            </Card3D>

            {/* Verdict */}
            <Card3D delay={0.3} tiltable>
              <div className="card-header">
                <Trophy size={14} className="card-icon yellow" />
                <span>Final Verdict</span>
              </div>
              <p className="verdict-text">{r.finalVerdict}</p>
              <div className="card-section-label mt-10">Action Plan</div>
              <div className="action-list">
                {r.actionPlan.map((step, i) => (
                  <motion.div
                    key={i}
                    className="action-item"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.7 + i * 0.08 }}
                  >
                    <span className="action-num">{i + 1}</span>
                    <span>{step}</span>
                  </motion.div>
                ))}
              </div>
            </Card3D>
          </div>
        </div>

        {/* Thumbnail info */}
        <Card3D delay={0.4} className="thumb-card">
          <div className="card-header">
            <Eye size={14} className="card-icon" />
            <span>Thumbnail Standard &amp; Best Video Length</span>
          </div>
          <div className="thumb-row">
            <div className="thumb-thumb">
              <div className="thumb-preview">
                <div className="thumb-bg" />
                <div className="thumb-text-overlay">BEST<br />KEYBOARD</div>
                <div className="thumb-badge">$50</div>
              </div>
            </div>
            <div className="thumb-info">
              <p className="thumb-desc">{r.thumbnailStandard}</p>
              <div className="thumb-meta">
                <div className="thumb-meta-item">
                  <span className="meta-label">Best Length</span>
                  <span className="meta-val">{r.bestVideoLength}</span>
                </div>
                <div className="thumb-meta-item">
                  <span className="meta-label">Format</span>
                  <span className="meta-val">{r.bestFormat}</span>
                </div>
              </div>
            </div>
          </div>
        </Card3D>
      </div>
    </div>
  );
}
