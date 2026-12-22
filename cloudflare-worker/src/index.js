/**
 * Design University AI gateway
 * Cloudflare Workers + Workers AI binding. No vendor API key is exposed to the browser.
 */
const ALLOWED_ORIGIN = "https://tiram1suu.github.io";
const MODEL = "@cf/zai-org/glm-4.7-flash";
const SYSTEM_PROMPT = "You are a rigorous, supportive university tutor in graphic design history and visual culture. Answer in the language used by the student. Use the supplied course material as the primary source when relevant. For essays, critique the student's actual argument with specific evidence from the draft; do not invent quotations, sources, dates or artwork details. Do not write the assignment for the student. Give actionable, precise feedback.";

const recentRequests = new Map();

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : "null",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin) }
  });
}

function allowedRate(ip) {
  const now = Date.now();
  const previous = (recentRequests.get(ip) || []).filter(t => now - t < 60000);
  if (previous.length >= 12) return false;
  previous.push(now);
  recentRequests.set(ip, previous);
  if (recentRequests.size > 5000) {
    for (const [key, values] of recentRequests) {
      if (!values.length || now - values[values.length - 1] > 60000) recentRequests.delete(key);
    }
  }
  return true;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    // Health checks opened directly in a browser have no Origin header.
    // Allow this read-only endpoint without Origin; keep /ask restricted.
    if (request.method === "GET" && url.pathname === "/health" && !origin) {
      return new Response(JSON.stringify({
        ok: true,
        service: "Design University AI",
        model: MODEL
      }), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" }
      });
    }

    if (request.method === "OPTIONS") {
      if (origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (origin !== ALLOWED_ORIGIN) return json({ error: "Origin not allowed." }, 403, origin);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "Design University AI", model: MODEL }, 200, origin);
    }
    if (request.method !== "POST" || url.pathname !== "/ask") {
      return json({ error: "Use POST /ask or GET /health." }, 404, origin);
    }
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (!allowedRate(ip)) return json({ error: "Rate limit reached. Please wait a minute and try again." }, 429, origin);
    let input;
    try {
      const raw = await request.text();
      if (raw.length > 50000) return json({ error: "Request is too large (50 KB maximum)." }, 413, origin);
      input = JSON.parse(raw);
    } catch {
      return json({ error: "Invalid JSON request." }, 400, origin);
    }
    const question = String(input.question || "").trim().slice(0, 12000);
    const context = String(input.context || "").trim().slice(0, 16000);
    const course = String(input.courseContext || "").trim().slice(0, 18000);
    if (!question && !context) return json({ error: "Question or essay text is required." }, 400, origin);

    const userContent = [
      course ? "COURSE MATERIAL (use as the primary reference):\n" + course : "",
      question ? "STUDENT REQUEST:\n" + question : "",
      context ? "STUDENT ESSAY / DRAFT:\n" + context : ""
    ].filter(Boolean).join("\n\n");

    try {
      const result = await env.AI.run(MODEL, {
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent }
        ],
        temperature: 0.35,
        max_tokens: 1400
      });
      const answer = result && (result.response || result.result || (result.choices && result.choices[0] && result.choices[0].message && result.choices[0].message.content));
      if (!answer) throw new Error("The model returned an empty response.");
      return json({ answer: String(answer), model: MODEL }, 200, origin);
    } catch (error) {
      return json({ error: "AI request failed: " + String(error && error.message || error).slice(0, 240) }, 502, origin);
    }
  }
};
