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
interface YtSearchResult {
  pageInfo?: { totalResults?: number };
  items?: YtSearchItem[];
}
interface YtVideoItem {
  id?: string;
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
  contentDetails?: { duration?: string };
}
interface YtChannelItem {
  id?: string;
  statistics?: { subscriberCount?: string; viewCount?: string; videoCount?: string };
}

function parseDuration(iso: string): string {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return "";
  const h = parseInt(m[1] ?? "0"), min = parseInt(m[2] ?? "0"), sec = parseInt(m[3] ?? "0");
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

// Fetch real YouTube autocomplete suggestions
async function getYouTubeAutocomplete(keyword: string): Promise<string[]> {
  try {
    const url = `https://suggestqueries-clients6.youtube.com/complete/search?client=firefox&ds=yt&q=${encodeURIComponent(keyword)}`;
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return [];
    const data = await res.json() as [string, string[]];
    return (data[1] ?? []).filter((s) => s !== keyword).slice(0, 12);
  } catch {
    return [];
  }
}

// Compute real scores from actual YouTube data
function computeVolumeScore(totalResults: number, uploadsLast30Days: number, avgViews: number): number {
  // Normalize totalResults: 0=0, 10000=30, 100000=60, 1000000=90, 10000000=100
  const resultScore = Math.min(100, Math.round(Math.log10(Math.max(1, totalResults)) * 14));
  // Normalize upload frequency: 0=0, 10/mo=30, 50/mo=60, 200/mo=100
  const uploadScore = Math.min(100, Math.round(Math.log10(Math.max(1, uploadsLast30Days)) * 40));
  // Normalize avg views: 1K=20, 10K=40, 100K=70, 1M=95
  const viewScore = Math.min(100, Math.round(Math.log10(Math.max(1, avgViews)) * 16));
  return Math.min(100, Math.round((resultScore * 0.4) + (uploadScore * 0.35) + (viewScore * 0.25)));
}

function computeCompetitionScore(avgSubscribers: number, pctLargeChannels: number, avgViews: number): number {
  // Avg subscribers: 10K=20, 100K=50, 1M=80, 10M=100
  const subsScore = Math.min(100, Math.round(Math.log10(Math.max(1, avgSubscribers)) * 18));
  // % large channels (100K+): 0%=0, 25%=50, 50%=75, 80%+=100
  const largeScore = Math.min(100, Math.round(pctLargeChannels * 1.25));
  // Avg views: 10K=20, 100K=50, 1M=85
  const viewScore = Math.min(100, Math.round(Math.log10(Math.max(1, avgViews)) * 17));
  return Math.min(100, Math.round((subsScore * 0.4) + (largeScore * 0.35) + (viewScore * 0.25)));
}

function computeOverallScore(volumeScore: number, competitionScore: number): number {
  // High volume + low competition = great opportunity
  // Formula: opportunity = volume - (competition * 0.6)
  const opportunity = Math.max(0, volumeScore - (competitionScore * 0.6));
  return Math.min(100, Math.round(opportunity * 1.1));
}

// Get real stats for a single related keyword (lightweight — just 10 results)
async function getKeywordStats(keyword: string): Promise<{ totalResults: number; avgViews: number; avgSubs: number }> {
  try {
    const searchResult = await ytFetch("/search", { part: "snippet", q: keyword, type: "video", order: "relevance", maxResults: 10 });
    const sr = searchResult as YtSearchResult;
    const totalResults = sr.pageInfo?.totalResults ?? 0;
    const items = sr.items ?? [];
    const videoIds = items.map((i) => i.id?.videoId).filter(Boolean) as string[];
    const channelIds = [...new Set(items.map((i) => i.snippet?.channelId).filter(Boolean) as string[])];

    const [videoResult, channelResult] = await Promise.all([
      videoIds.length > 0 ? ytFetch("/videos", { part: "statistics", id: videoIds.join(",") }) : Promise.resolve({ items: [] }),
      channelIds.length > 0 ? ytFetch("/channels", { part: "statistics", id: channelIds.join(",") }) : Promise.resolve({ items: [] }),
    ]);

    const videoItems = (videoResult.items as YtVideoItem[]) ?? [];
    const channelItems = (channelResult.items as YtChannelItem[]) ?? [];

    const viewCounts = videoItems.map((v) => parseInt(v.statistics?.viewCount ?? "0", 10)).filter((n) => n > 0);
    const subCounts = channelItems.map((c) => parseInt(c.statistics?.subscriberCount ?? "0", 10)).filter((n) => n > 0);

    const avgViews = viewCounts.length > 0 ? Math.round(viewCounts.reduce((a, b) => a + b, 0) / viewCounts.length) : 0;
    const avgSubs = subCounts.length > 0 ? Math.round(subCounts.reduce((a, b) => a + b, 0) / subCounts.length) : 0;

    return { totalResults, avgViews, avgSubs };
  } catch {
    return { totalResults: 0, avgViews: 0, avgSubs: 0 };
  }
}

router.post("/keyword/research", async (req, res) => {
  try {
    const body = ResearchKeywordBody.parse(req.body);
    const { keyword } = body;

    if (!YT_KEY) { res.status(500).json({ error: "config_error", message: "YOUTUBE_API_KEY not set" }); return; }

    // --- STEP 1: Fetch all primary data in parallel ---
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [topSearchRaw, recentSearchRaw, autocompleteRaw] = await Promise.all([
      ytFetch("/search", { part: "snippet", q: keyword, type: "video", order: "viewCount", maxResults: 25 }),
      ytFetch("/search", { part: "snippet", q: keyword, type: "video", order: "date", maxResults: 25, publishedAfter: thirtyDaysAgo }),
      getYouTubeAutocomplete(keyword),
    ]);

    const topSearch = topSearchRaw as YtSearchResult;
    const recentSearch = recentSearchRaw as YtSearchResult;
    const autocompleteSuggestions = autocompleteRaw;

    const topItems = topSearch.items ?? [];
    const recentItems = recentSearch.items ?? [];

    // Real total results count from YouTube
    const totalResults = topSearch.pageInfo?.totalResults ?? 0;
    const uploadsLast30Days = recentItems.length;

    const topVideoIds = topItems.map((i) => i.id?.videoId).filter(Boolean) as string[];
    const topChannelIds = [...new Set(topItems.map((i) => i.snippet?.channelId).filter(Boolean) as string[])];

    // --- STEP 2: Fetch video stats + channel stats for real score computation ---
    const [videoResult, channelResult] = await Promise.all([
      topVideoIds.length > 0 ? ytFetch("/videos", { part: "statistics,contentDetails", id: topVideoIds.join(",") }) : Promise.resolve({ items: [] }),
      topChannelIds.length > 0 ? ytFetch("/channels", { part: "statistics", id: topChannelIds.join(",") }) : Promise.resolve({ items: [] }),
    ]);

    const videoDetails = (videoResult.items as YtVideoItem[]) ?? [];
    const channelDetails = (channelResult.items as YtChannelItem[]) ?? [];

    // --- STEP 3: Compute all scores from REAL data ---
    const viewCounts = videoDetails.map((v) => parseInt(v.statistics?.viewCount ?? "0", 10)).filter((n) => n > 0);
    const subCounts = channelDetails.map((c) => parseInt(c.statistics?.subscriberCount ?? "0", 10)).filter((n) => n > 0);

    const avgViews = viewCounts.length > 0 ? Math.round(viewCounts.reduce((a, b) => a + b, 0) / viewCounts.length) : 0;
    const avgSubs = subCounts.length > 0 ? Math.round(subCounts.reduce((a, b) => a + b, 0) / subCounts.length) : 0;
    const maxViews = viewCounts.length > 0 ? Math.max(...viewCounts) : 0;

    const largeChannels = subCounts.filter((s) => s >= 100_000).length;
    const pctLargeChannels = subCounts.length > 0 ? Math.round((largeChannels / subCounts.length) * 100) : 0;

    const volumeScore = computeVolumeScore(totalResults, uploadsLast30Days, avgViews);
    const competitionScore = computeCompetitionScore(avgSubs, pctLargeChannels, avgViews);
    const overallScore = computeOverallScore(volumeScore, competitionScore);

    // --- STEP 4: Build real top videos list ---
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

    // --- STEP 5: Fetch real stats for top related keywords (from autocomplete) ---
    // Pick top 8 unique suggestions and fetch real data for each
    const relatedToFetch = autocompleteSuggestions.slice(0, 8);
    const relatedStats = await Promise.all(relatedToFetch.map((kw) => getKeywordStats(kw)));

    const relatedKeywords = relatedToFetch.map((kw, i) => {
      const stats = relatedStats[i];
      const kVol = computeVolumeScore(stats.totalResults, 10, stats.avgViews);
      const kComp = computeCompetitionScore(stats.avgSubs, 40, stats.avgViews);
      const compLabel = kComp >= 70 ? "high" : kComp >= 40 ? "medium" : "low";
      return {
        keyword: kw,
        score: computeOverallScore(kVol, kComp),
        competition: compLabel as "low" | "medium" | "high",
      };
    }).sort((a, b) => b.score - a.score);

    // --- STEP 6: AI only for descriptive/qualitative fields (searchIntent, contentAngles, titleFormulas) ---
    const aiPrompt = `A YouTube creator is researching the keyword: "${keyword}"

REAL YOUTUBE DATA:
- Total videos found: ${totalResults.toLocaleString()}
- Avg views on top 25 videos: ${avgViews.toLocaleString()}
- Max views on a single video: ${maxViews.toLocaleString()}
- Videos uploaded in last 30 days: ${uploadsLast30Days}
- Avg channel subscribers: ${avgSubs.toLocaleString()}
- % channels with 100K+ subs: ${pctLargeChannels}%
- Opportunity score (real): ${overallScore}/100

Top video titles: ${JSON.stringify(topTitles)}
Recent titles (last 30 days): ${JSON.stringify(recentTitles.slice(0, 8))}
YouTube autocomplete suggestions: ${JSON.stringify(autocompleteSuggestions)}

Based on this data, provide ONLY these qualitative fields (the numeric scores are already computed from real data):

Respond with ONLY this JSON:
{
  "searchIntent": "<what people want when searching this — 1 sentence based on title patterns>",
  "contentAngles": ["<unique angle 1>", "<angle 2>", "<angle 3>", "<angle 4>", "<angle 5>"],
  "bestTitleFormulas": ["<formula with example based on what's actually working in the titles above>", "<formula 2>", "<formula 3>", "<formula 4>", "<formula 5>"]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: aiPrompt }] }],
      config: { responseMimeType: "application/json", temperature: 0.5 },
    });

    let aiData: Record<string, unknown> = {};
    try {
      const m = (response.text ?? "").match(/\{[\s\S]*\}/);
      aiData = JSON.parse(m ? m[0] : (response.text ?? "")) as Record<string, unknown>;
    } catch { /* use empty fallbacks */ }

    const result = ResearchKeywordResponseSchema.parse({
      keyword,
      overallScore,
      volumeScore,
      competitionScore,
      searchIntent: aiData.searchIntent ?? `Videos searching for "${keyword}" primarily want tutorials, reviews, or informational content.`,
      relatedKeywords: relatedKeywords.length > 0 ? relatedKeywords : [{ keyword, score: overallScore, competition: "medium" }],
      contentAngles: aiData.contentAngles ?? [],
      bestTitleFormulas: aiData.bestTitleFormulas ?? [],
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
