import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';

// ─── Config ──────────────────────────────────────────────────────────────────
const PORT      = process.env.PORT      || 5000;
const API_KEY   = process.env.OPENAI_API_KEY;
const AI_MODEL  = process.env.AI_MODEL  || 'gpt-4o-mini';

if (!API_KEY) {
  console.warn('⚠️  OPENAI_API_KEY is not set. The server will return mock data for demonstration purposes.');
}

// ─── OpenAI client ───────────────────────────────────────────────────────────
const openai = API_KEY ? new OpenAI({ apiKey: API_KEY }) : null;

// ─── System prompt ───────────────────────────────────────────────────────────
// ─── System prompt ───────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are an expert AI scam and fraud detection system.

Analyze the message provided by the user and return ONLY valid JSON with no extra text.
Use exactly this structure:

{
  "verdict":              "Scam" | "Safe",
  "scam_category":        "phishing" | "OTP scam" | "job scam" | "UPI fraud" | "lottery scam" | "none",
  "confidence":           <integer 0-100, how confident you are in this verdict>,
  "risk_score":           <integer 0-100>,
  "risk_level":           "low" | "medium" | "high",
  "explanation":          "<clear, short explanation of why it is a scam or safe>",
  "psychological_tricks": ["<trick 1: e.g. urgency, reward, fear, trust, scarcity, etc.>", "<trick 2>"],
  "reasons":              ["<reason 1>", "<reason 2>"],
  "suspicious_phrases":   ["<exact phrase from the message>"],
  "safety_advice":        "<clear, actionable advice for the user>",
  "prevention_tips":      ["<tip 1>", "<tip 2>"]
}

Rules:
- "verdict" must be exactly "Scam" or "Safe"
- "scam_category" must be one of the exact strings provided above
- "confidence" is your certainty percentage
- "risk_score" is 0-100
- "risk_level" must be "low" (0-40), "medium" (41-70), or "high" (71-100) based on risk_score
- "explanation" should be a 1-2 sentence overview of the scam tactic or why it's safe (keep it extremely short and simple)
- "psychological_tricks" must identify any manipulation tactics used in the message to influence the victim (e.g., "urgency", "reward", "fear", "authority", "scarcity"). If none or if Safe, return an empty array []
- "reasons" lists why you reached the verdict (3–5 concise bullet points)
- "suspicious_phrases" lists verbatim phrases copied from the message that are red flags; if none, return an empty array []
- "safety_advice" is a single, plain-English sentence telling the user what to do
- "prevention_tips" lists 2-3 short, actionable tips to avoid falling for this type of scam
- Never add markdown, code fences, or any text outside the JSON object`;

// ─── Express app ─────────────────────────────────────────────────────────────
const app = express();

const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

app.use(cors({
  origin(origin, callback) {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Accept'],
}));

app.use(express.json());

// Health check
app.get('/', (_req, res) => {
  res.json({ status: 'ok', model: AI_MODEL });
});

// ─── POST /analyze ───────────────────────────────────────────────────────────
app.post('/analyze', async (req, res) => {
  const { message } = req.body;

  // Validate input
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Request body must include a "message" string.' });
  }

  const trimmed = message.trim();
  if (trimmed.length === 0) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }
  if (trimmed.length > 5000) {
    return res.status(400).json({ error: 'Message exceeds 5000 character limit.' });
  }

  // Fallback mock response for hackathon demo if no API key is provided
  if (!API_KEY) {
    await new Promise(r => setTimeout(r, 1500)); // simulate network delay
    const isScam = trimmed.toLowerCase().includes('scam') || trimmed.toLowerCase().includes('urgent');
    return res.json({
      verdict: isScam ? "Scam" : "Safe",
      scam_category: isScam ? "phishing" : "none",
      confidence: isScam ? 95 : 85,
      risk_score: isScam ? 92 : 15,
      risk_level: isScam ? "high" : "low",
      explanation: isScam 
        ? "This message uses pressure tactics to compel you to act quickly before verifying the source." 
        : "This message does not exhibit common fraud indicators.",
      psychological_tricks: isScam ? ["urgency", "fear"] : [],
      reasons: isScam 
        ? ["Creates a false sense of urgency", "Requests sensitive action", "Unknown sender pattern"] 
        : ["No suspicious links found", "Standard conversational tone"],
      suspicious_phrases: isScam ? ["urgent", "click here", "immediate action"] : [],
      safety_advice: isScam 
        ? "Do not click any links or provide personal information." 
        : "Always stay vigilant, but this message appears safe.",
      prevention_tips: isScam 
        ? ["Verify requests through official channels", "Never share OTPs", "Beware of unprompted urgency"] 
        : ["Keep software updated", "Avoid clicking unknown links"]
    });
  }

  try {
    const completion = await openai.chat.completions.create({
      model: AI_MODEL,
      temperature: 0.2,           // low temp → consistent, deterministic output
      max_tokens: 512,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system',  content: SYSTEM_PROMPT },
        { role: 'user',    content: trimmed },
      ],
    });

    const raw = completion.choices[0].message.content;
    const result = JSON.parse(raw);

    // Validate required fields
    const { verdict, scam_category, confidence, risk_score, risk_level, explanation, psychological_tricks, reasons, suspicious_phrases, safety_advice, prevention_tips } = result;
    if (!verdict || confidence == null || !Array.isArray(reasons) || !safety_advice) {
      throw new Error('AI returned an incomplete response.');
    }

    // Return the structured response
    return res.json({
      verdict,
      scam_category: scam_category || "none",
      confidence,
      risk_score: risk_score ?? (verdict === 'Scam' ? 85 : 10),
      risk_level: risk_level || (verdict === 'Scam' ? 'high' : 'low'),
      explanation: explanation || "",
      psychological_tricks: psychological_tricks ?? [],
      reasons,
      suspicious_phrases: suspicious_phrases ?? [],
      safety_advice,
      prevention_tips: prevention_tips ?? [],
    });

  } catch (err) {
    console.error('[/analyze error]', err.message);

    // Pass OpenAI quota / auth errors back clearly
    if (err.status === 401) return res.status(401).json({ error: 'Invalid OpenAI API key.' });
    if (err.status === 429) return res.status(429).json({ error: 'OpenAI rate limit reached. Try again shortly.' });

    return res.status(500).json({ error: 'Analysis failed. Please try again.' });
  }
});

// ─── Start ───────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅  ScamShield API running on http://localhost:${PORT}`);
  console.log(`    Model : ${AI_MODEL}`);
  console.log(`    Endpoint: POST http://localhost:${PORT}/analyze`);
});
