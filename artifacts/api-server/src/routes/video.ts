import { Router, type IRouter } from "express";
import { AnalyzeVideoBody, AnalyzeVideoResponse } from "@workspace/api-zod";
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

function extractVideoId(input: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/,
  ];
  for (const p of patterns) {
    const m = input.match(p);
    if (m) return m[1];
  }
  return null;
}

function parseDuration(iso: string): string {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return "";
  const h = parseInt(m[1] ?? "0"), min = parseInt(m[2] ?? "0"), sec = parseInt(m[3] ?? "0");
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

router.post("/video/analyze", async (req, res) => {
  try {
    const body = AnalyzeVideoBody.parse(req.body);
    const { videoUrl } = body;

    if (!YT_KEY) { res.status(500).json({ error: "config_error", message: "YOUTUBE_API_KEY not set" }); return; }

    const videoId = extractVideoId(videoUrl.trim());
    if (!videoId) { res.status(400).json({ error: "invalid_url", message: "Could not extract a YouTube video ID from the URL." }); return; }

    const videoResult = await ytFetch("/videos", { part: "snippet,statistics,contentDetails", id: videoId });
    const items = (videoResult.items as Record<string, unknown>[]) ?? [];
    if (items.length === 0) { res.status(404).json({ error: "not_found", message: "Video not found. It may be private or deleted." }); return; }

    const item = items[0] as {
      snippet?: { title?: string; channelTitle?: string; channelId?: string; publishedAt?: string; description?: string; tags?: string[]; thumbnails?: { medium?: { url?: string }; maxres?: { url?: string } } };
      statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
      contentDetails?: { duration?: string };
    };

    const title = item.snippet?.title ?? "";
    const description = item.snippet?.description ?? "";
    const tags = item.snippet?.tags ?? [];
    const viewCount = parseInt(item.statistics?.viewCount ?? "0", 10);
    const likeCount = parseInt(item.statistics?.likeCount ?? "0", 10);
    const commentCount = parseInt(item.statistics?.commentCount ?? "0", 10);
    const duration = parseDuration(item.contentDetails?.duration ?? "");
    const thumbnailUrl = item.snippet?.thumbnails?.maxres?.url ?? item.snippet?.thumbnails?.medium?.url ?? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
    const publishedAt = item.snippet?.publishedAt ?? new Date().toISOString();
    const channelTitle = item.snippet?.channelTitle ?? "";
    const channelId = item.snippet?.channelId ?? "";

    const engagementRate = viewCount > 0 ? Math.round((likeCount / viewCount) * 1000) / 10 : 0;
    const daysOld = Math.max(1, Math.round((Date.now() - new Date(publishedAt).getTime()) / (1000 * 60 * 60 * 24)));
    const vph = Math.round(viewCount / (daysOld * 24));

    const prompt = `Analyze this YouTube video's SEO and give a detailed score breakdown.

VIDEO DATA:
Title: "${title}"
Description (first 500 chars): "${description.slice(0, 500)}"
Tags (${tags.length} total): ${JSON.stringify(tags.slice(0, 20))}
Views: ${viewCount.toLocaleString()}
Likes: ${likeCount.toLocaleString()}
Comments: ${commentCount.toLocaleString()}
Engagement rate: ${engagementRate}%
Duration: ${duration}
Views per hour: ${vph}
Days since published: ${daysOld}

Score each category 0-100 and provide specific, actionable feedback. Be honest and critical.

Respond with ONLY this JSON:
{
  "seoScore": <weighted average 0-100>,
  "titleScore": {
    "score": <0-100>,
    "max": 100,
    "feedback": "<specific feedback about this title>",
    "tips": ["<specific improvement tip 1>", "<tip 2>", "<tip 3>"]
  },
  "descriptionScore": {
    "score": <0-100>,
    "max": 100,
    "feedback": "<specific feedback about the description>",
    "tips": ["<tip 1>", "<tip 2>", "<tip 3>"]
  },
  "tagsScore": {
    "score": <0-100>,
    "max": 100,
    "feedback": "<specific feedback about the tags>",
    "tips": ["<tip 1>", "<tip 2>", "<tip 3>"]
  },
  "engagementScore": {
    "score": <0-100>,
    "max": 100,
    "feedback": "<specific feedback about engagement metrics>",
    "tips": ["<tip 1>", "<tip 2>", "<tip 3>"]
  },
  "recommendations": ["<top priority action 1>", "<action 2>", "<action 3>", "<action 4>", "<action 5>"],
  "improvedTitle": "<your suggested improved version of the title>"
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { responseMimeType: "application/json", temperature: 0.5 },
    });

    let aiData: Record<string, unknown>;
    try {
      const m = (response.text ?? "").match(/\{[\s\S]*\}/);
      aiData = JSON.parse(m ? m[0] : (response.text ?? "")) as Record<string, unknown>;
    } catch { throw new Error("AI returned invalid JSON"); }

    const result = AnalyzeVideoResponse.parse({
      videoId, title, channelTitle, channelId, publishedAt, thumbnailUrl,
      viewCount, likeCount, commentCount, duration, tags, description: description.slice(0, 500),
      seoScore: aiData.seoScore,
      titleScore: aiData.titleScore,
      descriptionScore: aiData.descriptionScore,
      tagsScore: aiData.tagsScore,
      engagementScore: aiData.engagementScore,
      recommendations: aiData.recommendations,
      improvedTitle: aiData.improvedTitle,
      analyzedAt: new Date().toISOString(),
    });

    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: "analyze_error", message: `HTTP 500 Internal Server Error: ${message}` });
  }
});

export default router;
