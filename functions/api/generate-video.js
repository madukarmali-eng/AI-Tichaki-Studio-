
export async function onRequestPost(context) {
  try {
    const apiKey = context.env.AGNES_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "AGNES_API_KEY सेट केलेली नाही." },
        { status: 500 }
      );
    }

    const body = await context.request.json();
    const prompt = String(body.prompt || "").trim();

    if (!prompt) {
      return Response.json(
        { error: "कृपया व्हिडिओचे वर्णन लिहा." },
        { status: 400 }
      );
    }

    const seconds = String(body.seconds || "5");

    if (!["4", "5", "6", "7", "8", "9", "10", "11", "12"].includes(seconds)) {
      return Response.json(
        { error: "व्हिडिओचा कालावधी 4 ते 12 सेकंद असावा." },
        { status: 400 }
      );
    }

    const response = await fetch(
      "https://apihub.agnes-ai.com/v1/videos",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "agnes-video-2.5-flash",
          prompt,
          seconds,
          mode: "text",
          size: "720P",
          aspect_ratio: body.aspect_ratio || "16:9",
          n: 1
        })
      }
    );

    const data = await response.json();

    return Response.json(data, { status: response.status });

  } catch (error) {
    return Response.json(
      { error: error.message || "व्हिडिओ तयार करताना त्रुटी आली." },
      { status: 500 }
    );
  }
}

export async function onRequestGet(context) {
  try {
    const apiKey = context.env.AGNES_API_KEY;
    const videoId = new URL(context.request.url).searchParams.get("video_id");

    if (!apiKey || !videoId) {
      return Response.json(
        { error: "API Key किंवा Video ID उपलब्ध नाही." },
        { status: 400 }
      );
    }

    const url = new URL("https://apihub.agnes-ai.com/agnesapi");
    url.searchParams.set("video_id", videoId);
    url.searchParams.set("model_name", "agnes-video-2.5-flash");

    const response = await fetch(url.toString(), {
      headers: {
        "Authorization": `Bearer ${apiKey}`
      }
    });

    const data = await response.json();

    return Response.json(data, { status: response.status });

  } catch (error) {
    return Response.json(
      { error: error.message || "व्हिडिओची स्थिती तपासता आली नाही." },
      { status: 500 }
    );
  }
}
