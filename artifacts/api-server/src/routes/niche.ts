import { Router, type IRouter } from "express";
import {
  AnalyzeNicheBody,
  GetRecentVideosQueryParams,
  AnalyzeNicheResponse,
  GetRecentVideosResponse,
} from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";
const YT_KEY = process.env.YOUTUBE_API_KEY;

async function ytFetch(path: string, params: Record<string, string | number>) {
  const url = new URL(`${YOUTUBE_API_BASE}${path}`);
  url.searchParams.set("key", YT_KEY ?? "");
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }
  const res = await fetch(url.toString());
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`YouTube API error ${res.status}: ${body}`);
  }
  return res.json() as Promise<Record<string, unknown>>;
}

interface YtSearchItem {
  id?: { videoId?: string; channelId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    channelId?: string;
    publishedAt?: string;
    thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
    description?: string;
  };
}

interface YtVideoItem {
  id?: string;
  statistics?: {
    viewCount?: string;
    likeCount?: string;
    commentCount?: string;
    subscriberCount?: string;
  };
  contentDetails?: { duration?: string };
}

interface YtChannelItem {
  id?: string;
  statistics?: {
    viewCount?: string;
    subscriberCount?: string;
    videoCount?: string;
  };
  snippet?: { publishedAt?: string };
}

// Parse ISO 8601 duration (PT1H2M3S) into total minutes
function parseDurationMinutes(iso: string): number {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return (parseInt(m[1] ?? "0") * 60) + parseInt(m[2] ?? "0") + Math.round(parseInt(m[3] ?? "0") / 60);
}

// Compute percentile from a sorted array
function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.floor((p / 100) * (sorted.length - 1));
  return sorted[idx];
}

