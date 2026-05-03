import type { VideoItem } from "@workspace/api-client-react";
import { Eye, ThumbsUp } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

function parseDuration(pt?: string) {
  if (!pt) return "";
  const m = pt.match(/PT(\d+H)?(\d+M)?(\d+S)?/);
  if (!m) return pt;
  const h = (m[1] || "").replace("H", "");
  const min = (m[2] || "").replace("M", "");
  const s = (m[3] || "").replace("S", "");
  let res = "";
  if (h) res += `${h}:`;
  res += `${min ? min.padStart(2, "0") : "00"}:`;
  res += `${s ? s.padStart(2, "0") : "00"}`;
  return res.startsWith("00:") ? res.substring(3) : res;
}

function fmtNum(n?: number) {
  if (n === undefined) return "—";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
}

export default function RecentVideos({ videos, isLoading }: { videos?: VideoItem[]; isLoading?: boolean }) {
  if (isLoading) {
    return (
      <div className="recent-videos-grid">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="recent-video-card" style={{ opacity: 0.4 }}>
            <div className="recent-video-thumb" style={{ background: "rgba(255,255,255,0.03)" }} />
            <div className="recent-video-body">
              <div style={{ height: 10, background: "rgba(255,255,255,0.05)", borderRadius: 4, marginBottom: 6 }} />
              <div style={{ height: 10, width: "60%", background: "rgba(255,255,255,0.04)", borderRadius: 4 }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!videos || videos.length === 0) {
    return (
      <p style={{ color: "rgba(255,255,255,0.25)", fontSize: 13, textAlign: "center", padding: "32px 0" }}>
        No recent videos found for this niche.
      </p>
    );
  }

  return (
    <div className="recent-videos-grid">
      {videos.map((video) => (
        <a
          key={video.videoId}
          href={`https://youtube.com/watch?v=${video.videoId}`}
          target="_blank"
          rel="noreferrer"
          className="recent-video-card"
        >
          <div className="recent-video-thumb">
            <img src={video.thumbnailUrl} alt={video.title} loading="lazy" />
            {video.duration && (
              <div className="recent-video-dur">{parseDuration(video.duration)}</div>
            )}
          </div>
          <div className="recent-video-body">
            <p className="recent-video-title">{video.title}</p>
            <p className="recent-video-channel">{video.channelTitle}</p>
            <div className="recent-video-stats">
              <div style={{ display: "flex", gap: 10 }}>
                <span className="recent-stat"><Eye size={9} />{fmtNum(video.viewCount)}</span>
                <span className="recent-stat"><ThumbsUp size={9} />{fmtNum(video.likeCount)}</span>
              </div>
              <span>{formatDistanceToNow(new Date(video.publishedAt), { addSuffix: true })}</span>
            </div>
          </div>
        </a>
      ))}
    </div>
  );
}
