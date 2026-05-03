import { Router, type IRouter } from "express";
import { FindChannelOutliersBody, FindChannelOutliersResponse } from "@workspace/api-zod";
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

function parseChannelInput(input: string): { type: "id" | "handle" | "username"; value: string } {
  const trimmed = input.trim();
  let pathname = trimmed;
  try {
    const urlStr = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
    pathname = new URL(urlStr).pathname;
  } catch {}
  const channelMatch = pathname.match(/\/channel\/(UC[\w-]+)/);
  if (channelMatch) return { type: "id", value: channelMatch[1] };
  const handleMatch = pathname.match(/\/@([\w.-]+)/);
  if (handleMatch) return { type: "handle", value: `@${handleMatch[1]}` };
  const customMatch = pathname.match(/\/(?:c|user)\/([\w.-]+)/);
  if (customMatch) return { type: "username", value: customMatch[1] };
  if (/^UC[\w-]{22}$/.test(trimmed)) return { type: "id", value: trimmed };
  if (trimmed.startsWith("@")) return { type: "handle", value: trimmed };
  return { type: "username", value: trimmed };
}

interface FullChannelItem {
  id?: string;
  snippet?: {
    title?: string; customUrl?: string; publishedAt?: string;
    thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
  };
  statistics?: { subscriberCount?: string; viewCount?: string; videoCount?: string };
  contentDetails?: { relatedPlaylists?: { uploads?: string } };
}
interface PlaylistVideoItem {
  snippet?: { resourceId?: { videoId?: string } };
}
interface VideoDetail {
  id?: string;
  snippet?: {
    title?: string; publishedAt?: string; channelTitle?: string; channelId?: string;
    thumbnails?: { medium?: { url?: string }; maxres?: { url?: string }; default?: { url?: string } };
  };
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

function median(arr: number[]): number {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

router.post("/channel/outliers", async (req, res) => {
  try {
    const body = FindChannelOutliersBody.parse(req.body);
    const { channelUrl } = body;

    if (!YT_KEY) { res.status(500).json({ error: "config_error", message: "YOUTUBE_API_KEY not set" }); return; }

    // 1. Resolve channel
    const parsed = parseChannelInput(channelUrl);
    const channelParams: Record<string, string> = { part: "snippet,statistics,contentDetails" };
    if (parsed.type === "id") channelParams.id = parsed.value;
    else if (parsed.type === "handle") channelParams.forHandle = parsed.value;
    else channelParams.forUsername = parsed.value;

    const channelResult = await ytFetch("/channels", channelParams);
    const channelItems = (channelResult.items as FullChannelItem[]) ?? [];
    if (!channelItems.length) { res.status(404).json({ error: "not_found", message: "Channel not found." }); return; }

    const ch = channelItems[0];
    const channelId = ch.id ?? "";
    const channelName = ch.snippet?.title ?? "";
    const handle = ch.snippet?.customUrl ?? "";
    const avatarUrl = ch.snippet?.thumbnails?.high?.url ?? ch.snippet?.thumbnails?.medium?.url ?? ch.snippet?.thumbnails?.default?.url ?? "";
    const subscriberCount = parseInt(ch.statistics?.subscriberCount ?? "0", 10);
    const uploadsPlaylistId = ch.contentDetails?.relatedPlaylists?.uploads ?? "";

    if (!uploadsPlaylistId) { res.status(500).json({ error: "no_playlist", message: "No uploads playlist found." }); return; }

    // 2. Fetch recent 50 videos
    const playlistResult = await ytFetch("/playlistItems", { part: "snippet", playlistId: uploadsPlaylistId, maxResults: 50 });
    const playlistItems = (playlistResult.items as PlaylistVideoItem[]) ?? [];
    const videoIds = playlistItems.map((i) => i.snippet?.resourceId?.videoId).filter(Boolean) as string[];
    if (!videoIds.length) { res.status(500).json({ error: "no_videos", message: "No videos found." }); return; }

    // 3. Fetch video details in chunks
    const chunks: string[][] = [];
    for (let i = 0; i < videoIds.length; i += 50) chunks.push(videoIds.slice(i, i + 50));
    const videoResults = await Promise.all(chunks.map((ids) => ytFetch("/videos", { part: "snippet,statistics,contentDetails", id: ids.join(",") })));
    const videoDetails: VideoDetail[] = videoResults.flatMap((r) => (r.items as VideoDetail[]) ?? []);

    // 4. Compute outlier scores
    const viewCounts = videoDetails.map((v) => parseInt(v.statistics?.viewCount ?? "0", 10));
    const channelMedianViews = median(viewCounts.filter((n) => n > 0));
    const channelAvgViews = viewCounts.length > 0 ? Math.round(viewCounts.reduce((a, b) => a + b, 0) / viewCounts.length) : 0;

    const videos = videoDetails.map((v) => {
      const views = parseInt(v.statistics?.viewCount ?? "0", 10);
      const likes = parseInt(v.statistics?.likeCount ?? "0", 10);
      const comments = parseInt(v.statistics?.commentCount ?? "0", 10);
      const publishedAt = v.snippet?.publishedAt ?? new Date().toISOString();
      const daysOld = Math.max(0.1, (Date.now() - new Date(publishedAt).getTime()) / (1000 * 60 * 60 * 24));
      const hoursOld = daysOld * 24;
      const vph = Math.round((views / hoursOld) * 10) / 10;
      const outlierScore = channelMedianViews > 0 ? Math.round((views / channelMedianViews) * 100) / 100 : 0;
      const status = outlierScore >= 5 ? "Viral" : outlierScore >= 2 ? "Overperforming" : outlierScore >= 0.5 ? "Normal" : "Underperforming";
      return {
        videoId: v.id ?? "",
        title: v.snippet?.title ?? "",
        thumbnailUrl: v.snippet?.thumbnails?.medium?.url ?? v.snippet?.thumbnails?.default?.url ?? `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
        publishedAt,
        viewCount: views,
        likeCount: likes || undefined,
        commentCount: comments || undefined,
        duration: v.contentDetails?.duration ? parseDuration(v.contentDetails.duration) : undefined,
        outlierScore,
        status,
        daysOld: Math.round(daysOld),
        vph,
      };
    })
      .filter((v) => v.videoId && v.title)
      .sort((a, b) => b.outlierScore - a.outlierScore);

    // 5. AI analysis of top outliers
    const topOutlierVideos = videos.filter((v) => v.status === "Viral" || v.status === "Overperforming").slice(0, 6);
    const bottomVideos = videos.filter((v) => v.status === "Underperforming").slice(-3);

    const aiPrompt = `Analyze why these YouTube videos from "${channelName}" significantly outperformed the channel's median (${channelMedianViews.toLocaleString()} views).

OUTLIER VIDEOS (sorted by performance vs channel average):
${topOutlierVideos.map((v, i) => `${i + 1}. "${v.title}" — ${v.viewCount.toLocaleString()} views (${v.outlierScore}× median) — ${v.daysOld} days old`).join("\n")}

UNDERPERFORMING VIDEOS:
${bottomVideos.map((v) => `- "${v.title}" — ${v.viewCount.toLocaleString()} views (${v.outlierScore}× median)`).join("\n")}

CHANNEL CONTEXT:
- Subscribers: ${subscriberCount.toLocaleString()}
- Median views: ${channelMedianViews.toLocaleString()}
- Average views: ${channelAvgViews.toLocaleString()}

Analyze:
1. WHY each outlier video worked (specific reasons from its title/topic)
2. What patterns the outliers share
3. What title formulas created the viral effect
4. What topics to replicate

Respond ONLY with this JSON:
{
  "topOutliers": [
    {
      "videoId": "${topOutlierVideos[0]?.videoId ?? ""}",
      "whyItWorked": "<specific reason — reference the title, topic angle, and format>",
      "titlePattern": "<e.g. 'Listicle + specific number + emotional hook'>",
      "keyInsight": "<1 key takeaway a creator can immediately replicate>"
    }
    ${topOutlierVideos.slice(1).map((v) => `, { "videoId": "${v.videoId}", "whyItWorked": "<...>", "titlePattern": "<...>", "keyInsight": "<...>" }`).join("")}
  ],
  "aiInsights": {
    "mainPattern": "<2-3 sentences: the main common thread in all outlier videos — topic, format, title style, thumbnail type>",
    "suggestedTopics": ["<topic idea 1 based on what worked>", "<topic 2>", "<topic 3>", "<topic 4>", "<topic 5>"],
    "titleFormulas": ["<proven title formula from the outliers>", "<formula 2>", "<formula 3>"],
    "whatToAvoid": "<1-2 sentences on what the underperforming videos have in common — what to avoid>"
  }
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: aiPrompt }] }],
      config: { responseMimeType: "application/json", temperature: 0.6 },
    });

    let aiData: { topOutliers: unknown[]; aiInsights: unknown };
    try {
      const m = (response.text ?? "").match(/\{[\s\S]*\}/);
      aiData = JSON.parse(m ? m[0] : (response.text ?? "")) as typeof aiData;
    } catch { throw new Error("AI returned invalid JSON"); }

    // Merge AI analysis with video data
    const topOutliers = (aiData.topOutliers as Array<{ videoId: string; whyItWorked: string; titlePattern: string; keyInsight: string }>).map((ai) => {
      const vid = topOutlierVideos.find((v) => v.videoId === ai.videoId) ?? topOutlierVideos[0];
      return {
        videoId: ai.videoId || vid?.videoId || "",
        title: vid?.title ?? "",
        thumbnailUrl: vid?.thumbnailUrl ?? "",
        viewCount: vid?.viewCount ?? 0,
        outlierScore: vid?.outlierScore ?? 0,
        whyItWorked: ai.whyItWorked ?? "",
        titlePattern: ai.titlePattern ?? "",
        keyInsight: ai.keyInsight ?? "",
      };
    }).filter((o) => o.videoId);

    const result = FindChannelOutliersResponse.parse({
      channelId,
      channelName,
      handle,
      avatarUrl,
      subscriberCount,
      channelAvgViews,
      channelMedianViews,
      totalVideosAnalyzed: videos.length,
      videos,
      topOutliers,
      aiInsights: aiData.aiInsights,
      analyzedAt: new Date().toISOString(),
    });

    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: "outlier_error", message: `HTTP 500 Internal Server Error: ${message}` });
  }
});

export default router;
