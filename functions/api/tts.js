
export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== "POST") {
    return Response.json(
      { error: "POST method required" },
      { status: 405 }
    );
  }

  try {
    const { text, language } = await request.json();

    if (!text || !String(text).trim()) {
      return Response.json(
        { error: "कृपया मजकूर लिहा." },
        { status: 400 }
      );
    }

    if (!env.AI) {
      throw new Error("Cloudflare AI Binding उपलब्ध नाही.");
    }

    const result = await env.AI.run(
      "@cf/myshell-ai/melotts",
      {
        prompt: String(text).slice(0, 1000),
        language: language || "EN"
      }
    );

    if (!result || !result.audio) {
      throw new Error("ऑडिओ तयार झाला नाही.");
    }

    return Response.json({
      success: true,
      audio: result.audio
    });

  } catch (error) {
    return Response.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
