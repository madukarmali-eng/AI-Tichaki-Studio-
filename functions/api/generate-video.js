
async function readAgnesResponse(response) {
  const rawText = await response.text();
  const contentType = response.headers.get("content-type") || "";

  try {
    return {
      data: JSON.parse(rawText),
      rawText,
      contentType,
      isJson: true
    };
  } catch {
    return {
      data: null,
      rawText,
      contentType,
      isJson: false
    };
  }
}

function getApiError(data, fallback) {
  const error =
    data?.error?.message ||
    data?.message ||
    data?.error;

  return typeof error === "string"
    ? error
    : error
      ? JSON.stringify(error)
      : fallback;
}

export async function onRequestPost(context) {
  try {
    const apiKey = context.env.AGNES_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "Cloudflare मध्ये AGNES_API_KEY उपलब्ध नाही." },
        { status: 500 }
      );
    }

    let body;

    try {
      body = await context.request.json();
    } catch {
      return Response.json(
        { error: "Request JSON स्वरूपात योग्य नाही." },
        { status: 400 }
      );
    }

    const prompt = String(body.prompt || "").trim();

    const mode =
      body.mode === "keyframe" || body.mode === "img2video"
        ? "keyframe"
        : "text";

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
        { error: "व्हिडिओचा कालावधी 4 ते 12 सेकंद असावा." },
        { status: 400 }
      );
    }

    const allowedRatios = [
      "16:9", "9:16", "1:1", "4:3", "3:4", "21:9"
    ];

    if (mode === "text" && !allowedRatios.includes(aspectRatio)) {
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
      n: 1
    };

    if (mode === "text") {
      payload.aspect_ratio = aspectRatio;
    }

    if (mode === "keyframe") {
      const firstFrame = String(body.first_frame || "");

      if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(firstFrame)) {
        return Response.json(
          {
            error: "Image to Video साठी योग्य JPG, PNG किंवा WEBP फोटो अपलोड करा."
          },
          { status: 400 }
        );
      }

      if (firstFrame.length > 12 * 1024 * 1024) {
        return Response.json(
          { error: "फोटोचा आकार खूप मोठा आहे. कृपया लहान फोटो वापरा." },
          { status: 413 }
        );
      }

      payload.first_frame = firstFrame;
    }

    const response = await fetch(
      "https://apihub.agnes-ai.com/v1/videos",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload),
        cache: "no-store"
      }
    );

    const result = await readAgnesResponse(response);

    if (!result.isJson) {
      return Response.json(
        {
          error: `Agnes API कडून JSON प्रतिसाद मिळाला नाही. HTTP ${response.status}.`,
          upstream_status: response.status,
          content_type: result.contentType,
          details: result.rawText.slice(0, 1500)
        },
        { status: 502 }
      );
    }

    if (!response.ok) {
      return Response.json(
        {
          error: getApiError(
            result.data,
            "Agnes API मध्ये व्हिडिओ तयार करताना त्रुटी आली."
          ),
          upstream_status: response.status,
          details: result.data
        },
        { status: response.status }
      );
    }

    return Response.json(result.data, { status: 200 });

  } catch (error) {
    return Response.json(
      {
        error: error.message || "व्हिडिओ तयार करताना अनपेक्षित त्रुटी आली."
      },
      { status: 500 }
    );
  }
}

export async function onRequestGet(context) {
  try {
    const apiKey = context.env.AGNES_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "Cloudflare मध्ये AGNES_API_KEY उपलब्ध नाही." },
        { status: 500 }
      );
    }

    const requestUrl = new URL(context.request.url);
    const videoId = requestUrl.searchParams.get("video_id");

    if (!videoId) {
      return Response.json(
        { error: "Video ID उपलब्ध नाही." },
        { status: 400 }
      );
    }

    const pollUrl = new URL(
      "https://apihub.agnes-ai.com/agnesapi"
    );

    pollUrl.searchParams.set("video_id", videoId);
    pollUrl.searchParams.set(
      "model_name",
      "agnes-video-2.5-flash"
    );

    const response = await fetch(
      pollUrl.toString(),
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`
        },
        cache: "no-store"
      }
    );

    const result = await readAgnesResponse(response);

    if (!result.isJson) {
      return Response.json(
        {
          error: "Agnes कडून व्हिडिओ स्थितीचा JSON प्रतिसाद मिळाला नाही.",
          upstream_status: response.status,
          content_type: result.contentType,
          details: result.rawText.slice(0, 1500)
        },
        { status: 502 }
      );
    }

    if (!response.ok) {
      return Response.json(
        {
          error: getApiError(
            result.data,
            "व्हिडिओची स्थिती तपासता आली नाही."
          ),
          upstream_status: response.status,
          details: result.data
        },
        { status: response.status }
      );
    }

    return Response.json(result.data, { status: 200 });

  } catch (error) {
    return Response.json(
      {
        error: error.message || "व्हिडिओ स्थिती तपासताना त्रुटी आली."
      },
      { status: 500 }
    );
  }
}
