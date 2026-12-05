
export async function onRequestPost({ request, env }) {
  try {
    // API Key तपासणी
    if (!env.AGNES_API_KEY) {
      return Response.json(
        { error: "AGNES_API_KEY सेट केलेली नाही." },
        { status: 500 }
      );
    }

    // वापरकर्त्याचा Prompt मिळवा
    const body = await request.json();
    const prompt = String(body.prompt || "").trim();

    if (!prompt) {
      return Response.json(
        { error: "कृपया चित्राचे वर्णन लिहा." },
        { status: 400 }
      );
    }

    if (prompt.length > 2000) {
      return Response.json(
        { error: "Prompt 2000 अक्षरांपेक्षा मोठा नसावा." },
        { status: 400 }
      );
    }

    // Prompt मधून चित्राचा आकार ओळखा
    let ratio = "16:9";

    if (prompt.includes("9:16")) {
      ratio = "9:16";
    } else if (prompt.includes("1:1")) {
      ratio = "1:1";
    } else if (prompt.includes("4:3")) {
      ratio = "4:3";
    } else if (prompt.includes("3:4")) {
      ratio = "3:4";
    }

    // Agnes AI Image Generation API
    const response = await fetch(
      "https://apihub.agnes-ai.com/v1/images/generations",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.AGNES_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "agnes-image-2.5-flash",
          prompt: prompt,
          size: "1K",
          n: 1,
          extra_body: {
            ratio: ratio,
            response_format: "url"
          }
        })
      }
    );

    // API प्रतिसाद वाचा
    const result = await response.json();

    if (!response.ok) {
      return Response.json(
        {
          error: "इमेज तयार करता आली नाही.",
          details: result.error?.message || "Agnes AI API Error"
        },
        { status: response.status }
      );
    }

    // तयार इमेजची URL मिळवा
    const imageUrl = result.data?.[0]?.url;

    if (!imageUrl) {
      return Response.json(
        { error: "तयार इमेजची URL मिळाली नाही." },
        { status: 502 }
      );
    }

    // यशस्वी प्रतिसाद
    return Response.json({
      success: true,
      imageUrl: imageUrl
    });

  } catch (error) {
    return Response.json(
      {
        error: "Server मध्ये काहीतरी अडचण आली.",
        details: error.message
      },
      { status: 500 }
    );
  }
}
