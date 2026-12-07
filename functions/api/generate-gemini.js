
export async function onRequestPost(context) {
  try {
    const apiKey = context.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "GEMINI_API_KEY सेट केलेली नाही." },
        { status: 500 }
      );
    }

    const body = await context.request.json();
    const prompt = String(body.prompt || "").trim();

    if (!prompt) {
      return Response.json(
        { error: "कृपया विषय किंवा Prompt लिहा." },
        { status: 400 }
      );
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: "खालील विषयाचे मराठीत सविस्तर विश्लेषण करा. योग्य माहिती, मुद्दे आणि प्रभावी AI Prompt तयार करा.\n\nविषय: " + prompt
                }
              ]
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return Response.json(
        { error: data.error?.message || "Gemini API त्रुटी." },
        { status: response.status }
      );
    }

    const result =
      data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("\n") || "";

    return Response.json({ result });

  } catch (error) {
    return Response.json(
      { error: error.message || "काहीतरी त्रुटी आली." },
      { status: 500 }
    );
  }
}

