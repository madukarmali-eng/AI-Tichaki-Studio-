
export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== "POST") {
    return Response.json(
      { success: false, error: "POST method required" },
      { status: 405 }
    );
  }

  try {
   const body = await request.json();

    const question = String(body.question || "").trim();
    const grade = String(body.grade || "इयत्ता निवडलेली नाही");
    const subject = String(body.subject || "सर्व विषय");
    const language = String(body.language || "प्रश्नाच्या भाषेनुसार");

    const history = Array.isArray(body.history)
      ? body.history.slice(-10)
      : [];

    if (!question) {
      return Response.json(
        { success: false, error: "कृपया प्रश्न लिहा." },
        { status: 400 }
      );
    }

    if (!env.AI) {
      throw new Error("Workers AI binding उपलब्ध नाही. Settings तपासा.");
    }

    const messages = [
      {
        role: "system",
        content:
          "तुम्ही AI Tichaki Studio मधील प्रेमळ आणि अनुभवी शिक्षक आहात. " +
          "विद्यार्थ्याला त्याच्या इयत्तेनुसार सोप्या भाषेत समजावून सांगा. " +
          "उत्तराची निवडलेली भाषा: " + language + ". " +
          "प्रश्नाच्या भाषेनुसार पर्याय असल्यास प्रश्नाच्या भाषेत उत्तर द्या. " +
          "मराठी, हिंदी किंवा इंग्रजी यांपैकी योग्य भाषा वापरा. " +
          "आवश्यक तेथे उदाहरणे, मुद्दे आणि टप्प्याटप्प्याने स्पष्टीकरण द्या. " +
          "इयत्ता: " + grade + ". विषय: " + subject + "."
      },
      ...history
        .filter(m =>
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string"
        )
        .map(m => ({
          role: m.role,
          content: m.content.slice(0, 4000)
        })),
      {
        role: "user",
        content: question
      }
    ];

    const result = await env.AI.run(
"@cf/zai-org/glm-4.7-flash",

{
  messages,
  max_tokens: 2000,
  chat_template_kwargs: {
    enable_thinking: false,
    clear_thinking: true
  }
}

    );

    const rawAnswer =
  result?.choices?.[0]?.message?.content ??
  result?.response ??
  result?.result?.response ??
  result?.result?.choices?.[0]?.message?.content;

const answer =
  typeof rawAnswer === "string"
    ? rawAnswer.trim()
    : Array.isArray(rawAnswer)
      ? rawAnswer.map(x => x.text || "").join("\n").trim()
      : "";

if (!answer) {
  return Response.json({
    success: false,
    error: "AI response format: " + JSON.stringify(result).slice(0, 1200)
  }, { status: 502 });
}

    return Response.json({
      success: true,
      answer
    });

  } catch (error) {
    return Response.json(
      {
        success: false,
        error: error.message || "AI उत्तर मिळवताना त्रुटी आली."
      },
      { status: 500 }
    );
  }
}
