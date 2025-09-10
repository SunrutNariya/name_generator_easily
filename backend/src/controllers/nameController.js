import axios from "axios";
import { storage } from "../services/trademarkService.js";

// Keep track of generated names per category (so regenerate avoids duplicates)
const previousResults = {}; // { [category]: Set<string> }

//  Helpers
const stripBullet = (s = "") =>
  s.replace(/^\s*[-*•\u2022\d]+[.)]?\s*/g, "").trim();

const niceCap = (s = "") =>
  s.length ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s;

function normalizeName(raw = "") {
  const noBullet = stripBullet(raw);
  const compact = noBullet.replace(/\s+/g, ""); // remove spaces
  return compact;
}

// Suggest categories
export const suggestNames = (req, res) => {
  const { query } = req.body;
  if (!query || query.trim() === "") {
    return res.json({ suggestions: [] });
  }

  const lowerQuery = query.toLowerCase();
  const sortedCategories = Object.keys(storage.searchFrequency).sort((a, b) => {
    const freqDiff =
      (storage.searchFrequency[b] || 0) - (storage.searchFrequency[a] || 0);
    if (freqDiff !== 0) return freqDiff;
    return a.localeCompare(b);
  });

  const suggestions = sortedCategories.filter(
    (cat) =>
      cat.toLowerCase().startsWith(lowerQuery) ||
      cat.toLowerCase().includes(lowerQuery)
  );

  res.json({ suggestions: suggestions.slice(0, 10) }); // return 10 max
};

// Generate business names + ratings
export const generateNames = async (req, res) => {
  const { category, isRegenerate = false } = req.body || {};
  if (!category || category.trim() === "") {
    return res.json({ success: false, error: "Category is required" });
  }

  try {
    const cat = category.trim();

    if (!previousResults[cat]) {
      previousResults[cat] = new Set();
    }

    const final = [];
    const seen = new Set();

    // Retry until we have exactly 10 names (max 5 retries)
    let attempts = 0;
    while (final.length < 10 && attempts < 5) {
      attempts++;

      const prompt = `
You are a strict JSON generator.

TASK:
Generate EXACTLY 10 unique, creative, and brandable business names for the category "${cat}".
Each must include a rating.

RULES:
- Exactly 10 objects in a JSON array.
- Each object format:
  { "name": "ExampleName", "rating": "Good" }
- "name":
  • One word only (no spaces, no hyphens, no numbers).
  • Only letters A–Z.
  • Length 5–10 characters.
  • Pronounceable, catchy, 2–3 syllables.
  • Must NOT repeat any of these names: [${[
        ...previousResults[cat],
      ].join(", ")}].
- "rating" must be one of ["Excellent","Good","Medium","Average"].

OUTPUT:
Return ONLY a JSON array with 10 objects. Nothing else.
`.trim();

      const payload = JSON.stringify({
        model: "phi3",
        prompt,
        stream: false,
        options: {
          temperature: isRegenerate ? 0.9 : 0.75,
          top_p: 0.9,
          repeat_penalty: 1.1,
          num_predict: 800,
        },
      });

      console.time("Name generation");
      const response = await axios.post(
        "http://127.0.0.1:11434/api/generate",
        payload,
        { headers: { "Content-Type": "application/json" } }
      );
      console.timeEnd("Name generation");

      let aiText = response?.data?.response || "[]";

      // Extract only JSON
      aiText = aiText.replace(/```json/gi, "").replace(/```/g, "").trim();
      const match = aiText.match(/\[[\s\S]*\]/);
      if (match) aiText = match[0];

      let parsed = [];
      try {
        parsed = JSON.parse(aiText);
      } catch {
        console.warn("⚠️ Failed to parse AI JSON:", aiText);
        parsed = [];
      }

      for (const item of parsed) {
        if (final.length >= 10) break;

        const rawName = (item.name || "").trim();
        const name = normalizeName(rawName);
        if (!name) continue;
        if (!/^[A-Za-z]+$/.test(name)) continue;
        if (name.length < 5 || name.length > 10) continue;

        const key = name.toLowerCase();
        if (seen.has(key) || previousResults[cat].has(name)) continue;

        seen.add(key);
        final.push({
          name: niceCap(name),
          rating: item.rating || "Medium",
        });
      }
    }

    // If after retries still <10, pad with placeholders (rare case)
    while (final.length < 10) {
      final.push({
        name: `Brand${final.length + 1}`,
        rating: "Medium",
      });
    }

    // Track used names to prevent repeats on regenerate
    final.forEach((n) => previousResults[cat].add(n.name));

    return res.json({
      success: true,
      data: final,
    });
  } catch (err) {
    return res.json({
      success: false,
      error: err.message || "Error generating names",
    });
  }
};

// ---------- Generate meaning + tagline ----------
export const getMeaning = async (req, res) => {
  const { name } = req.body;
  if (!name || name.trim() === "") {
    return res.json({ success: false, error: "Name is required" });
  }

  try {
    const prompt = `
For the business name "${name}", return a compact JSON:

Constraints:
- meaning: 1–2 short sentences, clear and brand-relevant.
- tagline: max 6 words, catchy and positive.

Return ONLY valid JSON with keys: meaning, tagline.
`.trim();

    const payload = JSON.stringify({
      model: "phi3",
      prompt,
      stream: false,
      options: {
        temperature: 0.6,
        top_p: 0.9,
        repeat_penalty: 1.05,
        num_predict: 200,
      },
    });

    const response = await axios.post(
      "http://127.0.0.1:11434/api/generate",
      payload,
      { headers: { "Content-Type": "application/json" } }
    );

    let aiText = response?.data?.response || "{}";

    aiText = aiText.replace(/```json/gi, "").replace(/```/g, "").trim();
    const match = aiText.match(/\{[\s\S]*\}/);
    if (match) {
      aiText = match[0];
    }

    let parsed;
    try {
      parsed = JSON.parse(aiText);
    } catch (e) {
      console.warn("⚠️ Failed to parse AI JSON:", aiText);
      parsed = {
        meaning: aiText,
        tagline: "Brand forward. Customer focused.",
      };
    }

    return res.json({ success: true, ...parsed });
  } catch (err) {
    return res.json({
      success: false,
      error: err.message || "Error generating meaning",
    });
  }
};
