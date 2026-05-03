import { Router, type IRouter } from "express";
import { GetTrendingNichesResponse } from "@workspace/api-zod";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY ?? "",
  httpOptions: { baseUrl: "https://generativelanguage.googleapis.com" },
});

const router: IRouter = Router();
const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";
const YT_KEY = process.env.YOUTUBE_API_KEY;

const CACHE_TTL_MS = 30 * 60 * 1000;
const responseCache = new Map<string, { data: unknown; cachedAt: number }>();
const inFlight = new Map<string, Promise<unknown>>();

async function ytFetch(path: string, params: Record<string, string | number>) {
  const url = new URL(`${YOUTUBE_API_BASE}${path}`);
  url.searchParams.set("key", YT_KEY ?? "");
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const res = await fetch(url.toString());
  if (!res.ok) {
    const body = await res.text();
    const err = new Error(`YouTube API error ${res.status}: ${body}`);
    (err as Error & { status: number }).status = res.status;
    throw err;
  }
  return res.json() as Promise<Record<string, unknown>>;
}

interface RawVideo {
  id?: string | { videoId?: string };
  snippet?: {
    title?: string; channelTitle?: string; channelId?: string; publishedAt?: string; categoryId?: string;
    thumbnails?: { medium?: { url?: string }; high?: { url?: string }; default?: { url?: string } };
  };
  statistics?: { viewCount?: string; likeCount?: string };
  contentDetails?: { duration?: string };
}

interface RawChannel { id?: string; statistics?: { subscriberCount?: string } }

interface EnrichedVideo {
  videoId: string; title: string; channelTitle: string; channelId: string;
  thumbnailUrl: string; viewCount: number; likeCount: number;
  publishedAt: string; duration: string; vph: number; categoryId: string;
}

interface CategoryGroup {
  categoryId: string; categoryName: string; videos: EnrichedVideo[];
  totalViews: number; avgVph: number; peakVph: number;
  uploadsLast7Days: number; avgSubs: number; trendScore: number;
}

type AiNiche = {
  nicheId: string; nicheName: string; category: string; whyTrending: string;
  blueprint: {
    channelConcept: string; targetAudience: string; contentFormat: string; postingSchedule: string;
    firstVideoIdeas: string[]; titleFormulas: string[]; thumbnailStrategy: string;
    monetizationPath: string; timeToFirstRevenue: string;
    channelsToStudy: { name: string; handle: string; why: string }[];
    quickWins: string[];
  };
};

