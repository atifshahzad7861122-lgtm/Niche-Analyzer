import { Router, type IRouter } from "express";
import { AnalyzeChannelBody, AnalyzeChannelResponse } from "@workspace/api-zod";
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
    title?: string;
    description?: string;
    customUrl?: string;
    publishedAt?: string;
    thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
  };
  statistics?: { viewCount?: string; subscriberCount?: string; videoCount?: string };
  contentDetails?: { relatedPlaylists?: { uploads?: string } };
}

interface PlaylistVideoItem {
  snippet?: { resourceId?: { videoId?: string }; publishedAt?: string };
}

interface VideoDetail {
  id?: string;
  snippet?: {
    title?: string;
    publishedAt?: string;
    channelTitle?: string;
    channelId?: string;
    description?: string;
    thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
  };
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
  contentDetails?: { duration?: string };
}

function parseDurationMinutes(iso: string): number {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return parseInt(m[1] ?? "0") * 60 + parseInt(m[2] ?? "0") + Math.round(parseInt(m[3] ?? "0") / 60);
}

function formatDuration(iso: string): string {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return "";
  const h = parseInt(m[1] ?? "0");
  const min = parseInt(m[2] ?? "0");
  const sec = parseInt(m[3] ?? "0");
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

router.post("/channel/analyze", async (req, res) => {
  try {
    const body = AnalyzeChannelBody.parse(req.body);
    const { channelUrl } = body;

    if (!YT_KEY) {
      res.status(500).json({ error: "config_error", message: "YOUTUBE_API_KEY is not set" });
      return;
    }

    // 1. Parse URL and fetch channel
    const parsed = parseChannelInput(channelUrl);
    const channelParams: Record<string, string> = {
      part: "snippet,statistics,contentDetails",
    };
    if (parsed.type === "id") channelParams.id = parsed.value;
    else if (parsed.type === "handle") channelParams.forHandle = parsed.value;
    else channelParams.forUsername = parsed.value;

    const channelResult = await ytFetch("/channels", channelParams);
    const channelItems = (channelResult.items as FullChannelItem[]) ?? [];

    if (channelItems.length === 0) {
      res.status(404).json({ error: "not_found", message: "Channel not found. Check the URL and try again." });
      return;
    }

    const channelData = channelItems[0];
    const channelId = channelData.id ?? "";
    const uploadsPlaylistId = channelData.contentDetails?.relatedPlaylists?.uploads ?? "";

    if (!uploadsPlaylistId) {
      res.status(500).json({ error: "no_playlist", message: "Could not find uploads playlist." });
      return;
    }

    // 2. Fetch up to 50 recent uploads
    const playlistResult = await ytFetch("/playlistItems", {
      part: "snippet",
      playlistId: uploadsPlaylistId,
      maxResults: 50,
    });
    const playlistItems = (playlistResult.items as PlaylistVideoItem[]) ?? [];
    const videoIds = playlistItems
      .map((i) => i.snippet?.resourceId?.videoId)
      .filter(Boolean) as string[];

    if (videoIds.length === 0) {
      res.status(500).json({ error: "no_videos", message: "No videos found for this channel." });
      return;
    }

    // 3. Fetch video stats in chunks of 50
    const chunks: string[][] = [];
    for (let i = 0; i < videoIds.length; i += 50) chunks.push(videoIds.slice(i, i + 50));
    const videoResults = await Promise.all(
      chunks.map((ids) =>
        ytFetch("/videos", { part: "snippet,statistics,contentDetails", id: ids.join(",") })
      )
    );
    const videoDetails: VideoDetail[] = videoResults.flatMap((r) => (r.items as VideoDetail[]) ?? []);

    // 4. Compute stats
    const viewCounts = videoDetails.map((v) => parseInt(v.statistics?.viewCount ?? "0", 10)).filter((n) => n > 0);
    const likeCounts = videoDetails.map((v) => parseInt(v.statistics?.likeCount ?? "0", 10)).filter((n) => n >= 0);
    const engagementRates = videoDetails
      .map((v) => {
        const views = parseInt(v.statistics?.viewCount ?? "0", 10);
        const likes = parseInt(v.statistics?.likeCount ?? "0", 10);
        return views > 0 ? Math.round((likes / views) * 1000) / 10 : 0;
      })
      .filter((r) => r > 0);
    const durations = videoDetails
      .map((v) => parseDurationMinutes(v.contentDetails?.duration ?? ""))
      .filter((d) => d >= 0);

    const avg = (arr: number[]) => (arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0);
    const avgViews = avg(viewCounts);
    const avgLikes = avg(likeCounts);
    const avgEngagement =
      engagementRates.length > 0
        ? Math.round((engagementRates.reduce((a, b) => a + b, 0) / engagementRates.length) * 10) / 10
        : 0;

    // Upload frequency
    const pubDates = videoDetails
      .map((v) => new Date(v.snippet?.publishedAt ?? "").getTime())
      .filter((t) => !isNaN(t))
      .sort((a, b) => b - a);
    let uploadFrequency = "Unknown";
    if (pubDates.length >= 2) {
      const span = pubDates[0] - pubDates[Math.min(pubDates.length - 1, 20)];
      const count = Math.min(pubDates.length, 21) - 1;
      if (span > 0 && count > 0) {
        const avgDays = span / count / (1000 * 60 * 60 * 24);
        if (avgDays <= 1) uploadFrequency = "Daily";
        else if (avgDays <= 3.5) uploadFrequency = `${Math.round(7 / avgDays)} videos/week`;
        else if (avgDays <= 10) uploadFrequency = `${Math.round(30 / avgDays)} videos/month`;
        else uploadFrequency = `Every ~${Math.round(avgDays)} days`;
      }
    }

    // Top videos by views
    const topVideos = [...videoDetails]
      .sort((a, b) => parseInt(b.statistics?.viewCount ?? "0", 10) - parseInt(a.statistics?.viewCount ?? "0", 10))
      .slice(0, 10)
      .map((v) => ({
        videoId: v.id ?? "",
        title: v.snippet?.title ?? "",
        channelTitle: channelData.snippet?.title ?? "",
        channelId,
        publishedAt: v.snippet?.publishedAt ?? new Date().toISOString(),
        thumbnailUrl:
          v.snippet?.thumbnails?.medium?.url ??
          v.snippet?.thumbnails?.default?.url ??
          `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
        viewCount: parseInt(v.statistics?.viewCount ?? "0", 10) || undefined,
        likeCount: parseInt(v.statistics?.likeCount ?? "0", 10) || undefined,
        commentCount: parseInt(v.statistics?.commentCount ?? "0", 10) || undefined,
        duration: v.contentDetails?.duration ? formatDuration(v.contentDetails.duration) : undefined,
        description: v.snippet?.description?.slice(0, 200),
        subscriberCount: parseInt(channelData.statistics?.subscriberCount ?? "0", 10) || undefined,
      }));

    const subscriberCount = parseInt(channelData.statistics?.subscriberCount ?? "0", 10);
    const totalViews = parseInt(channelData.statistics?.viewCount ?? "0", 10);
    const videoCount = parseInt(channelData.statistics?.videoCount ?? "0", 10);

    // ── Monetization eligibility ──────────────────────────────────────────────
    // YPP requires: 1,000 subscribers AND 4,000 public watch hours in last 12 months
    const avgVideoLengthMinutes = durations.length > 0
      ? durations.reduce((a, b) => a + b, 0) / durations.length
      : 7; // fallback to average YouTube length

    // Estimate watch hours: totalViews × avgVideoLength(h) × 40% retention
    const estimatedWatchHours = Math.round(totalViews * (avgVideoLengthMinutes / 60) * 0.4);

    const channelAgeMs = Date.now() - new Date(channelData.snippet?.publishedAt ?? "").getTime();
    const channelAgeMonths = Math.max(0, Math.round(channelAgeMs / (1000 * 60 * 60 * 24 * 30)));

    const subscribersMet = subscriberCount >= 1000;
    const watchHoursMet = estimatedWatchHours >= 4000;
    const isEligible = subscribersMet && watchHoursMet && videoCount >= 1;

    // YPP readiness score (weighted)
    const subScore = Math.min(100, Math.round((subscriberCount / 1000) * 50));
    const watchScore = Math.min(50, Math.round((estimatedWatchHours / 4000) * 50));
    const yppReadinessScore = Math.min(100, subScore + watchScore);

    const verdict = isEligible
      ? "Eligible"
      : yppReadinessScore >= 60
      ? "Almost There"
      : "Needs Work";

    const whatsMissing: string[] = [];
    if (!subscribersMet) {
      const needed = 1000 - subscriberCount;
      whatsMissing.push(`${needed.toLocaleString()} more subscribers needed (have ${subscriberCount.toLocaleString()}, need 1,000)`);
    }
    if (!watchHoursMet) {
      const needed = 4000 - estimatedWatchHours;
      whatsMissing.push(`~${needed.toLocaleString()} more watch hours needed (estimated ${estimatedWatchHours.toLocaleString()}, need 4,000)`);
    }
    if (videoCount === 0) whatsMissing.push("No public videos found — upload content first");

    const monetizationTips: string[] = isEligible
      ? [
          "Apply for YPP in YouTube Studio → Earn → Get Started",
          "Enable mid-roll ads on videos longer than 8 minutes for extra revenue",
          "Add channel memberships and Super Thanks to diversify income",
          "Link an AdSense account if you haven't already",
          "Keep community guidelines clean — any strike pauses monetization",
        ]
      : [
          ...(subscribersMet ? [] : ["Post consistently — channels that upload 2–3×/week grow subscribers 3× faster"]),
          ...(subscribersMet ? [] : ["Ask viewers to subscribe at the 30% mark of the video when engagement is highest"]),
          ...(watchHoursMet ? [] : ["Longer videos (8–15 min) accumulate watch hours much faster than Shorts"]),
          ...(watchHoursMet ? [] : ["Create series/playlists — viewers binge-watch, boosting your watch hours automatically"]),
          "Optimize titles and thumbnails to improve CTR → more views → more watch hours",
        ];

    const monetizationStatus = {
      isEligible,
      verdict,
      yppReadinessScore,
      subscriberCount,
      subscribersMet,
      estimatedWatchHours,
      watchHoursMet,
      videoCount,
      channelAgeMonths,
      avgVideoLengthMinutes: Math.round(avgVideoLengthMinutes * 10) / 10,
      whatsMissing,
      requirements: [
        {
          label: "1,000 Subscribers",
          current: subscriberCount,
          required: 1000,
          met: subscribersMet,
          detail: subscribersMet
            ? `${subscriberCount.toLocaleString()} subscribers ✓`
            : `${subscriberCount.toLocaleString()} / 1,000 — need ${(1000 - subscriberCount).toLocaleString()} more`,
        },
        {
          label: "4,000 Watch Hours",
          current: estimatedWatchHours,
          required: 4000,
          met: watchHoursMet,
          detail: watchHoursMet
            ? `~${estimatedWatchHours.toLocaleString()} watch hours ✓`
            : `~${estimatedWatchHours.toLocaleString()} / 4,000 hrs — need ~${Math.max(0, 4000 - estimatedWatchHours).toLocaleString()} more`,
        },
        {
          label: "Public Videos",
          current: videoCount,
          required: 1,
          met: videoCount >= 1,
          detail: `${videoCount} public video${videoCount !== 1 ? "s" : ""} uploaded`,
        },
        {
          label: "Channel Age",
          current: channelAgeMonths,
          required: 0,
          met: true,
          detail: `Channel created ${channelAgeMonths >= 12 ? `${Math.floor(channelAgeMonths / 12)} year${Math.floor(channelAgeMonths / 12) !== 1 ? "s" : ""}` : `${channelAgeMonths} month${channelAgeMonths !== 1 ? "s" : ""}`} ago`,
        },
      ],
      tips: monetizationTips,
    };
    // ─────────────────────────────────────────────────────────────────────────
    const channelName = channelData.snippet?.title ?? "";
    const handle = channelData.snippet?.customUrl ?? "";
    const description = channelData.snippet?.description ?? "";
    const avatarUrl =
      channelData.snippet?.thumbnails?.high?.url ??
      channelData.snippet?.thumbnails?.medium?.url ??
      channelData.snippet?.thumbnails?.default?.url ??
      "";
    const joinedAt = channelData.snippet?.publishedAt ?? new Date().toISOString();

    const contextSummary = {
      channel: { name: channelName, handle, subscriberCount, totalViews, videoCount, joinedAt, description: description.slice(0, 400) },
      performance: {
        avgViewsPerVideo: avgViews,
        avgLikesPerVideo: avgLikes,
        avgEngagementRatePct: avgEngagement,
        uploadFrequency,
        videosAnalyzed: videoDetails.length,
        shortFormVideos: durations.filter((d) => d <= 1).length,
        longFormVideos: durations.filter((d) => d > 5).length,
      },
      topPerformingVideos: topVideos.slice(0, 10).map((v) => ({ title: v.title, views: v.viewCount })),
      recentVideoTitles: videoDetails.slice(0, 20).map((v) => v.snippet?.title ?? "").filter(Boolean),
    };

    // 5. AI roadmap generation
    const userPrompt = `Analyze this YouTube channel and create a complete growth roadmap.

=== CHANNEL DATA ===
${JSON.stringify(contextSummary, null, 2)}

=== INSTRUCTIONS ===
Be specific — reference actual numbers, video titles, and patterns from the data above.

Respond with ONLY this exact JSON structure (no markdown, no extra text):
{
  "roadmap": {
    "summary": "3-4 sentences about the channel's current position, what it does well, and overall health",
    "niche": "The specific content niche this channel occupies",
    "currentStrengths": ["5-6 specific strengths backed by data from above"],
    "contentGaps": ["5-6 specific content gaps or missed opportunities based on what top channels do but this one doesn't"],
    "growthStrategy": ["7 prioritized, channel-specific growth tactics — reference their actual content"],
    "contentCalendar": "Specific upload schedule recommendation: how many videos per week, what types (short vs long), and topic rotation strategy",
    "monetizationPlan": "Detailed plan: what to pursue at 0-1k, 1k-10k, 10k-100k, and 100k+ subscribers",
    "videoIdeas": ["10 specific, ready-to-film video titles tailored to this exact channel and niche — original but inspired by top performers"],
    "estimatedGrowthTimeline": "Realistic quarter-by-quarter growth projection if the strategy is followed",
    "finalVerdict": "3-4 sentence honest assessment: current potential, biggest opportunity, and the #1 thing to do this week"
  }
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      config: {
        systemInstruction:
          "You are a top YouTube growth strategist. Your analysis is always specific and data-driven, never generic. Reference actual numbers from the data provided.",
        responseMimeType: "application/json",
        temperature: 0.7,
      },
    });

    const rawText = response.text ?? "";
    let roadmapData: { roadmap: unknown };
    try {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      roadmapData = JSON.parse(jsonMatch ? jsonMatch[0] : rawText) as { roadmap: unknown };
    } catch {
      throw new Error(`AI returned invalid JSON: ${rawText.slice(0, 200)}`);
    }

    const result = AnalyzeChannelResponse.parse({
      channelId,
      channelName,
      handle,
      description,
      avatarUrl,
      subscriberCount,
      totalViews,
      videoCount,
      joinedAt,
      averageViews: avgViews,
      averageLikes: avgLikes,
      averageEngagementRate: avgEngagement,
      uploadFrequency,
      topVideos,
      roadmap: roadmapData.roadmap,
      monetizationStatus,
      analyzedAt: new Date().toISOString(),
    });

    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: "analysis_error", message: `HTTP 500 Internal Server Error: ${message}` });
  }
});

export default router;
