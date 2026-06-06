// functions/api/gemini-check.js

export async function onRequestGet(context) {
  const { env } = context;
  const geminiKey = env.GEMINI_API_KEY;

  if (!geminiKey) {
    return new Response(
      JSON.stringify({
        online: false,
        reason: "No GEMINI_API_KEY environment variable configured."
      }),
      { headers: { "Content-Type": "application/json" } }
    );
  }

  try {
    const checkUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.0-flash-lite:generateContent?key=${geminiKey}`;
    
    // Set a fast 5-second timeout for the ping check
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(checkUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: "ping" }] }]
      }),
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);

    if (res.ok) {
      return new Response(JSON.stringify({ online: true }), {
        headers: { "Content-Type": "application/json" }
      });
    } else {
      const errData = await res.json().catch(() => null);
      const errMsg = errData?.error?.message || `HTTP ${res.status}`;
      return new Response(
        JSON.stringify({
          online: false,
          reason: `Gemini API check failed: ${errMsg}`
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    }
  } catch (err) {
    return new Response(
      JSON.stringify({
        online: false,
        reason: `Failed to connect to Gemini: ${err.message}`
      }),
      { headers: { "Content-Type": "application/json" } }
    );
  }
}
