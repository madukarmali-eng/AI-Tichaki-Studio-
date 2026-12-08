

export async function onRequestPost(context) {
  try {
    const apiKey = context.env.AGNES_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "Cloudflare मध्ये AGNES_API_KEY Secret उपलब्ध नाही." },
        { status: 500 }
      );
    }

    const body = await context.request.json();
    const prompt = String(body.prompt || "").trim();
    const mode = body.mode === "img2video" ? "img2video" : "text";
    const seconds = String(body.seconds || "5");
    const aspectRatio = String(body.aspect_ratio || "16:9");

    if (!prompt) {
      return Response.json(
        { error: "कृपया व्हिडिओचे वर्णन लिहा." },
        { status: 400 }
      );
    }

    if (!["4", "5", "6", "7", "8", "9", "10", "11", "12"].includes(seconds)) {
      return Response.json(
        { error: "कालावधी 4 ते 12 सेकंद असावा." },
        { status: 400 }
      );
    }

    if (!["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"].includes(aspectRatio)) {
      return Response.json(
        { error: "Aspect Ratio योग्य नाही." },
        { status: 400 }
      );
    }

    const payload = {
      model: "agnes-video-2.5-flash",
      prompt,
      mode,
      seconds,
      size: "720P",
      aspect_ratio: aspectRatio,
      n: 1
    };

    if (mode === "img2video") {
      const firstFrame = String(body.first_frame || "");

      if (!firstFrame.startsWith("data:image/")) {
        return Response.json(
          { error: "Image to Video साठी योग्य फोटो अपलोड करा." },
          { status: 400 }
        );
      }

      if (firstFrame.length > 12 * 1024 * 1024) {
        return Response.json(
          { error: "फोटोचा आकार खूप मोठा आहे. 8 MB पेक्षा लहान फोटो वापरा." },
          { status: 413 }
        );
      }

      if (!/^data:image\/(jpeg|jpg|png);base64,/i.test(firstFrame)) {
        return Response.json(
          { error: "फक्त JPG किंवा PNG फोटो वापरा." },
          { status: 400 }
        );
      }

      payload.first_frame = firstFrame;
    }

    const response = await fetch(
      "https://apihub.agnes-ai.com/v1/videos",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return Response.json(
        {
          error:
            data.error?.message ||
            data.message ||
            data.error ||
            "Agnes API कडून व्हिडिओ तयार करण्याची विनंती स्वीकारली गेली नाही.",
          details: data
        },
        { status: response.status }
      );
    }

    return Response.json(data, { status: 200 });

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
    const url = new URL(context.request.url);
    const videoId = url.searchParams.get("video_id");

    if (!apiKey || !videoId) {
      return Response.json(
        { error: "API Key किंवा Video ID उपलब्ध नाही." },
        { status: 400 }
      );
    }

    const pollUrl = new URL("https://apihub.agnes-ai.com/agnesapi");
    pollUrl.searchParams.set("video_id", videoId);
    pollUrl.searchParams.set("model_name", "agnes-video-2.5-flash");

    const response = await fetch(pollUrl.toString(), {
      method: "GET",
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
