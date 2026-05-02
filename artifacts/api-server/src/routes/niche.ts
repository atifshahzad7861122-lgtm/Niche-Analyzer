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

router.post("/niche/analyze", async (req, res) => {
  try {
    const body = AnalyzeNicheBody.parse(req.body);
    const { keyword } = body;

    if (!YT_KEY) {
      res.status(500).json({ error: "config_error", message: "YOUTUBE_API_KEY is not set" });
      return;
    }

    // 1. Search for recent videos
    const searchData = await ytFetch("/search", {
      part: "snippet",
      q: keyword,
      type: "video",
      order: "date",
      maxResults: 50,
      relevanceLanguage: "en",
    });

    const searchItems = (searchData.items as YtSearchItem[]) ?? [];
    const videoIds = searchItems
      .map((i) => i.id?.videoId)
      .filter(Boolean)
      .join(",");

    // 2. Get video stats
    let videoDetails: YtVideoItem[] = [];
    if (videoIds) {
      const videosData = await ytFetch("/videos", {
        part: "statistics,contentDetails",
        id: videoIds,
      });
      videoDetails = (videosData.items as YtVideoItem[]) ?? [];
    }

    // 3. Search for channels in this niche
    const channelSearchData = await ytFetch("/search", {
      part: "snippet",
      q: keyword,
      type: "channel",
      maxResults: 50,
    });
    const channelIds = ((channelSearchData.items as YtSearchItem[]) ?? [])
      .map((i) => i.id?.channelId)
      .filter(Boolean)
      .join(",");

    let channelDetails: YtChannelItem[] = [];
    if (channelIds) {
      const channelsData = await ytFetch("/channels", {
        part: "statistics,snippet",
        id: channelIds,
      });
      channelDetails = (channelsData.items as YtChannelItem[]) ?? [];
    }

    // 4. Build context for AI analysis
    const viewCounts = videoDetails
      .map((v) => parseInt(v.statistics?.viewCount ?? "0", 10))
      .filter((n) => n > 0);
    const avgViews =
      viewCounts.length > 0
        ? Math.round(viewCounts.reduce((a, b) => a + b, 0) / viewCounts.length)
        : 0;

    const subscriberCounts = channelDetails
      .map((c) => parseInt(c.statistics?.subscriberCount ?? "0", 10))
      .filter((n) => n > 0);
    const avgSubs =
      subscriberCounts.length > 0
        ? Math.round(subscriberCounts.reduce((a, b) => a + b, 0) / subscriberCounts.length)
        : 0;

    const totalChannels = channelDetails.length;
    const now = Date.now();
    const oneYearAgo = now - 365 * 24 * 60 * 60 * 1000;
    const activeChannels = channelDetails.filter((c) => {
      const published = new Date(c.snippet?.publishedAt ?? "").getTime();
      return published > oneYearAgo || parseInt(c.statistics?.videoCount ?? "0", 10) > 10;
    }).length;

    const videoTitles = searchItems
      .slice(0, 20)
      .map((i) => i.snippet?.title ?? "")
      .filter(Boolean);

    const durations = videoDetails
      .map((v) => v.contentDetails?.duration ?? "")
      .filter(Boolean);

    const contextSummary = {
      keyword,
      totalChannels,
      activeChannels,
      avgViews,
      avgSubscribers: avgSubs,
      recentTitles: videoTitles,
      durations: durations.slice(0, 10),
      topChannels: channelDetails.slice(0, 5).map((c) => ({
        subs: c.statistics?.subscriberCount,
        videos: c.statistics?.videoCount,
      })),
    };

    // 5. Use AI to generate the full analysis
    const aiResponse = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 8192,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are an expert YouTube niche analyst. Given real YouTube data, produce a detailed JSON analysis report. You must respond with a single valid JSON object and nothing else.`,
        },
        {
          role: "user",
          content: `Analyze the YouTube niche for keyword: "${keyword}"

Real data collected:
${JSON.stringify(contextSummary, null, 2)}

Respond with exactly this JSON structure (fill in all values based on the real data):
{
  "keyword": "${keyword}",
  "trendStatus": "growing",
  "avgViewsPerVideo": 50000,
  "channelCount": { "total": 200, "active": 80, "dead": 120 },
  "avgChannelSize": 15000,
  "competitionLevel": "medium",
  "videoQualityBar": "high",
  "thumbnailStandard": "Bold text overlays with high-contrast backgrounds and close-up faces",
  "titlePatterns": [
    "How I [achieved result] in [timeframe]",
    "The TRUTH about [topic] nobody tells you",
    "[Number] [topic] tips that actually work",
    "I tried [thing] for [duration] - here's what happened",
    "Why [common belief] is WRONG"
  ],
  "bestVideoLength": "8-12 minutes",
  "monetizationPotential": "high",
  "bestFormat": "Long-form",
  "topSubNiches": ["sub-niche 1", "sub-niche 2", "sub-niche 3", "sub-niche 4", "sub-niche 5"],
  "videoIdeas": [
    "video idea 1",
    "video idea 2",
    "video idea 3",
    "video idea 4",
    "video idea 5",
    "video idea 6",
    "video idea 7",
    "video idea 8",
    "video idea 9",
    "video idea 10"
  ],
  "finalVerdict": "Two to three sentence summary of the niche opportunity and whether a new creator should enter it.",
  "actionPlan": [
    "Step 1",
    "Step 2",
    "Step 3",
    "Step 4",
    "Step 5"
  ],
  "analyzedAt": "${new Date().toISOString()}"
}

Replace all placeholder values with real, specific, actionable analysis based on the data. Keep the exact same JSON keys.`,
        },
      ],
    });

    const rawContent = aiResponse.choices[0]?.message?.content ?? "{}";
    let parsedAI: Record<string, unknown>;
    try {
      parsedAI = JSON.parse(rawContent);
    } catch {
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      parsedAI = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
    }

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
