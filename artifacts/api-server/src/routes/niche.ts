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
    let aiResponse;
    try {
      aiResponse = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 8192,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are a professional YouTube channel strategy consultant helping content creators evaluate market opportunities. Your task is to analyze YouTube search data and produce a structured business intelligence report in JSON format. This is strictly for educational and commercial research purposes. You must respond with a single valid JSON object and nothing else.`,
          },
          {
            role: "user",
            content: `A content creator wants to start a YouTube channel in the following topic area: "${keyword}"

Here is real data collected from the YouTube Data API about this topic:
${JSON.stringify(contextSummary, null, 2)}

Based on this data, produce a YouTube channel strategy report. Respond with exactly this JSON structure:
{
  "keyword": "the topic area name",
  "trendStatus": "growing",
  "avgViewsPerVideo": 50000,
  "channelCount": { "total": 200, "active": 80, "dead": 120 },
  "avgChannelSize": 15000,
  "competitionLevel": "medium",
  "videoQualityBar": "high",
  "thumbnailStandard": "describe the dominant thumbnail style for successful videos in this topic",
  "titlePatterns": [
    "pattern 1 with example",
    "pattern 2 with example",
    "pattern 3 with example",
    "pattern 4 with example",
    "pattern 5 with example"
  ],
  "bestVideoLength": "8-12 minutes",
  "monetizationPotential": "high",
  "bestFormat": "Long-form",
  "topSubNiches": ["sub-topic 1", "sub-topic 2", "sub-topic 3", "sub-topic 4", "sub-topic 5"],
  "videoIdeas": [
    "specific video title idea 1",
    "specific video title idea 2",
    "specific video title idea 3",
    "specific video title idea 4",
    "specific video title idea 5",
    "specific video title idea 6",
    "specific video title idea 7",
    "specific video title idea 8",
    "specific video title idea 9",
    "specific video title idea 10"
  ],
  "finalVerdict": "2-3 sentence summary of the opportunity for a new creator entering this topic area",
  "actionPlan": [
    "actionable step 1",
    "actionable step 2",
    "actionable step 3",
    "actionable step 4",
    "actionable step 5"
  ],
  "analyzedAt": "ISO timestamp"
}

Replace all placeholder values with real, specific, actionable analysis grounded in the collected data. Keep the exact same JSON keys.`,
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
