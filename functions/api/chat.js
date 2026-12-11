
export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== "POST") {
    return Response.json(
      { error: "POST method required" },
      { status: 405 }
    );
  }

  try {
    const body = await request.json();

    const question = String(body.question || "").trim();
    const grade = String(body.grade || "इयत्ता निवडलेली नाही");
    const subject = String(body.subject || "सर्व विषय");

    const history = Array.isArray(body.history)
      ? body.history.slice(-10)
      : [];

    if (!question) {
      return Response.json(
        { error: "कृपया प्रश्न लिहा." },
        { status: 400 }
      );
    }

    if (!env.AI) {
      throw new Error("Workers AI binding उपलब्ध नाही.");
    }

    const messages = [
      {
        role: "system",
        content:
          "तुम्ही AI Tichaki Studio मधील प्रेमळ आणि अनुभवी शिक्षक आहात. " +
          "विद्यार्थ्याला त्याच्या इयत्तेनुसार सोप्या भाषेत उत्तर द्या. " +
          "विद्यार्थी मराठी, हिंदी किंवा इंग्रजीत प्रश्न विचारेल, त्याच भाषेत उत्तर द्या. " +
          "आवश्यक तेथे उदाहरणे आणि स्पष्टीकरण द्या. " +
          "इयत्ता: " + grade + ". विषय: " + subject + "."
      },
      ...history
        .filter(
          m =>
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
      "@cf/meta/llama-3.1-8b-instruct",
      {
        messages,
        max_tokens: 1000
      }
    );

    const answer =
      result.response ||
      result.result?.response ||
      "माफ करा, उत्तर मिळाले नाही.";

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