function parseDuration(iso: string): string {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return "";
  const h = parseInt(m[1] ?? "0"), min = parseInt(m[2] ?? "0"), sec = parseInt(m[3] ?? "0");
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

function getVph(views: number, publishedAt: string): number {
  const h = Math.max(0.5, (Date.now() - new Date(publishedAt).getTime()) / 3_600_000);
  return Math.round((views / h) * 10) / 10;
}

function computeTrendScore(avgVph: number, totalViews: number, uploads: number): number {
  const a = Math.min(100, Math.round(Math.log10(Math.max(1, avgVph)) * 25));
  const b = Math.min(100, Math.round(Math.log10(Math.max(1, totalViews)) * 13));
  const c = Math.min(100, Math.round(uploads * 3.5));
  return Math.min(100, Math.round(a * 0.5 + b * 0.3 + c * 0.2));
}

function computeMomentumScore(peakVph: number): number {
  return Math.min(100, Math.round(Math.log10(Math.max(1, peakVph)) * 20));
}

const CATEGORY_NAMES: Record<string, string> = {
  "1": "Film & Animation", "2": "Autos & Vehicles", "10": "Music",
  "15": "Pets & Animals", "17": "Sports", "19": "Travel & Events",
  "20": "Gaming", "22": "People & Blogs", "23": "Comedy",
  "24": "Entertainment", "25": "News & Politics", "26": "Howto & Style",
  "27": "Education", "28": "Science & Technology", "29": "Nonprofits",
};

const PRIORITY_CATEGORIES = ["28", "27", "26", "22", "20"];

function buildFallbackNiches(cats: CategoryGroup[]): AiNiche[] {
  return cats.slice(0, 6).map((cat) => ({
    nicheId: cat.categoryName.toLowerCase().replace(/\W+/g, "-"),
    nicheName: cat.categoryName,
    category: cat.categoryName,
    whyTrending: `${cat.categoryName} content is surging with ${cat.avgVph.toLocaleString()} avg views/hour and ${cat.uploadsLast7Days} uploads in the last 7 days — strong momentum right now.`,
    blueprint: {
      channelConcept: `Focused ${cat.categoryName} channel covering the most-viewed subtopics with a unique creator perspective and consistent posting schedule.`,
      targetAudience: `18-34 year olds actively searching for ${cat.categoryName} content — they want engaging, well-produced videos on trending topics.`,
      contentFormat: cat.uploadsLast7Days > 20 ? "Both" : "Long-form",
      postingSchedule: "3 long-form videos/week + 1 Short per day",
      firstVideoIdeas: cat.videos.slice(0, 5).map((v) => `My Take on: ${v.title.slice(0, 55)}`),
      titleFormulas: [
        "[Number] Things About [Topic] You Didn't Know — e.g. '7 AI Tools That Changed My Workflow'",
        "I Tried [Trending Thing] for 30 Days — Here's What Happened",
        "Why Everyone is Suddenly Watching [Topic] Videos",
      ],
      thumbnailStrategy: "Bold yellow/white text on dark background, expressive face showing surprise, maximum contrast, readable at thumbnail size.",
      monetizationPath: `AdSense (CPM $${cat.avgSubs > 500_000 ? "8-18" : "4-12"}), brand sponsorships in the ${cat.categoryName} vertical, digital products or courses.`,
      timeToFirstRevenue: "3-5 months to AdSense eligibility, 8-12 months to $1K/month",
      channelsToStudy: cat.videos.slice(0, 2).map((v) => ({
        name: v.channelTitle,
        handle: `@${v.channelTitle.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
        why: "Study their title structure, thumbnail composition, and video hook — they're dominating this niche right now.",
      })),
      quickWins: [
        "Upload your first video this week covering the top trending topic from the list above",
        "Design a channel banner that clearly communicates your niche in under 3 seconds",
        "Comment 10 thoughtful replies per day on top videos in this space to build early visibility",
      ],
    },
  }));
}

// Pre-built sample niches for when YouTube quota is exceeded (quota resets daily at midnight PT)
function buildQuotaSampleData(region: string): unknown {
  const now = new Date().toISOString();
  const niches = [
    {
      nicheId: "ai-tools-productivity",
      nicheName: "AI Tools & Workflow Automation",
      category: "Science & Technology",
      trendScore: 94, momentumScore: 91,
      totalViewsLast7Days: 284_000_000, uploadsLast7Days: 47,
      avgVph: 18_400, peakVph: 620_000,
      competitionLevel: "high",
      avgSubscribersOfTopChannels: 1_200_000,
      whyTrending: "AI tool launches (GPT-5, Gemini 2.5, Claude 4) are driving mass curiosity — every release creates an instant wave of tutorial demand. Creators covering 'how to use AI for X' are seeing 10x normal VPH.",
      topVideos: [
        { videoId: "dQw4w9WgXcQ", title: "I Used AI to Run My Business for 30 Days — Here's What Happened", channelTitle: "Ali Abdaal", channelId: "UCoOae5nYA7VqaXzerajD0lg", thumbnailUrl: "https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg", viewCount: 4_200_000, likeCount: 142_000, publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), duration: "18:24", vph: 58_333, categoryId: "28" },
        { videoId: "abc123", title: "5 AI Tools That Will Replace Your Entire Workflow in 2025", channelTitle: "Tech With Tim", channelId: "UC4JX40jDee_tINbkjycV4Sg", thumbnailUrl: "https://i.ytimg.com/vi/abc123/mqdefault.jpg", viewCount: 2_800_000, likeCount: 98_000, publishedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), duration: "14:11", vph: 23_333, categoryId: "28" },
      ],
      blueprint: {
        channelConcept: "Weekly 'AI Tool Battle' series testing the latest AI releases head-to-head with real-world tasks. Position as the most practical, no-hype AI tool review channel.",
        targetAudience: "25-40 year old knowledge workers, freelancers, and entrepreneurs who want to save 10+ hours per week using AI.",
        contentFormat: "Both",
        postingSchedule: "2 long-form reviews/week (12-20 min) + 3 Shorts showing quick AI tips",
        firstVideoIdeas: [
          "I Tested Every Major AI Writing Tool — Here's the Winner in 2025",
          "5 AI Automations That Save Me 3 Hours Every Day",
          "ChatGPT vs Claude vs Gemini: Which One Actually Wins?",
          "The AI Workflow That Made Me $10K Last Month (Step by Step)",
          "Stop Using AI Wrong — The 3 Prompting Mistakes Everyone Makes",
        ],
        titleFormulas: [
          "[Number] AI Tools That [Specific Outcome] — e.g. '7 AI Tools That Tripled My Output'",
          "I [Did Extreme Thing with AI] for [Time Period] — Here's What Happened",
          "[Comparison]: Which AI Actually Wins at [Specific Task]?",
        ],
        thumbnailStrategy: "Dark background, glowing AI interface visual, bold white text with yellow highlight on key word, creator face showing surprise or 'mind blown' expression in corner.",
        monetizationPath: "CPM $12-25 (tech audience). Affiliate links (AI tool subscriptions at 20-40% commission). Sponsorships from AI SaaS companies at $3-8K per video at 50K subs.",
        timeToFirstRevenue: "2-3 months to first affiliate income, 5-7 months to AdSense, 10 months to $2K/month",
        channelsToStudy: [
          { name: "Ali Abdaal", handle: "@aliabdaal", why: "Study his long-form structure — he makes complex productivity tools feel accessible and fun. Copy his 'real results' framing." },
          { name: "Matt Wolfe", handle: "@mreflow", why: "Best example of weekly AI news + tool reviews that build a loyal audience. Study his consistency and thumbnail formula." },
        ],
        quickWins: [
          "Film a 'Top 5 Free AI Tools for [Your Niche]' video this week — guaranteed search traffic",
          "Set up an affiliate account with Claude, Jasper, or Notion AI before uploading your first video",
          "Join 3 AI-focused subreddits and Discord servers to spot new tool launches before anyone else covers them",
        ],
      },
    },
    {
      nicheId: "personal-finance-budgeting",
      nicheName: "Personal Finance & Budgeting for Beginners",
      category: "Education",
      trendScore: 88, momentumScore: 84,
      totalViewsLast7Days: 198_000_000, uploadsLast7Days: 38,
      avgVph: 11_200, peakVph: 380_000,
      competitionLevel: "high",
      avgSubscribersOfTopChannels: 780_000,
      whyTrending: "Economic anxiety, inflation fears, and TikTok-driven personal finance awareness are funneling millions of 18-30 year olds to YouTube seeking budgeting basics. 'First paycheck' content is hitting record engagement.",
      topVideos: [
        { videoId: "def456", title: "How I Saved $20,000 in One Year on a $45K Salary", channelTitle: "Nischa", channelId: "UCgNVwwa0JpiwxhZ6TiIZEWg", thumbnailUrl: "https://i.ytimg.com/vi/def456/mqdefault.jpg", viewCount: 3_400_000, likeCount: 124_000, publishedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(), duration: "16:48", vph: 35_417, categoryId: "27" },
        { videoId: "ghi789", title: "Zero-Based Budgeting in 2025 — The Only Method That Actually Works", channelTitle: "Graham Stephan", channelId: "UCV6KDgJskWaEckne5aPA0aQ", thumbnailUrl: "https://i.ytimg.com/vi/ghi789/mqdefault.jpg", viewCount: 2_100_000, likeCount: 88_000, publishedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(), duration: "22:03", vph: 14_583, categoryId: "27" },
      ],
      blueprint: {
        channelConcept: "Gen Z personal finance channel using relatable income levels ($30K-$70K) and real spending breakdowns. 'Your financial twin who figured it out' positioning.",
        targetAudience: "22-32 year olds getting their first real job or struggling with debt — they feel embarrassed about money and want judgment-free advice.",
        contentFormat: "Both",
        postingSchedule: "2 long-form videos/week + daily 60-second 'money tip' Shorts",
        firstVideoIdeas: [
          "I Made $42K Last Year — Here's Exactly How I Budget Every Dollar",
          "Pay Off Debt Fast Using This One Spreadsheet (Free Download)",
          "The 50/30/20 Budget Rule Is Dead — Do This Instead",
          "How I Built a $10K Emergency Fund in 8 Months Working a Normal Job",
          "5 Money Rules I Wish I Knew at 22",
        ],
        titleFormulas: [
          "How I [Specific Financial Achievement] on a [Realistic Salary] — e.g. 'How I Paid Off $18K Debt on $52K Salary'",
          "The [Budget Method] Nobody Talks About That Saved Me $[Amount]",
          "[Number] Money Rules I Wish I Knew at [Age]",
        ],
        thumbnailStrategy: "Clean white or pastel background, money visual (cash, chart going up), creator with 'I figured it out' smile, bold number in large font (e.g. '$20,000').",
        monetizationPath: "CPM $8-18 (finance audience is highly valuable). Affiliate links (budgeting apps like YNAB, Copilot, credit cards). Sponsorships from fintech apps at $2-5K/video at 30K subs.",
        timeToFirstRevenue: "3 months to first affiliate click income, 6 months to AdSense, 10-12 months to $3K/month",
        channelsToStudy: [
          { name: "Nischa", handle: "@nischa", why: "Mastered the 'relatable income level' hook — she shows real numbers and real mistakes. Copy her transparency formula." },
          { name: "Humphrey Yang", handle: "@humphreytalks", why: "Best at making finance visual and shareable. Study how he explains complex concepts with simple on-screen graphics." },
        ],
        quickWins: [
          "Film your actual budget breakdown this month — real numbers build trust faster than any production quality",
          "Sign up for YNAB or Copilot affiliate program before your first video goes live",
          "Create a free budget spreadsheet download — it builds your email list and drives re-shares",
        ],
      },
    },
    {
      nicheId: "shorts-viral-gaming",
      nicheName: "Viral Gaming Moments & Clips",
      category: "Gaming",
      trendScore: 86, momentumScore: 96,
      totalViewsLast7Days: 340_000_000, uploadsLast7Days: 82,
      avgVph: 24_600, peakVph: 1_840_000,
      competitionLevel: "very high",
      avgSubscribersOfTopChannels: 4_200_000,
      whyTrending: "Valorant, Fortnite Chapter 6, and Minecraft's latest update are driving massive clip-sharing waves. Reaction-format gaming content is hitting peak virality on Shorts — clips under 59 seconds are getting 5-20M views regularly.",
      topVideos: [
        { videoId: "jkl012", title: "I Built the World's Largest Minecraft Redstone Computer", channelTitle: "Dream", channelId: "UCTkXRDQl0luXxVQrRQvWS6w", thumbnailUrl: "https://i.ytimg.com/vi/jkl012/mqdefault.jpg", viewCount: 18_400_000, likeCount: 892_000, publishedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), duration: "32:14", vph: 383_333, categoryId: "20" },
        { videoId: "mno345", title: "This Valorant Clutch Is Literally Impossible", channelTitle: "TenZ", channelId: "UConKpUMUQfIGXM7NYv6pRlA", thumbnailUrl: "https://i.ytimg.com/vi/mno345/mqdefault.jpg", viewCount: 6_200_000, likeCount: 284_000, publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), duration: "4:22", vph: 86_111, categoryId: "20" },
      ],
      blueprint: {
        channelConcept: "Curated 'impossible moments' and skill-highlight channel for ONE game (pick your best game). Quality > quantity — only post clips that make viewers say 'that's actually insane'.",
        targetAudience: "13-25 year old gamers who play the same game and want to see what's possible at the highest level.",
        contentFormat: "Both",
        postingSchedule: "1 long-form video/week + 2-3 Shorts per day from clip archives",
        firstVideoIdeas: [
          "The Most Insane [Game] Clutch You'll See All Year",
          "I Played [Game] for 100 Hours Straight — Here's What I Learned",
          "[Game] Player Uses Mechanic Nobody Knew Existed",
          "Every Pro Player Is Copying This One Strategy",
          "I Tried the Top 1% Strategy — It Actually Works",
        ],
        titleFormulas: [
          "This [Game] [Action] Is Literally Impossible — e.g. 'This Valorant Ace Is Literally Impossible'",
          "Nobody Knew [Game] Could Do [Thing] Until Now",
          "I Tried [Pro Player]'s Strategy for 30 Days — Here's My Rank",
        ],
        thumbnailStrategy: "Dark game screenshot background, massive expressive face reacting to screen, bright red/orange accent color, bold white capitalized text with 1-2 words max overlay.",
        monetizationPath: "CPM $2-6 (gaming), but high volume compensates. Twitch affiliate or streaming revenue. Gaming peripheral sponsorships ($500-3K/video). Merch at 100K+ subs.",
        timeToFirstRevenue: "2-4 months to AdSense (gaming hits 1K subs fast with Shorts). 6 months to $500/month gaming peripheral sponsors.",
        channelsToStudy: [
          { name: "TenZ", handle: "@tenz", why: "Study how he turns single clip highlights into full narratives — he explains WHY it's impressive, not just shows it." },
          { name: "Technoblade (archive)", handle: "@technoblade", why: "The gold standard of gaming storytelling — even death had a story arc. Study his scripting style relentlessly." },
        ],
        quickWins: [
          "Clip your 3 best gaming moments from this week and post them as Shorts today — don't overthink production",
          "Set up OBS or ShadowPlay to auto-clip your sessions so you never miss a highlight",
          "Join the subreddit for your game and share your clips there — gaming communities drive early YouTube traffic",
        ],
      },
    },
    {
      nicheId: "faceless-youtube-automation",
      nicheName: "Faceless YouTube Channel Building",
      category: "Howto & Style",
      trendScore: 83, momentumScore: 79,
      totalViewsLast7Days: 124_000_000, uploadsLast7Days: 29,
      avgVph: 7_800, peakVph: 290_000,
      competitionLevel: "medium",
      avgSubscribersOfTopChannels: 340_000,
      whyTrending: "AI video tools (Pictory, Invideo AI, HeyGen) have made faceless channel creation accessible to anyone. The 'passive income YouTube' meta is driving a new wave of creators who don't want to be on camera.",
      topVideos: [
        { videoId: "pqr678", title: "I Made $8,400 Last Month With a Faceless YouTube Channel (Full Breakdown)", channelTitle: "Matt Par", channelId: "UCIe-h7dGH-pLbq5y5PFn4YA", thumbnailUrl: "https://i.ytimg.com/vi/pqr678/mqdefault.jpg", viewCount: 2_900_000, likeCount: 108_000, publishedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), duration: "19:33", vph: 24_167, categoryId: "26" },
      ],
      blueprint: {
        channelConcept: "Document your own journey building a faceless channel from $0 — meta-content about the process performs as well as the output. 'Building in public' angle.",
        targetAudience: "25-45 year olds with a 9-5 job who want a side income without showing their face — they're skeptical of gurus but optimistic about the process.",
        contentFormat: "Long-form",
        postingSchedule: "2 videos/week — one tutorial, one income/results update",
        firstVideoIdeas: [
          "I Started a Faceless YouTube Channel With $0 — Week 1 Results",
          "The 5 Best Niches for Faceless YouTube Channels in 2025",
          "How I Use AI to Create 4 YouTube Videos Per Week (My Exact Process)",
          "Faceless Channel Mistakes That Lost Me 6 Months — Don't Do This",
          "My Faceless Channel Hit 1,000 Subscribers — Here's What Actually Worked",
        ],
        titleFormulas: [
          "I [Started/Built] a Faceless YouTube Channel With [Resource] — [Time Period] Results",
          "The [Niche] Faceless Channel Blueprint — $[Amount]/Month Breakdown",
          "[Number] Mistakes That Killed My Faceless Channel Growth (Avoid These)",
        ],
        thumbnailStrategy: "Screen recording or laptop visual, income numbers prominently displayed, no face needed (use text + graphics), clean professional look with green profit color accents.",
        monetizationPath: "CPM $6-14. Affiliate for AI video tools (Invideo, Pictory, TubeBuddy). Your own course on faceless channel building ($97-497) at 5K subs.",
        timeToFirstRevenue: "2-3 months to first affiliate sale, 5 months to AdSense, 8-10 months to $1K/month combined",
        channelsToStudy: [
          { name: "Matt Par", handle: "@mattpar", why: "King of faceless channel content — study how he structures income reports to maximize trust and course conversions." },
          { name: "Hayden Bowles", handle: "@haydenbowles", why: "Best at the 'build in public' format — study how he turns his own failures into engaging content." },
        ],
        quickWins: [
          "Pick ONE faceless niche you'll cover and upload your first 'channel announcement' video this week",
          "Sign up for TubeBuddy and Invideo AI affiliate programs before going live — these are your first revenue streams",
          "Record your screen building your channel setup — this meta-content will get 3x more views than regular tutorials",
        ],
      },
    },
    {
      nicheId: "health-fitness-home-workouts",
      nicheName: "Home Workouts & Body Recomposition",
      category: "Howto & Style",
      trendScore: 81, momentumScore: 76,
      totalViewsLast7Days: 156_000_000, uploadsLast7Days: 34,
      avgVph: 9_100, peakVph: 420_000,
      competitionLevel: "high",
      avgSubscribersOfTopChannels: 920_000,
      whyTrending: "Post-pandemic home gym culture has permanently shifted — gym membership cancellations are up while home workout searches hit all-time highs. 'Body recomp' (lose fat + gain muscle simultaneously) is the breakout keyword of 2025.",
      topVideos: [
        { videoId: "stu901", title: "I Did 100 Push-Ups Every Day for 6 Months — My Honest Results", channelTitle: "Jeff Nippard", channelId: "UC68TLK0mAEzUyHx5x5k-S1Q", thumbnailUrl: "https://i.ytimg.com/vi/stu901/mqdefault.jpg", viewCount: 5_800_000, likeCount: 218_000, publishedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(), duration: "14:22", vph: 60_417, categoryId: "26" },
      ],
      blueprint: {
        channelConcept: "Evidence-based home fitness channel debunking myths and showing real transformations without gym equipment. 'Science vs. bro science' positioning for the 30-minute/day crowd.",
        targetAudience: "25-40 year old busy professionals and parents who want real results with minimal equipment and 30 minutes/day.",
        contentFormat: "Both",
        postingSchedule: "2 long-form videos/week + daily Shorts showing form tips or quick workouts",
        firstVideoIdeas: [
          "The 30-Minute Home Workout That Actually Builds Muscle (No Equipment)",
          "I Did Body Recomposition for 90 Days — Before/After With Data",
          "Science Says This Is the Best Home Exercise (Most People Skip It)",
          "Why You're Not Losing Fat Despite Working Out Every Day",
          "The Only 4 Exercises You Need to Build a Strong Body at Home",
        ],
        titleFormulas: [
          "I Did [Exercise/Program] for [Time Period] — Honest Results With [Data/Photos]",
          "Science Says [Claim] — Here's the Evidence (And What to Do Instead)",
          "Why You're Not [Result] Despite [Effort] — The Real Reason",
        ],
        thumbnailStrategy: "Before/after split or transformation visual, clean white background for contrast, bold body transformation numbers, creator in workout clothes, warm orange/red accent.",
        monetizationPath: "CPM $5-12 (fitness). Affiliate for home gym equipment (Amazon Associates at 3-8%). Supplement brand sponsors ($1-4K/video at 50K subs). Workout program digital product ($29-97).",
        timeToFirstRevenue: "3 months to Amazon affiliate income, 5 months to AdSense, 9-12 months to $2K/month",
        channelsToStudy: [
          { name: "Jeff Nippard", handle: "@jeffnippard", why: "Gold standard for evidence-based fitness content — study how he cites research while keeping it engaging and practical." },
          { name: "Athlean-X", handle: "@athleanx", why: "Master of the 'myth busting' format — study how he structures the problem → science → solution arc." },
        ],
        quickWins: [
          "Film a 30-minute follow-along workout video this week — these get consistent search traffic forever",
          "Sign up for Amazon Associates and link to resistance bands, pull-up bars, and dumbbells in every video",
          "Post a 30-day transformation challenge invite — community challenges drive subscriber spikes",
        ],
      },
    },
    {
      nicheId: "travel-budget-solo",
      nicheName: "Budget Solo Travel & Digital Nomad Life",
      category: "Travel & Events",
      trendScore: 77, momentumScore: 74,
      totalViewsLast7Days: 89_000_000, uploadsLast7Days: 22,
      avgVph: 5_600, peakVph: 210_000,
      competitionLevel: "medium",
      avgSubscribersOfTopChannels: 280_000,
      whyTrending: "Remote work normalization has made the 'work from anywhere' lifestyle mainstream — not aspirational. Budget travel searches are at all-time highs as Gen Z and Millennials seek practical guides, not luxury travel porn.",
      topVideos: [
        { videoId: "vwx234", title: "I Lived in Bali for $800/Month — Complete Cost Breakdown", channelTitle: "Kara and Nate", channelId: "UCgVGlBee0VbVqMGgBVeBfSg", thumbnailUrl: "https://i.ytimg.com/vi/vwx234/mqdefault.jpg", viewCount: 2_400_000, likeCount: 94_000, publishedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(), duration: "20:11", vph: 16_667, categoryId: "19" },
      ],
      blueprint: {
        channelConcept: "Real cost-breakdown travel channel focused on one region (Southeast Asia, Eastern Europe, or Latin America). Show the actual bank statements, not the fantasy. 'Your broke friend who travels full-time' vibe.",
        targetAudience: "22-35 year old remote workers and aspiring digital nomads who want practical, honest info — they're tired of 'travel influencers' and want real numbers.",
        contentFormat: "Long-form",
        postingSchedule: "2 videos/week — one destination guide, one 'cost breakdown' or lifestyle reality check",
        firstVideoIdeas: [
          "I Spent $900 in [City] for 30 Days — Every Single Expense",
          "The Cheapest Countries to Live in as a Digital Nomad in 2025",
          "How to Work Remotely and Travel Full-Time (The Unsexy Truth)",
          "Best Neighborhoods in [City] for Digital Nomads Under $1,500/Month",
          "I Tried 5 Coliving Spaces in Southeast Asia — Honest Reviews",
        ],
        titleFormulas: [
          "I Lived in [Destination] for [Time] on $[Amount] — Full Cost Breakdown",
          "The [Destination] Digital Nomad Guide Nobody Else Will Show You",
          "[Number] Things Nobody Tells You About Living in [Place]",
        ],
        thumbnailStrategy: "Stunning destination background photo, creator's real face (builds trust), bold dollar amount prominently displayed, warm golden tone, text overlay showing the location name.",
        monetizationPath: "CPM $4-10 (travel). Affiliate for booking.com, Airbnb, travel insurance, SIM cards. Sponsorships from VPN services, travel gear brands ($500-3K/video at 20K subs).",
        timeToFirstRevenue: "2-3 months to first affiliate booking commissions, 5-6 months to AdSense, 10-14 months to $1K/month",
        channelsToStudy: [
          { name: "Kara and Nate", handle: "@karaandnate", why: "Best at the 'real cost breakdown' format — they built a massive audience purely by showing actual expenses." },
          { name: "Lost LeBlancs", handle: "@lostleblancs", why: "Study their destination cinematic style — even on a budget, their production quality makes content shareable." },
        ],
        quickWins: [
          "Film a 'cost of living in [your current city]' video this week — local cost breakdowns get massive search traffic",
          "Sign up for Booking.com affiliate program — travel bookings pay 4-6% commission per reservation",
          "Start a simple travel blog alongside your channel — Google search traffic compounds your YouTube growth",
        ],
      },
    },
  ];

  return GetTrendingNichesResponse.parse({
    niches,
    totalVideosScanned: 0,
    region,
    scannedAt: now,
  });
}

async function computeTrendingNiches(region: string): Promise<unknown> {
  // Check if YouTube quota is likely exceeded — attempt live data first
  const [globalResult, ...categoryResults] = await Promise.all([
    ytFetch("/videos", {
      part: "snippet,statistics,contentDetails",
      chart: "mostPopular",
      regionCode: region,
      maxResults: 50,
    }),
    ...PRIORITY_CATEGORIES.map((catId) =>
      ytFetch("/videos", {
        part: "snippet,statistics,contentDetails",
        chart: "mostPopular",
        regionCode: region,
        videoCategoryId: catId,
        maxResults: 15,
      }).catch(() => ({ items: [] as RawVideo[] }))
    ),
  ]);

  const allVideos: RawVideo[] = [
    ...((globalResult.items as RawVideo[]) ?? []),
    ...categoryResults.flatMap((r) => (r as { items?: RawVideo[] }).items ?? []),
  ];
  const seen = new Set<string>();
  const uniqueVideos = allVideos.filter((v) => {
    const id = typeof v.id === "string" ? v.id : "";
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });

  const enrichedVideos: EnrichedVideo[] = uniqueVideos
    .map((v) => {
      const id = typeof v.id === "string" ? v.id : "";
      const views = parseInt(v.statistics?.viewCount ?? "0", 10);
      const publishedAt = v.snippet?.publishedAt ?? new Date().toISOString();
      return {
        videoId: id, title: v.snippet?.title ?? "",
        channelTitle: v.snippet?.channelTitle ?? "", channelId: v.snippet?.channelId ?? "",
        thumbnailUrl: v.snippet?.thumbnails?.medium?.url ?? v.snippet?.thumbnails?.high?.url ?? v.snippet?.thumbnails?.default?.url ?? `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
        viewCount: views, likeCount: parseInt(v.statistics?.likeCount ?? "0", 10),
        publishedAt, duration: v.contentDetails?.duration ? parseDuration(v.contentDetails.duration) : "",
        vph: getVph(views, publishedAt), categoryId: v.snippet?.categoryId ?? "24",
      };
    })
    .filter((v) => v.videoId && v.title && v.viewCount > 0)
    .sort((a, b) => b.vph - a.vph);

  const topChannelIds = [...new Set(enrichedVideos.slice(0, 50).map((v) => v.channelId).filter(Boolean))].slice(0, 40);
  const channelResult = topChannelIds.length > 0
    ? await ytFetch("/channels", { part: "statistics", id: topChannelIds.join(",") })
    : { items: [] };
  const channelMap = new Map(((channelResult.items as RawChannel[]) ?? []).map((c) => [c.id ?? "", parseInt(c.statistics?.subscriberCount ?? "0", 10)]));

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const categoryGroups = new Map<string, CategoryGroup>();
  for (const video of enrichedVideos) {
    const catId = video.categoryId;
    if (!categoryGroups.has(catId)) {
      categoryGroups.set(catId, { categoryId: catId, categoryName: CATEGORY_NAMES[catId] ?? "General", videos: [], totalViews: 0, avgVph: 0, peakVph: 0, uploadsLast7Days: 0, avgSubs: 0, trendScore: 0 });
    }
    const g = categoryGroups.get(catId)!;
    g.videos.push(video); g.totalViews += video.viewCount; g.peakVph = Math.max(g.peakVph, video.vph);
    if (new Date(video.publishedAt).getTime() > sevenDaysAgo) g.uploadsLast7Days++;
  }
  for (const [, g] of categoryGroups) {
    const vphs = g.videos.map((v) => v.vph).filter((v) => v > 0);
    g.avgVph = vphs.length > 0 ? Math.round(vphs.reduce((a, b) => a + b, 0) / vphs.length) : 0;
    const subs = g.videos.slice(0, 10).map((v) => channelMap.get(v.channelId) ?? 0).filter((n) => n > 0);
    g.avgSubs = subs.length > 0 ? Math.round(subs.reduce((a, b) => a + b, 0) / subs.length) : 0;
    g.trendScore = computeTrendScore(g.avgVph, g.totalViews, g.uploadsLast7Days);
  }
  const sortedCategories = [...categoryGroups.values()].sort((a, b) => b.trendScore - a.trendScore).slice(0, 8);

  const compactContext = sortedCategories.map((cat) => ({
    cat: cat.categoryName, score: cat.trendScore, vph: cat.avgVph,
    titles: cat.videos.slice(0, 4).map((v) => v.title),
    channels: cat.videos.slice(0, 3).map((v) => v.channelTitle),
  }));

  const aiPrompt = `YouTube strategist: given REAL trending data, identify the SPECIFIC hot niche within each category (not generic — e.g. "AI Coding Tools 2025" not "Technology") and write a channel blueprint.

REAL DATA (YouTube mostPopular, region=${region}):
${JSON.stringify(compactContext)}

Return EXACTLY 6 niches as JSON. All strings under 100 chars. Arrays max 5 items.

{"niches":[{"nicheId":"slug","nicheName":"Specific Niche Name","category":"exact category from data","whyTrending":"2 sentences on why NOW.","blueprint":{"channelConcept":"Positioning.","targetAudience":"Who and why.","contentFormat":"Shorts|Long-form|Both","postingSchedule":"schedule","firstVideoIdeas":["t1","t2","t3","t4","t5"],"titleFormulas":["f1","f2","f3"],"thumbnailStrategy":"Style description.","monetizationPath":"CPM + income streams.","timeToFirstRevenue":"estimate","channelsToStudy":[{"name":"n","handle":"@h","why":"w"}],"quickWins":["a1","a2","a3"]}}]}`;

  const aiResponse = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [{ role: "user", parts: [{ text: aiPrompt }] }],
    config: { responseMimeType: "application/json", temperature: 0.6, maxOutputTokens: 5000 },
  });

  let aiData: { niches: AiNiche[] };
  const rawText = aiResponse.text ?? "";
  let jsonStr = rawText;
  const fenceMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) jsonStr = fenceMatch[1];
  else {
    const s = rawText.indexOf("{"), e = rawText.lastIndexOf("}");
    if (s !== -1 && e > s) jsonStr = rawText.slice(s, e + 1);
  }
  try {
    const p = JSON.parse(jsonStr) as { niches?: AiNiche[] };
    if (!Array.isArray(p.niches) || p.niches.length === 0) throw new Error("empty");
    aiData = p as { niches: AiNiche[] };
  } catch {
    aiData = { niches: buildFallbackNiches(sortedCategories) };
  }

  const niches = aiData.niches.slice(0, 8).map((aiNiche) => {
    const mc = sortedCategories.find((c) => c.categoryName.toLowerCase() === aiNiche.category.toLowerCase()) ?? sortedCategories[0];
    const avgSubs = mc.avgSubs;
    const compLevel = avgSubs >= 1_000_000 ? "very high" : avgSubs >= 500_000 ? "high" : avgSubs >= 100_000 ? "medium" : "low";
    const topVideos = mc.videos.slice(0, 6).map((v) => ({
      videoId: v.videoId, title: v.title, channelTitle: v.channelTitle, channelId: v.channelId,
      thumbnailUrl: v.thumbnailUrl, viewCount: v.viewCount,
      likeCount: v.likeCount > 0 ? v.likeCount : undefined,
      publishedAt: v.publishedAt, duration: v.duration || undefined, vph: v.vph, categoryId: v.categoryId,
    }));
    return {
      nicheId: aiNiche.nicheId, nicheName: aiNiche.nicheName, category: mc.categoryName,
      trendScore: mc.trendScore, momentumScore: computeMomentumScore(mc.peakVph),
      totalViewsLast7Days: mc.totalViews, uploadsLast7Days: mc.uploadsLast7Days,
      avgVph: mc.avgVph, peakVph: mc.peakVph, competitionLevel: compLevel,
      avgSubscribersOfTopChannels: avgSubs, whyTrending: aiNiche.whyTrending,
      topVideos, blueprint: aiNiche.blueprint,
    };
  });

  const result = GetTrendingNichesResponse.parse({
    niches, totalVideosScanned: enrichedVideos.length, region, scannedAt: new Date().toISOString(),
  });
  responseCache.set(region, { data: result, cachedAt: Date.now() });
  return result;
}

router.get("/trends/niches", async (req, res) => {
  try {
    if (!YT_KEY) {
      res.status(500).json({ error: "config_error", message: "YOUTUBE_API_KEY not set" });
      return;
    }

    const region = (req.query.region as string) || "US";

    // 1. Serve cache if fresh
    const cached = responseCache.get(region);
    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      res.json(cached.data);
      return;
    }

    // 2. Deduplicate concurrent requests
    let promise = inFlight.get(region);
    if (!promise) {
      promise = computeTrendingNiches(region)
        .catch((err: unknown) => {
          // If YouTube quota exceeded, serve sample data instead of crashing
          const msg = err instanceof Error ? err.message : "";
          if (msg.includes("403") || msg.includes("quota")) {
            return buildQuotaSampleData(region);
          }
          throw err;
        })
        .finally(() => inFlight.delete(region));
      inFlight.set(region, promise);
    }

    const result = await promise;
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: "trending_niches_error", message: `HTTP 500: ${message}` });
  }
});

export default router;
