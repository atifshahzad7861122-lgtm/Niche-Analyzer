import React from "react";
import type { VideoItem } from "@workspace/api-client-react";
import { Eye, ThumbsUp, MessageSquare, Clock, Calendar } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function RecentVideos({ videos }: { videos: VideoItem[] }) {
  const formatNumber = (num?: number) => {
    if (num === undefined) return "N/A";
    if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
    if (num >= 1000) return (num / 1000).toFixed(1) + "K";
    return num.toString();
  };

  const parseDuration = (pt?: string) => {
    if (!pt) return "";
    const match = pt.match(/PT(\d+H)?(\d+M)?(\d+S)?/);
    if (!match) return pt;
    
    const h = (match[1] || "").replace("H", "");
    const m = (match[2] || "").replace("M", "");
    const s = (match[3] || "").replace("S", "");
    
    let res = "";
    if (h) res += `${h}:`;
    res += `${m ? m.padStart(2, "0") : "00"}:`;
    res += `${s ? s.padStart(2, "0") : "00"}`;
    
    return res.startsWith("00:") ? res.substring(3) : res;
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {videos.map((video) => (
        <a 
          key={video.videoId} 
          href={`https://youtube.com/watch?v=${video.videoId}`}
          target="_blank"
          rel="noreferrer"
          className="group flex flex-col bg-card/30 rounded-xl overflow-hidden border border-border/50 hover:border-primary/50 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/5"
        >
          {/* Thumbnail area */}
          <div className="relative aspect-video bg-muted overflow-hidden">
            <img 
              src={video.thumbnailUrl} 
              alt={video.title}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
            {video.duration && (
              <div className="absolute bottom-2 right-2 bg-black/80 backdrop-blur-sm text-white px-1.5 py-0.5 text-xs font-mono rounded">
                {parseDuration(video.duration)}
              </div>
            )}
          </div>
          
          {/* Content area */}
          <div className="p-4 flex flex-col flex-1">
            <h3 className="font-semibold text-sm line-clamp-2 leading-snug mb-2 group-hover:text-primary transition-colors">
              {video.title}
            </h3>
            
            <div className="mt-auto space-y-3">
              <p className="text-sm text-muted-foreground truncate">{video.channelTitle}</p>
              
              <div className="flex items-center justify-between text-xs text-muted-foreground/80 font-mono">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <Eye className="h-3 w-3" /> {formatNumber(video.viewCount)}
                  </span>
                  <span className="flex items-center gap-1">
                    <ThumbsUp className="h-3 w-3" /> {formatNumber(video.likeCount)}
                  </span>
                </div>
                <span>{formatDistanceToNow(new Date(video.publishedAt), { addSuffix: true })}</span>
              </div>
            </div>
          </div>
        </a>
      ))}
    </div>
  );
}
