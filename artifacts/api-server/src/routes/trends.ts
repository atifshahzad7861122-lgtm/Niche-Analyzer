import { Router, type IRouter } from "express";
import { FindTrendsBody, FindTrendsResponse } from "@workspace/api-zod";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY ?? "",
  httpOptions: { baseUrl: "https://generativelanguage.googleapis.com" },
});
const router: IRouter = Router();
const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";
const YT_KEY = process.env.YOUTUBE_API_KEY;

async function ytFetch(path: string, params: Record<string, string | number>) {
  const url = new URL(`${YOUTUBE_API_BASE}${path}`);
  url.searchParams.set("key", YT_KEY ?? "");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`YouTube API error ${res.status}: ${await res.text()}`);
  return res.json() as Promise<Record<string, unknown>>;
}

interface YtSearchItem {
  id?: { videoId?: string };
  snippet?: {
    title?: string; channelTitle?: string; channelId?: string;
    publishedAt?: string; thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
    description?: string;
  };
}
interface YtVideoItem {
  id?: string;
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
  contentDetails?: { duration?: string };
}

function parseDuration(iso: string): string {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return "";
  const h = parseInt(m[1] ?? "0"), min = parseInt(m[2] ?? "0"), sec = parseInt(m[3] ?? "0");
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

router.post("/trends/find", async (req, res) => {
  try {
    const body = FindTrendsBody.parse(req.body);
    const { niche } = body;

    if (!YT_KEY) { res.status(500).json({ error: "config_error", message: "YOUTUBE_API_KEY not set" }); return; }

    // Fetch recently uploaded videos (last 7 days) + top videos in this niche
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const [recentSearch, topSearch] = await Promise.all([
      ytFetch("/search", { part: "snippet", q: niche, type: "video", order: "date", maxResults: 50, publishedAfter: sevenDaysAgo }),
      ytFetch("/search", { part: "snippet", q: niche, type: "video", order: "viewCount", maxResults: 25, publishedAfter: sevenDaysAgo }),
    ]);

    const recentItems = (recentSearch.items as YtSearchItem[]) ?? [];
    const topItems = (topSearch.items as YtSearchItem[]) ?? [];

    // Get stats for top videos
    const allVideoIds = [...new Set([
      ...topItems.map((i) => i.id?.videoId),
      ...recentItems.slice(0, 25).map((i) => i.id?.videoId),
    ].filter(Boolean) as string[])];

    const videoDetails: YtVideoItem[] = allVideoIds.length > 0
      ? ((await ytFetch("/videos", { part: "statistics,contentDetails", id: allVideoIds.slice(0, 50).join(",") })).items as YtVideoItem[]) ?? []
      : [];

    // Calculate VPH (views per hour) for recent videos to find momentum
    const videosWithVPH = recentItems.slice(0, 30).map((item) => {
      const vid = videoDetails.find((v) => v.id === item.id?.videoId);
      const views = parseInt(vid?.statistics?.viewCount ?? "0", 10);
      const pubDate = new Date(item.snippet?.publishedAt ?? "").getTime();
      const hoursOld = Math.max(1, (Date.now() - pubDate) / (1000 * 60 * 60));
      const vph = Math.round(views / hoursOld);
      return {
        videoId: item.id?.videoId ?? "",
        title: item.snippet?.title ?? "",
        channelTitle: item.snippet?.channelTitle ?? "",
        channelId: item.snippet?.channelId ?? "",
        publishedAt: item.snippet?.publishedAt ?? new Date().toISOString(),
        thumbnailUrl: item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url ?? `https://i.ytimg.com/vi/${item.id?.videoId}/mqdefault.jpg`,
        viewCount: views || undefined,
        likeCount: parseInt(vid?.statistics?.likeCount ?? "0", 10) || undefined,
        duration: vid?.contentDetails?.duration ? parseDuration(vid.contentDetails.duration) : undefined,
        vph,
      };
    }).filter((v) => v.videoId && v.title).sort((a, b) => b.vph - a.vph);

    const topVPH = videosWithVPH.slice(0, 10);
    const recentTitles = recentItems.slice(0, 30).map((i) => i.snippet?.title ?? "").filter(Boolean);
    const topVideosList = topVPH.slice(0, 8).map(({ vph: _vph, ...rest }) => rest);

    const prompt = `Analyze trending patterns in the "${niche}" YouTube niche based on this REAL data from the last 7 days.

High-velocity recent videos (sorted by views/hour):
${JSON.stringify(topVPH.slice(0, 10).map((v) => ({ title: v.title, views: v.viewCount, vph: v.vph })), null, 2)}

All recent video titles (last 7 days):
${JSON.stringify(recentTitles, null, 2)}

Find patterns, emerging trends, and opportunities. Be specific — reference actual titles from the data.

Respond with ONLY this JSON:
{
  "trends": [
    {
      "topic": "<specific trending topic found in the data>",
      "trendScore": <0-100>,
      "momentumScore": <0-100, how fast it's growing>,
      "estimatedViews": "<view range a video on this topic might get e.g. '50K-200K'>",
      "suggestedTitles": ["<ready-to-film title 1>", "<title 2>", "<title 3>"],
      "why": "<1-2 sentences why this is trending now based on the data>"
    }
  ],
  "hotKeywords": ["<keyword 1>", "<keyword 2>", "<keyword 3>", "<keyword 4>", "<keyword 5>", "<keyword 6>", "<keyword 7>", "<keyword 8>"],
  "emergingSubNiches": ["<sub-niche 1>", "<sub-niche 2>", "<sub-niche 3>", "<sub-niche 4>", "<sub-niche 5>"]
}

Return 6 trends total.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { responseMimeType: "application/json", temperature: 0.65 },
    });

    let aiData: Record<string, unknown>;
    try {
      const m = (response.text ?? "").match(/\{[\s\S]*\}/);
      aiData = JSON.parse(m ? m[0] : (response.text ?? "")) as Record<string, unknown>;
    } catch { throw new Error("AI returned invalid JSON"); }

    const result = FindTrendsResponse.parse({
      niche,
      trends: aiData.trends,
      hotKeywords: aiData.hotKeywords,
      emergingSubNiches: aiData.emergingSubNiches,
      topVideos: topVideosList,
      analyzedAt: new Date().toISOString(),
    });

    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: "trends_error", message: `HTTP 500 Internal Server Error: ${message}` });
  }
});

export default router;
