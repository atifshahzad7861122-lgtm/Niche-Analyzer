import { Router, type IRouter } from "express";
import { ResearchKeywordBody, ResearchKeywordResponse as ResearchKeywordResponseSchema } from "@workspace/api-zod";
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

router.post("/keyword/research", async (req, res) => {
  try {
    const body = ResearchKeywordBody.parse(req.body);
    const { keyword } = body;

    if (!YT_KEY) { res.status(500).json({ error: "config_error", message: "YOUTUBE_API_KEY not set" }); return; }

    // Fetch top videos + search stats for this keyword
    const [topSearch, recentSearch] = await Promise.all([
      ytFetch("/search", { part: "snippet", q: keyword, type: "video", order: "viewCount", maxResults: 25 }),
      ytFetch("/search", { part: "snippet", q: keyword, type: "video", order: "date", maxResults: 25 }),
    ]);

    const topItems = (topSearch.items as YtSearchItem[]) ?? [];
    const recentItems = (recentSearch.items as YtSearchItem[]) ?? [];
    const topVideoIds = topItems.map((i) => i.id?.videoId).filter(Boolean) as string[];

    const videoDetails: YtVideoItem[] = topVideoIds.length > 0
      ? ((await ytFetch("/videos", { part: "statistics,contentDetails", id: topVideoIds.join(",") })).items as YtVideoItem[]) ?? []
      : [];

    const viewCounts = videoDetails.map((v) => parseInt(v.statistics?.viewCount ?? "0", 10)).filter((n) => n > 0).sort((a, b) => a - b);
    const avgViews = viewCounts.length > 0 ? Math.round(viewCounts.reduce((a, b) => a + b, 0) / viewCounts.length) : 0;
    const maxViews = viewCounts[viewCounts.length - 1] ?? 0;

    const topVideos = topItems.slice(0, 10).map((item) => {
      const vid = videoDetails.find((v) => v.id === item.id?.videoId);
      return {
        videoId: item.id?.videoId ?? "",
        title: item.snippet?.title ?? "",
        channelTitle: item.snippet?.channelTitle ?? "",
        channelId: item.snippet?.channelId ?? "",
        publishedAt: item.snippet?.publishedAt ?? new Date().toISOString(),
        thumbnailUrl: item.snippet?.thumbnails?.medium?.url ?? item.snippet?.thumbnails?.default?.url ?? `https://i.ytimg.com/vi/${item.id?.videoId}/mqdefault.jpg`,
        viewCount: parseInt(vid?.statistics?.viewCount ?? "0", 10) || undefined,
        likeCount: parseInt(vid?.statistics?.likeCount ?? "0", 10) || undefined,
        duration: vid?.contentDetails?.duration ? parseDuration(vid.contentDetails.duration) : undefined,
      };
    }).filter((v) => v.videoId && v.title);

    const recentTitles = recentItems.slice(0, 15).map((i) => i.snippet?.title ?? "").filter(Boolean);
    const topTitles = topItems.slice(0, 10).map((i) => i.snippet?.title ?? "").filter(Boolean);

    const userPrompt = `Research this YouTube keyword and return keyword metrics and strategy.

Keyword: "${keyword}"
Top video avg views: ${avgViews.toLocaleString()}
Max views on top video: ${maxViews.toLocaleString()}
Number of results found: ${topItems.length + recentItems.length}
Top performing titles: ${JSON.stringify(topTitles)}
Recent video titles: ${JSON.stringify(recentTitles)}

Respond with ONLY this JSON:
{
  "overallScore": <0-100, weighted score>,
  "volumeScore": <0-100, how much search demand exists>,
  "competitionScore": <0-100, how hard to rank, higher = harder>,
  "searchIntent": "<what people want when searching this — 1 sentence>",
  "relatedKeywords": [
    { "keyword": "<related kw>", "score": <0-100>, "competition": "low|medium|high" },
    ... (10 total)
  ],
  "contentAngles": ["<unique angle 1>", "<angle 2>", "<angle 3>", "<angle 4>", "<angle 5>"],
  "bestTitleFormulas": ["<formula with example 1>", "<formula 2>", "<formula 3>", "<formula 4>", "<formula 5>"]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      config: { responseMimeType: "application/json", temperature: 0.6 },
    });

    const rawText = response.text ?? "";
    let aiData: Record<string, unknown>;
    try {
      const m = rawText.match(/\{[\s\S]*\}/);
      aiData = JSON.parse(m ? m[0] : rawText) as Record<string, unknown>;
    } catch {
      throw new Error("AI returned invalid JSON");
    }

    const result = ResearchKeywordResponseSchema.parse({
      keyword,
      overallScore: aiData.overallScore,
      volumeScore: aiData.volumeScore,
      competitionScore: aiData.competitionScore,
      searchIntent: aiData.searchIntent,
      relatedKeywords: aiData.relatedKeywords,
      contentAngles: aiData.contentAngles,
      bestTitleFormulas: aiData.bestTitleFormulas,
      topVideos,
      analyzedAt: new Date().toISOString(),
    });

    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: "research_error", message: `HTTP 500 Internal Server Error: ${message}` });
  }
});

export default router;
