

export default async function handler(req, res) {
  const allowedOrigin = process.env.ALLOWED_ORIGIN || "*";
  const requiredToken = process.env.APP_TOKEN || "";

  res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-app-token");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  if (requiredToken && req.headers["x-app-token"] !== requiredToken) {
    return res.status(401).json({ error: "Unauthorized client." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is missing on Vercel." });
  }

  try {
    const { prompt, imageBase64, imageMime } = req.body || {};
    if (!prompt && !imageBase64) {
      return res.status(400).json({ error: "Missing prompt or imageBase64." });
    }

    const parts = [];
    if (prompt) parts.push({ text: prompt });
    if (imageBase64) {
      parts.push({
        inline_data: {
          mime_type: imageMime || "image/jpeg",
          data: imageBase64
        }
      });
    }

    const geminiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts }] })
      }
    );

    const data = await geminiResp.json();
    if (!geminiResp.ok) {
      return res.status(geminiResp.status).json({
        error: data?.error?.message || "Gemini API error"
      });
    }

    const text =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("\n").trim() ||
      "لم يتم استلام رد نصي.";

    return res.status(200).json({ result: text, text });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Proxy error" });
  }
}

