import { Router, type IRouter } from "express";
import {
  GenerateTitlesBody, GenerateTitlesResponse,
  GenerateTagsBody, GenerateTagsResponse,
  GenerateDescriptionBody, GenerateDescriptionResponse,
} from "@workspace/api-zod";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY ?? "",
  httpOptions: { baseUrl: "https://generativelanguage.googleapis.com" },
});
const router: IRouter = Router();

async function callAI(prompt: string): Promise<Record<string, unknown>> {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { responseMimeType: "application/json", temperature: 0.85 },
  });
  const rawText = response.text ?? "";
  const m = rawText.match(/\{[\s\S]*\}/);
  return JSON.parse(m ? m[0] : rawText) as Record<string, unknown>;
}

// Title Generator
router.post("/tools/generate-titles", async (req, res) => {
  try {
    const body = GenerateTitlesBody.parse(req.body);
    const { topic, niche } = body;

    const prompt = `Generate 12 high-CTR YouTube video titles for this topic.

Topic: "${topic}"
${niche ? `Channel niche: "${niche}"` : ""}

Create titles across different proven styles. Each must be specific, clickable, and optimized for YouTube search.

Respond with ONLY this JSON:
{
  "titles": [
    { "title": "<title>", "style": "How-To", "ctrScore": <70-99> },
    { "title": "<title>", "style": "Listicle", "ctrScore": <70-99> },
    { "title": "<title>", "style": "Curiosity/Mystery", "ctrScore": <70-99> },
    { "title": "<title>", "style": "Challenge/Experiment", "ctrScore": <70-99> },
    { "title": "<title>", "style": "Story/POV", "ctrScore": <70-99> },
    { "title": "<title>", "style": "Warning/Mistake", "ctrScore": <70-99> },
    { "title": "<title>", "style": "Beginner Guide", "ctrScore": <70-99> },
    { "title": "<title>", "style": "Ultimate/Best", "ctrScore": <70-99> },
    { "title": "<title>", "style": "Viral/Trending", "ctrScore": <70-99> },
    { "title": "<title>", "style": "Case Study", "ctrScore": <70-99> },
    { "title": "<title>", "style": "Comparison", "ctrScore": <70-99> },
    { "title": "<title>", "style": "Secrets/Hidden", "ctrScore": <70-99> }
  ]
}`;

    const aiData = await callAI(prompt);
    const result = GenerateTitlesResponse.parse({ topic, titles: aiData.titles });
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: "generate_error", message: `HTTP 500 Internal Server Error: ${message}` });
  }
});

// Tag Generator
router.post("/tools/generate-tags", async (req, res) => {
  try {
    const body = GenerateTagsBody.parse(req.body);
    const { topic, videoTitle } = body;

    const prompt = `Generate comprehensive YouTube tags for a video.

Topic: "${topic}"
${videoTitle ? `Video title: "${videoTitle}"` : ""}

Generate tags across 3 tiers. Tags should be specific, relevant, and cover the full spectrum from broad to niche.

Respond with ONLY this JSON:
{
  "primaryTags": ["<main keyword tag>", "<exact match tag>", "<core topic tag>", "<brand tag>", "<top-level tag>"],
  "secondaryTags": ["<supporting tag 1>", "<supporting tag 2>", "<related topic 1>", "<related topic 2>", "<format tag>", "<audience tag>", "<subtopic 1>", "<subtopic 2>", "<subtopic 3>", "<subtopic 4>"],
  "longTailTags": ["<specific long phrase 1>", "<specific long phrase 2>", "<specific long phrase 3>", "<specific long phrase 4>", "<specific long phrase 5>", "<specific long phrase 6>", "<specific long phrase 7>", "<specific long phrase 8>", "<specific long phrase 9>", "<specific long phrase 10>"]
}`;

    const aiData = await callAI(prompt);
    const result = GenerateTagsResponse.parse({ topic, primaryTags: aiData.primaryTags, secondaryTags: aiData.secondaryTags, longTailTags: aiData.longTailTags });
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: "generate_error", message: `HTTP 500 Internal Server Error: ${message}` });
  }
});

// Description Generator
router.post("/tools/generate-description", async (req, res) => {
  try {
    const body = GenerateDescriptionBody.parse(req.body);
    const { topic, videoTitle, keyPoints } = body;

    const prompt = `Write an SEO-optimized YouTube video description.

Video title: "${videoTitle}"
Topic: "${topic}"
${keyPoints?.length ? `Key points to cover:\n${keyPoints.map((p, i) => `${i + 1}. ${p}`).join("\n")}` : ""}

Write a description that:
- Hooks viewers in the first 2 lines (shown before "Show more")
- Includes natural keyword variations
- Has timestamps placeholder section
- Includes a call-to-action
- Links section placeholder
- Is 200-350 words total
- Ends with relevant hashtags

Respond with ONLY this JSON:
{
  "description": "<full description text with newlines as \\n>",
  "hashtags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5", "#tag6", "#tag7", "#tag8"],
  "seoTips": ["<tip 1 about this specific description>", "<tip 2>", "<tip 3>", "<tip 4>"]
}`;

    const aiData = await callAI(prompt);
    const result = GenerateDescriptionResponse.parse({ topic, description: aiData.description, hashtags: aiData.hashtags, seoTips: aiData.seoTips });
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    res.status(500).json({ error: "generate_error", message: `HTTP 500 Internal Server Error: ${message}` });
  }
});

export default router;