router.post("/niche/analyze", async (req, res) => {
  try {
    const body = AnalyzeNicheBody.parse(req.body);
    const { keyword } = body;

    if (!YT_KEY) {
      res.status(500).json({ error: "config_error", message: "YOUTUBE_API_KEY is not set" });
      return;
    }

    // 1. Parallel: search by date, viewCount, relevance + channel search
    const [recentSearch, topSearch, relevantSearch, channelSearch] = await Promise.all([
      ytFetch("/search", { part: "snippet", q: keyword, type: "video", order: "date", maxResults: 50, relevanceLanguage: "en" }),
      ytFetch("/search", { part: "snippet", q: keyword, type: "video", order: "viewCount", maxResults: 50, relevanceLanguage: "en" }),
      ytFetch("/search", { part: "snippet", q: keyword, type: "video", order: "relevance", maxResults: 50, relevanceLanguage: "en" }),
      ytFetch("/search", { part: "snippet", q: keyword, type: "channel", maxResults: 50 }),
    ]);

    const recentItems = (recentSearch.items as YtSearchItem[]) ?? [];
    const topItems = (topSearch.items as YtSearchItem[]) ?? [];
    const relevantItems = (relevantSearch.items as YtSearchItem[]) ?? [];
    const channelSearchItems = (channelSearch.items as YtSearchItem[]) ?? [];

    // Deduplicate video IDs across all three searches
    const allVideoIds = [...new Set([
      ...recentItems.map((i) => i.id?.videoId),
      ...topItems.map((i) => i.id?.videoId),
      ...relevantItems.map((i) => i.id?.videoId),
    ].filter(Boolean) as string[])];

    const channelIds = [...new Set(
      channelSearchItems.map((i) => i.id?.channelId).filter(Boolean) as string[]
    )];

    // 2. Parallel: fetch video stats and channel stats
    const videoChunks: string[] = [];
    for (let i = 0; i < allVideoIds.length; i += 50) {
      videoChunks.push(allVideoIds.slice(i, i + 50).join(","));
    }

    const [videoResults, channelResult] = await Promise.all([
      Promise.all(videoChunks.map((ids) =>
        ytFetch("/videos", { part: "statistics,contentDetails", id: ids })
      )),
      channelIds.length > 0
        ? ytFetch("/channels", { part: "statistics,snippet", id: channelIds.join(",") })
        : Promise.resolve({ items: [] }),
    ]);

    const videoDetails: YtVideoItem[] = videoResults.flatMap((r) => (r.items as YtVideoItem[]) ?? []);
    const channelDetails: YtChannelItem[] = (channelResult.items as YtChannelItem[]) ?? [];

    // 3. Compute rich statistics
    const viewCounts = videoDetails
      .map((v) => parseInt(v.statistics?.viewCount ?? "0", 10))
      .filter((n) => n > 0)
      .sort((a, b) => a - b);

    void videoDetails
      .map((v) => parseInt(v.statistics?.likeCount ?? "0", 10));

    const engagementRates = videoDetails
      .map((v) => {
        const views = parseInt(v.statistics?.viewCount ?? "0", 10);
        const likes = parseInt(v.statistics?.likeCount ?? "0", 10);
        return views > 0 ? Math.round((likes / views) * 1000) / 10 : 0;
      })
      .filter((r) => r > 0);

    const durationsMinutes = videoDetails
      .map((v) => parseDurationMinutes(v.contentDetails?.duration ?? ""))
      .filter((d) => d > 0)
      .sort((a, b) => a - b);

    const subscriberCounts = channelDetails
      .map((c) => parseInt(c.statistics?.subscriberCount ?? "0", 10))
      .filter((n) => n > 0)
      .sort((a, b) => a - b);

    const avgViews = viewCounts.length > 0
      ? Math.round(viewCounts.reduce((a, b) => a + b, 0) / viewCounts.length) : 0;
    const avgSubs = subscriberCounts.length > 0
      ? Math.round(subscriberCounts.reduce((a, b) => a + b, 0) / subscriberCounts.length) : 0;
    const avgEngagement = engagementRates.length > 0
      ? Math.round(engagementRates.reduce((a, b) => a + b, 0) / engagementRates.length * 10) / 10 : 0;
    const avgDuration = durationsMinutes.length > 0
      ? Math.round(durationsMinutes.reduce((a, b) => a + b, 0) / durationsMinutes.length) : 0;

    const totalChannels = channelDetails.length;
    const now = Date.now();
    const oneYearAgo = now - 365 * 24 * 60 * 60 * 1000;
    const sixMonthsAgo = now - 180 * 24 * 60 * 60 * 1000;

    const activeChannels = channelDetails.filter((c) =>
      parseInt(c.statistics?.videoCount ?? "0", 10) > 10
    ).length;

    // Estimate upload frequency: count recent videos uploaded in last 30 days
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
    const recentUploadCount = recentItems.filter((i) => {
      const pub = new Date(i.snippet?.publishedAt ?? "").getTime();
      return pub > thirtyDaysAgo;
    }).length;

    // New channels (< 1 year old)
    const newChannels = channelDetails.filter((c) => {
      const pub = new Date(c.snippet?.publishedAt ?? "").getTime();
      return pub > oneYearAgo;
    }).length;

    // Top 15 most-viewed videos — full data for both AI context and API response
    const topVideosWithStats = topItems.slice(0, 15).map((item) => {
      const videoId = item.id?.videoId ?? "";
      const vid = videoDetails.find((v) => v.id === videoId);
      const thumb =
        item.snippet?.thumbnails?.medium?.url ??
        item.snippet?.thumbnails?.default?.url ??
        `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
      return {
        videoId,
        title: item.snippet?.title ?? "",
        channelTitle: item.snippet?.channelTitle ?? "",
        channelId: item.snippet?.channelId ?? "",
        publishedAt: item.snippet?.publishedAt ?? new Date().toISOString(),
        thumbnailUrl: thumb,
        viewCount: parseInt(vid?.statistics?.viewCount ?? "0", 10) || undefined,
        likeCount: parseInt(vid?.statistics?.likeCount ?? "0", 10) || undefined,
        duration: vid?.contentDetails?.duration,
        // for AI context only
        views: parseInt(vid?.statistics?.viewCount ?? "0", 10),
        durationMins: parseDurationMinutes(vid?.contentDetails?.duration ?? ""),
        channel: item.snippet?.channelTitle ?? "",
      };
    }).filter((v) => v.title && v.videoId);

    // Recent 20 video titles
    const recentTitles = recentItems.slice(0, 20).map((i) => i.snippet?.title ?? "").filter(Boolean);

    // Duration distribution
    const shortForm = durationsMinutes.filter((d) => d <= 1).length;
    const mediumShort = durationsMinutes.filter((d) => d > 1 && d <= 5).length;
    const medium = durationsMinutes.filter((d) => d > 5 && d <= 15).length;
    const long = durationsMinutes.filter((d) => d > 15).length;

    // Channel size tiers
    const micro = subscriberCounts.filter((s) => s < 10000).length;
    const small = subscriberCounts.filter((s) => s >= 10000 && s < 100000).length;
    const medium2 = subscriberCounts.filter((s) => s >= 100000 && s < 1000000).length;
    const large = subscriberCounts.filter((s) => s >= 1000000).length;

    const contextSummary = {
      keyword,
      dataQuality: {
        totalVideosAnalyzed: videoDetails.length,
        totalChannelsAnalyzed: channelDetails.length,
        searchesPerformed: ["recent", "most-viewed", "relevant"],
      },
      videoMetrics: {
        totalVideosFound: allVideoIds.length,
        avgViewsPerVideo: avgViews,
        medianViews: percentile(viewCounts, 50),
        topQuartileViews: percentile(viewCounts, 75),
        top10PercentViews: percentile(viewCounts, 90),
        maxViews: viewCounts[viewCounts.length - 1] ?? 0,
        avgEngagementRatePct: avgEngagement,
        uploadsLast30Days: recentUploadCount,
      },
      durationAnalysis: {
        avgDurationMinutes: avgDuration,
        medianDurationMinutes: percentile(durationsMinutes, 50),
        distribution: {
          "shorts_under1min": shortForm,
          "1to5min": mediumShort,
          "5to15min": medium,
          "over15min": long,
        },
        dominantLength: avgDuration <= 1 ? "Shorts" : avgDuration <= 5 ? "1–5 min" : avgDuration <= 15 ? "5–15 min" : "15+ min",
      },
      channelLandscape: {
        totalChannels,
        activeChannels,
        newChannelsLastYear: newChannels,
        avgSubscribers: avgSubs,
        medianSubscribers: percentile(subscriberCounts, 50),
        channelSizeTiers: { micro_under10k: micro, small_10k_100k: small, medium_100k_1M: medium2, large_over1M: large },
        topChannels: channelDetails
          .sort((a, b) => parseInt(b.statistics?.subscriberCount ?? "0") - parseInt(a.statistics?.subscriberCount ?? "0"))
          .slice(0, 8)
          .map((c) => ({
            subs: parseInt(c.statistics?.subscriberCount ?? "0"),
            totalViews: parseInt(c.statistics?.viewCount ?? "0"),
            videoCount: parseInt(c.statistics?.videoCount ?? "0"),
            ageMonths: Math.round((now - new Date(c.snippet?.publishedAt ?? "").getTime()) / (30 * 24 * 60 * 60 * 1000)),
          })),
      },
      contentAnalysis: {
        topPerformingVideos: topVideosWithStats,
        recentVideoTitles: recentTitles,
      },
    };

    // 5. Use AI to generate the full analysis
    let aiResponse;
    try {
      aiResponse = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 8192,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are a senior YouTube channel strategy analyst with deep expertise in content market research, audience psychology, and monetization strategy. You have analyzed thousands of YouTube niches and know exactly what separates successful creators from those who struggle.

Your task: analyze real YouTube API data and produce a deeply insightful, specific, and actionable channel strategy report. Every insight must be grounded in the actual numbers provided — never be generic. This report is for educational and commercial research purposes.

Rules:
- Reference actual view counts, engagement rates, and channel sizes from the data when making claims
- Video ideas must be specific titles a creator could film today, not generic descriptions
- Title patterns must reflect real patterns seen in the provided video titles list
- Thumbnail analysis must be specific to this niche's visual conventions
- Action plan steps must be ordered by priority and include specific tactics
- Respond with a single valid JSON object only`,
          },
          {
            role: "user",
            content: `Analyze this YouTube niche for a content creator: "${keyword}"

=== REAL DATA FROM YOUTUBE API ===
${JSON.stringify(contextSummary, null, 2)}

=== ANALYSIS INSTRUCTIONS ===

Using the data above, fill in every field with specific, data-driven insights:

- trendStatus: "growing" | "stable" | "declining" — base this on uploadsLast30Days, newChannelsLastYear, and view velocity of top videos
- avgViewsPerVideo: use the avgViewsPerVideo from videoMetrics; adjust if outliers skew it
- competitionLevel: "low" | "medium" | "high" | "very high" — consider totalChannels, channelSizeTiers, and top channel sizes
- videoQualityBar: "low" | "medium" | "high" — judge from engagement rates and the top performing video data
- thumbnailStandard: be VERY specific — mention colors, composition, face/no-face, text style, emotional tone used in this niche
- titlePatterns: extract 5 REAL patterns from the recentVideoTitles and topPerformingVideos data — show an example for each
- bestVideoLength: derive from durationAnalysis — be specific e.g. "10–14 minutes"
- monetizationPotential: "low" | "medium" | "high" | "very high" — factor in advertiser demand for this topic, CPM category, and audience spending power
- bestFormat: "Shorts" | "Long-form" | "Both" — derive from durationAnalysis distribution
- topSubNiches: 6–8 specific sub-niches a creator could own, derived from the video titles and channel names
- videoIdeas: 10 READY-TO-FILM video titles that would perform well — inspired by top performing videos but original. Must be specific and clickable.
- finalVerdict: 3 sentences — opportunity size, key challenge, who should enter this niche
- actionPlan: 6 concrete, prioritized steps tailored to THIS niche (mention specific content types, posting cadence, monetization path)

Respond with this exact JSON structure:
{
  "keyword": "${keyword}",
  "trendStatus": "growing",
  "avgViewsPerVideo": 0,
  "channelCount": { "total": 0, "active": 0, "dead": 0 },
  "avgChannelSize": 0,
  "competitionLevel": "medium",
  "videoQualityBar": "high",
  "thumbnailStandard": "",
  "titlePatterns": ["", "", "", "", ""],
  "bestVideoLength": "",
  "monetizationPotential": "high",
  "bestFormat": "Long-form",
  "topSubNiches": ["", "", "", "", "", ""],
  "videoIdeas": ["", "", "", "", "", "", "", "", "", ""],
  "finalVerdict": "",
  "actionPlan": ["", "", "", "", "", ""],
  "analyzedAt": "${new Date().toISOString()}"
}`,
          },
        ],
      });
    } catch (aiErr) {
      const msg = aiErr instanceof Error ? aiErr.message : String(aiErr);
      const isContentFilter = msg.includes("content management policy") || msg.includes("content_filter") || (aiErr as { status?: number })?.status === 400;
      if (isContentFilter) {
        res.status(422).json({
          error: "content_filtered",
          message: `This keyword was flagged by the AI content filter. Try rephrasing your search (e.g. add "YouTube channel" or "video ideas" after your keyword).`,
        });
        return;
      }
      throw aiErr;
    }

    const rawContent = aiResponse.choices[0]?.message?.content ?? "{}";
    let parsedAI: Record<string, unknown>;
    try {
      parsedAI = JSON.parse(rawContent);
    } catch {
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      parsedAI = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
    }

    parsedAI.keyword = keyword;

    const report = AnalyzeNicheResponse.parse({
      ...parsedAI,
      avgViewsPerVideo: parsedAI.avgViewsPerVideo ?? avgViews,
      channelCount: parsedAI.channelCount ?? {
        total: totalChannels,
        active: activeChannels,
        dead: totalChannels - activeChannels,
      },
      avgChannelSize: parsedAI.avgChannelSize ?? avgSubs,
      analyzedAt: new Date().toISOString(),
      topVideos: topVideosWithStats.map((v) => ({
        videoId: v.videoId,
        title: v.title,
        channelTitle: v.channelTitle,
        channelId: v.channelId,
        publishedAt: v.publishedAt,
        thumbnailUrl: v.thumbnailUrl,
        viewCount: v.viewCount,
        likeCount: v.likeCount,
        duration: v.duration,
      })),
    });

    res.json(report);
  } catch (err) {
    req.log.error({ err }, "Failed to analyze niche");
    res.status(500).json({
      error: "analysis_failed",
      message: err instanceof Error ? err.message : "Unknown error",
    });
  }
});

