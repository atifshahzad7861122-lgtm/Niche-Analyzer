import React from "react";
import type { NicheReport } from "@workspace/api-client-react";
import { TrendingUp, TrendingDown, Minus, Eye, Users, Zap, DollarSign, Target, Lightbulb, CheckCircle2, ThumbsUp, ExternalLink, Trophy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function NicheReportView({ report }: { report: NicheReport }) {
  const getTrendIcon = (status: string) => {
    const s = status.toLowerCase();
    if (s.includes("grow")) return <TrendingUp className="h-5 w-5 text-green-500" />;
    if (s.includes("declin")) return <TrendingDown className="h-5 w-5 text-red-500" />;
    return <Minus className="h-5 w-5 text-yellow-500" />;
  };

  const getCompetitionColor = (level: string) => {
    const l = level.toLowerCase();
    if (l.includes("low")) return "text-green-500 bg-green-500/10 border-green-500/20";
    if (l.includes("medium")) return "text-yellow-500 bg-yellow-500/10 border-yellow-500/20";
    if (l.includes("very high")) return "text-red-500 bg-red-500/10 border-red-500/20 font-bold";
    if (l.includes("high")) return "text-orange-500 bg-orange-500/10 border-orange-500/20";
    return "text-primary bg-primary/10 border-primary/20";
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
    if (num >= 1000) return (num / 1000).toFixed(1) + "K";
    return num.toString();
  };

  const formatDuration = (iso: string) => {
    const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!m) return iso;
    const h = parseInt(m[1] ?? "0");
    const min = parseInt(m[2] ?? "0");
    const s = parseInt(m[3] ?? "0");
    if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${min}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 bg-card border border-border p-6 rounded-xl shadow-lg">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="text-4xl font-bold font-mono text-foreground capitalize tracking-tight">{report.keyword}</h1>
            <div className="flex items-center gap-1.5 px-3 py-1 bg-card border border-border rounded-full shadow-sm text-sm font-medium">
              {getTrendIcon(report.trendStatus)}
              <span className="capitalize">{report.trendStatus} Trend</span>
            </div>
          </div>
          <p className="text-muted-foreground text-sm flex items-center gap-2">
            <span>Analyzed at {new Date(report.analyzedAt).toLocaleString()}</span>
          </p>
        </div>
        
        <div className="flex gap-3 w-full md:w-auto">
          <div className="flex-1 md:flex-none px-5 py-3 bg-muted/40 rounded-lg border border-border/50">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">Avg Views</p>
            <p className="text-2xl font-mono font-bold text-foreground">{formatNumber(report.avgViewsPerVideo)}</p>
          </div>
          <div className="flex-1 md:flex-none px-5 py-3 bg-muted/40 rounded-lg border border-border/50">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">Competition</p>
            <p className={`text-lg font-mono font-bold px-2 py-0.5 rounded border inline-block capitalize ${getCompetitionColor(report.competitionLevel)}`}>
              {report.competitionLevel}
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Data & Metrics */}
        <div className="space-y-6 lg:col-span-1">
          <Card className="bg-card/50 backdrop-blur shadow-md">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Users className="h-5 w-5 text-primary" />
                Channel Landscape
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Channels</p>
                <p className="text-3xl font-mono font-bold">{formatNumber(report.channelCount.total)}</p>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border/30">
                <div>
                  <p className="text-xs text-green-500 font-semibold uppercase">Active</p>
                  <p className="text-lg font-mono">{formatNumber(report.channelCount.active)}</p>
                </div>
                <div>
                  <p className="text-xs text-red-500/80 font-semibold uppercase">Dead/Inactive</p>
                  <p className="text-lg font-mono text-muted-foreground">{formatNumber(report.channelCount.dead)}</p>
                </div>
              </div>
              <div className="pt-4 border-t border-border/30">
                <p className="text-sm text-muted-foreground mb-1">Avg Sub Count</p>
                <p className="text-xl font-mono font-bold">{formatNumber(report.avgChannelSize)}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/50 backdrop-blur shadow-md">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Zap className="h-5 w-5 text-primary" />
                Production Standard
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Video Quality Bar</p>
                <p className="text-lg font-semibold capitalize text-foreground">{report.videoQualityBar}</p>
              </div>
              <div className="pt-2 border-t border-border/30">
                <p className="text-sm text-muted-foreground mb-1">Thumbnail Standard</p>
                <p className="text-sm text-foreground leading-relaxed">{report.thumbnailStandard}</p>
              </div>
              <div className="pt-2 border-t border-border/30 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Best Length</p>
                  <p className="font-mono text-sm font-semibold">{report.bestVideoLength}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Format</p>
                  <p className="font-mono text-sm font-semibold">{report.bestFormat}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-card/50 backdrop-blur shadow-md border-primary/30">
            <CardHeader className="pb-3 border-b border-border/40 bg-primary/5">
              <CardTitle className="flex items-center gap-2 text-lg">
                <DollarSign className="h-5 w-5 text-primary" />
                Monetization
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
               <p className="text-sm text-muted-foreground mb-2">Earnings Potential</p>
               <p className={`text-xl font-bold capitalize ${
                 report.monetizationPotential.includes('high') ? 'text-green-400' : 'text-yellow-400'
               }`}>{report.monetizationPotential}</p>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Insights & Execution */}
        <div className="space-y-6 lg:col-span-2">
          
          {/* Final Verdict - Highlighted */}
          <Card className="bg-gradient-to-br from-card to-card/40 border-primary/40 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full bg-primary" />
            <CardContent className="p-6 sm:p-8">
              <div className="flex items-start gap-4">
                <div className="mt-1 p-2 bg-primary/20 rounded-full text-primary">
                  <Target className="h-6 w-6" />
                </div>
                <div className="space-y-4 flex-1">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-widest text-primary mb-2">Final Verdict</h3>
                    <p className="text-lg md:text-xl font-medium leading-relaxed text-foreground">{report.finalVerdict}</p>
                  </div>
                  
                  <div className="pt-4 border-t border-border/40">
                    <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground mb-3">Action Plan</h3>
                    <ul className="space-y-2">
                      {report.actionPlan.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                          <span className="text-foreground/90">{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Titles & Subniches */}
            <div className="space-y-6">
              <Card className="bg-card/50 shadow-md h-full">
                <CardHeader className="pb-3 border-b border-border/40">
                  <CardTitle className="text-lg">Title Patterns</CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  <ul className="space-y-3">
                    {report.titlePatterns.map((pattern, idx) => (
                      <li key={idx} className="text-sm bg-muted/30 p-3 rounded border border-border/50 font-mono text-foreground/80">
                        {pattern}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>

            {/* Video Ideas */}
            <Card className="bg-card/50 shadow-md">
              <CardHeader className="pb-3 border-b border-border/40">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Lightbulb className="h-5 w-5 text-primary" />
                  Video Ideas
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <ul className="space-y-3">
                  {report.videoIdeas.slice(0, 10).map((idea, idx) => (
                    <li key={idx} className="flex gap-3 text-sm group">
                      <span className="font-mono text-primary font-bold">{idx + 1}.</span>
                      <span className="text-foreground/90 leading-tight group-hover:text-foreground transition-colors">{idea}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* Sub Niches */}
          <Card className="bg-card/50 shadow-md">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="text-lg">Top Sub-niches</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="flex flex-wrap gap-2">
                {report.topSubNiches.map((niche, idx) => (
                  <Badge key={idx} variant="secondary" className="px-3 py-1.5 text-sm font-medium bg-secondary/50 hover:bg-secondary/80 transition-colors border-border/60">
                    {niche}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

        </div>
      </div>

      {/* Top Performing Videos */}
      {report.topVideos && report.topVideos.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Trophy className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold font-mono">Top Performing Videos</h2>
            <span className="text-xs text-primary font-mono bg-primary/10 px-2 py-1 rounded border border-primary/20">Most Viewed</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {report.topVideos.map((video, idx) => (
              <a
                key={video.videoId}
                href={`https://youtube.com/watch?v=${video.videoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group block bg-card/50 border border-border/50 rounded-xl overflow-hidden hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all duration-200"
              >
                {/* Rank badge + thumbnail */}
                <div className="relative aspect-video bg-muted overflow-hidden">
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  <div className="absolute top-2 left-2 bg-black/70 text-primary font-mono text-xs font-bold px-1.5 py-0.5 rounded">
                    #{idx + 1}
                  </div>
                  {video.viewCount && (
                    <div className="absolute bottom-2 right-2 bg-black/75 text-white text-xs px-2 py-0.5 rounded flex items-center gap-1">
                      <Eye className="h-3 w-3" />
                      {formatNumber(video.viewCount)}
                    </div>
                  )}
                  {video.duration && (
                    <div className="absolute bottom-2 left-2 bg-black/75 text-white text-xs px-1.5 py-0.5 rounded font-mono">
                      {formatDuration(video.duration)}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                    <ExternalLink className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                  </div>
                </div>

                {/* Info */}
                <div className="p-3 space-y-1.5">
                  <p className="text-sm font-medium text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                    {video.title}
                  </p>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground truncate max-w-[70%]">{video.channelTitle}</p>
                    {video.likeCount && video.likeCount > 0 && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <ThumbsUp className="h-3 w-3" />
                        {formatNumber(video.likeCount)}
                      </span>
                    )}
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
