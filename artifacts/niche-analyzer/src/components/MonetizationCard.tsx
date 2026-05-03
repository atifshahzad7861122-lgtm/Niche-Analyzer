import { motion } from "framer-motion";
import { DollarSign, CheckCircle2, XCircle, AlertTriangle, Lightbulb, TrendingUp } from "lucide-react";
import type { ChannelRoadmapReport } from "@workspace/api-client-react";

type MonetizationStatus = ChannelRoadmapReport["monetizationStatus"];

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

function ProgressBar({ current, required, met, color }: { current: number; required: number; met: boolean; color: string }) {
  const pct = required > 0 ? Math.min(100, Math.round((current / required) * 100)) : 100;
  return (
    <div style={{ height: 6, background: "rgba(255,255,255,0.08)", borderRadius: 99, overflow: "hidden", marginTop: 6 }}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 1.1, ease: "easeOut" }}
        style={{ height: "100%", background: met ? "#22c55e" : color, borderRadius: 99 }}
      />
    </div>
  );
}

function RequirementRow({ req, index }: { req: MonetizationStatus["requirements"][0]; index: number }) {
  const color = req.met ? "#22c55e" : "#f59e0b";
  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.1 + index * 0.07 }}
      style={{ padding: "12px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {req.met
            ? <CheckCircle2 size={15} style={{ color: "#22c55e", flexShrink: 0 }} />
            : <XCircle size={15} style={{ color: "#ef4444", flexShrink: 0 }} />
          }
          <span style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0" }}>{req.label}</span>
        </div>
        <span style={{
          fontSize: 11, fontWeight: 700, padding: "2px 10px", borderRadius: 99,
          background: req.met ? "#22c55e20" : "#ef444420",
          color: req.met ? "#22c55e" : "#ef4444",
          border: `1px solid ${req.met ? "#22c55e40" : "#ef444440"}`,
          whiteSpace: "nowrap",
        }}>
          {req.met ? "✓ Met" : "✗ Not Met"}
        </span>
      </div>
      <p style={{ fontSize: 12, color: "#94a3b8", margin: "4px 0 0 23px" }}>{req.detail}</p>
      {req.required > 0 && (
        <div style={{ margin: "6px 0 0 23px" }}>
          <ProgressBar current={req.current} required={req.required} met={req.met} color={color} />
          <span style={{ fontSize: 10, color: "#64748b", marginTop: 3, display: "block" }}>
            {Math.min(100, Math.round((req.current / req.required) * 100))}% of requirement
          </span>
        </div>
      )}
    </motion.div>
  );
}

export default function MonetizationCard({ status }: { status: MonetizationStatus }) {
  const verdictColor = status.verdict === "Eligible"
    ? "#22c55e"
    : status.verdict === "Almost There"
    ? "#f59e0b"
    : "#ef4444";

  const verdictBg = status.verdict === "Eligible"
    ? "rgba(34,197,94,0.08)"
    : status.verdict === "Almost There"
    ? "rgba(245,158,11,0.08)"
    : "rgba(239,68,68,0.08)";

  const VerdictIcon = status.verdict === "Eligible"
    ? CheckCircle2
    : status.verdict === "Almost There"
    ? AlertTriangle
    : XCircle;

  // Gauge ring for readiness score
  const r = 44, circ = 2 * Math.PI * r;
  const dash = (status.yppReadinessScore / 100) * circ;

  return (
    <motion.div
      className="glass-card"
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
      style={{ border: `1px solid ${verdictColor}30`, background: `${verdictBg}` }}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 9, background: `${verdictColor}18`, border: `1px solid ${verdictColor}35`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <DollarSign size={16} style={{ color: verdictColor }} />
          </div>
          <div>
            <p style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", margin: 0 }}>Monetization Eligibility</p>
            <p style={{ fontSize: 15, fontWeight: 700, color: "#f0f4ff", margin: 0 }}>YouTube Partner Program (YPP)</p>
          </div>
        </div>

        {/* Verdict badge */}
        <div style={{
          display: "flex", alignItems: "center", gap: 7, padding: "8px 18px", borderRadius: 99,
          background: `${verdictColor}18`, border: `1px solid ${verdictColor}40`,
        }}>
          <VerdictIcon size={15} style={{ color: verdictColor }} />
          <span style={{ fontSize: 14, fontWeight: 800, color: verdictColor }}>{status.verdict}</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 24, alignItems: "start", flexWrap: "wrap" }}>
        {/* Readiness gauge */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
          <div style={{ position: "relative", width: 108, height: 108 }}>
            <svg width={108} height={108} style={{ transform: "rotate(-90deg)" }}>
              <circle cx={54} cy={54} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={9} />
              <circle cx={54} cy={54} r={r} fill="none" stroke={verdictColor} strokeWidth={9}
                strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
                style={{ transition: "stroke-dasharray 1.2s ease" }} />
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontSize: 26, fontWeight: 800, color: verdictColor, lineHeight: 1 }}>{status.yppReadinessScore}</span>
              <span style={{ fontSize: 9, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>/100</span>
            </div>
          </div>
          <span style={{ fontSize: 11, color: "#94a3b8", textAlign: "center" }}>YPP Readiness<br />Score</span>
        </div>

        {/* Requirements */}
        <div>
          {status.requirements.map((req, i) => (
            <RequirementRow key={req.label} req={req} index={i} />
          ))}
        </div>
      </div>

      {/* What's missing */}
      {status.whatsMissing.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          style={{ marginTop: 16, padding: "12px 14px", background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 10 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 8 }}>
            <AlertTriangle size={13} style={{ color: "#f87171" }} />
            <span style={{ fontSize: 12, fontWeight: 700, color: "#f87171", textTransform: "uppercase", letterSpacing: "0.06em" }}>What's Blocking You</span>
          </div>
          {status.whatsMissing.map((item, i) => (
            <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 5 }}>
              <span style={{ color: "#f87171", fontSize: 12, flexShrink: 0, marginTop: 1 }}>→</span>
              <span style={{ fontSize: 12.5, color: "#fca5a5" }}>{item}</span>
            </div>
          ))}
        </motion.div>
      )}

      {/* Tips */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        style={{ marginTop: 14 }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10 }}>
          {status.isEligible
            ? <TrendingUp size={13} style={{ color: "#22c55e" }} />
            : <Lightbulb size={13} style={{ color: "#f5c518" }} />
          }
          <span style={{ fontSize: 12, fontWeight: 700, color: status.isEligible ? "#22c55e" : "#f5c518", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            {status.isEligible ? "Next Steps to Maximize Revenue" : "How to Get There Faster"}
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {status.tips.map((tip, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 + i * 0.05 }}
              style={{
                fontSize: 12.5, color: "#cbd5e1", padding: "6px 10px",
                background: status.isEligible ? "rgba(34,197,94,0.06)" : "rgba(245,197,24,0.06)",
                borderRadius: 8,
                borderLeft: `2px solid ${status.isEligible ? "#22c55e" : "#f5c518"}`,
              }}
            >
              {tip}
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Disclaimer */}
      <p style={{ fontSize: 10.5, color: "#475569", marginTop: 14, lineHeight: 1.5 }}>
        * Watch hours are estimated from total views × avg video length × 40% retention. Actual eligibility is confirmed by YouTube Studio. Shorts views count separately (10M+ in 90 days).
      </p>
    </motion.div>
  );
}