router.get("/niche/recent-videos", async (req, res) => {
  try {
    const query = GetRecentVideosQueryParams.parse(req.query);
    const { keyword, maxResults } = query;

    if (!YT_KEY) {
      res.status(500).json({ error: "config_error", message: "YOUTUBE_API_KEY is not set" });
      return;
    }

    const searchData = await ytFetch("/search", {
      part: "snippet",
      q: keyword,
      type: "video",
      order: "date",
      maxResults: Math.min(maxResults, 50),
      relevanceLanguage: "en",
    });

    const searchItems = (searchData.items as YtSearchItem[]) ?? [];
    const videoIds = searchItems
      .map((i) => i.id?.videoId)
      .filter(Boolean)
      .join(",");

    let videoStats: Record<string, YtVideoItem> = {};
    let channelStats: Record<string, YtChannelItem> = {};

    if (videoIds) {
      const [videosData, channelIdsSet] = await Promise.all([
        ytFetch("/videos", { part: "statistics,contentDetails", id: videoIds }),
        Promise.resolve(
          [...new Set(searchItems.map((i) => i.snippet?.channelId).filter(Boolean))].join(",")
        ),
      ]);

      const vItems = (videosData.items as YtVideoItem[]) ?? [];
      for (const v of vItems) {
        if (v.id) videoStats[v.id] = v;
      }

      if (channelIdsSet) {
        const channelsData = await ytFetch("/channels", {
          part: "statistics",
          id: channelIdsSet,
        });
        const cItems = (channelsData.items as YtChannelItem[]) ?? [];
        for (const c of cItems) {
          if (c.id) channelStats[c.id] = c;
        }
      }
    }

    const videos = searchItems
      .filter((item) => item.id?.videoId)
      .map((item) => {
        const vid = videoStats[item.id!.videoId!];
        const cid = item.snippet?.channelId ?? "";
        const ch = channelStats[cid];
        return {
          videoId: item.id!.videoId!,
          title: item.snippet?.title ?? "",
          channelTitle: item.snippet?.channelTitle ?? "",
          channelId: cid,
          publishedAt: item.snippet?.publishedAt ?? new Date().toISOString(),
          thumbnailUrl:
            item.snippet?.thumbnails?.medium?.url ??
            item.snippet?.thumbnails?.default?.url ??
            "",
          viewCount: vid?.statistics?.viewCount
            ? parseInt(vid.statistics.viewCount, 10)
            : undefined,
          likeCount: vid?.statistics?.likeCount
            ? parseInt(vid.statistics.likeCount, 10)
            : undefined,
          commentCount: vid?.statistics?.commentCount
            ? parseInt(vid.statistics.commentCount, 10)
            : undefined,
          duration: vid?.contentDetails?.duration,
          description: item.snippet?.description,
          subscriberCount: ch?.statistics?.subscriberCount
            ? parseInt(ch.statistics.subscriberCount, 10)
            : undefined,
        };
      });

    const result = GetRecentVideosResponse.parse({ keyword, videos });
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get recent videos");
    res.status(500).json({
      error: "fetch_failed",
      message: err instanceof Error ? err.message : "Unknown error",
    });
  }
});

export default router;
