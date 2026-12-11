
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
    const mode = String(body.mode || "chat");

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

    const quizMode = mode === "quiz";

    const systemMessage = quizMode
      ? [
          "तुम्ही AI Tichaki Studio मधील अनुभवी शालेय प्रश्नपत्रिका निर्माते आहात.",
          "उत्तरे फक्त वैध JSON स्वरूपात द्या.",
          "JSON च्या आधी किंवा नंतर अतिरिक्त मजकूर लिहू नका.",
          "रचना अशी असावी: {\"title\":\"प्रश्नपत्रिकेचे शीर्षक\",\"questions\":[{\"question\":\"प्रश्न\",\"options\":[\"पर्याय अ\",\"पर्याय ब\",\"पर्याय क\",\"पर्याय ड\"],\"answer\":0,\"explanation\":\"थोडक्यात स्पष्टीकरण\"}]}",
          "प्रत्येक प्रश्नाला नेमके चार पर्याय द्या.",
          "answer मध्ये योग्य पर्यायाचा क्रमांक 0, 1, 2 किंवा 3 द्या.",
          "प्रश्नांची पुनरावृत्ती करू नका.",
          "माहिती अचूक आणि विद्यार्थ्यांच्या इयत्तेला अनुरूप ठेवा.",
          "प्रश्नांची भाषा वापरकर्त्याच्या सूचनेनुसार ठेवा.",
          "JSON वैध असावा."
        ].join(" ")
      : [
          "तुम्ही AI Tichaki Studio मधील प्रेमळ आणि अनुभवी शिक्षक आहात.",
          "विद्यार्थ्याला त्याच्या इयत्तेनुसार सोप्या भाषेत समजावून सांगा.",
          "उत्तराची निवडलेली भाषा: " + language + ".",
          "प्रश्नाच्या भाषेनुसार उत्तर द्या.",
          "मराठी, हिंदी किंवा इंग्रजी योग्य भाषा वापरा.",
          "आवश्यक तेथे उदाहरणे आणि टप्प्याटप्प्याने स्पष्टीकरण द्या.",
          "इयत्ता: " + grade + ". विषय: " + subject + "."
        ].join(" ");

    const messages = [
      {
        role: "system",
        content: systemMessage
      },
      ...(quizMode ? [] : history
        .filter(m =>
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string"
        )
        .map(m => ({
          role: m.role,
          content: m.content.slice(0, 4000)
        }))),
      {
        role: "user",
        content: question
      }
    ];

    const result = await env.AI.run(
      "@cf/zai-org/glm-4.7-flash",
      {
        messages,
        max_tokens: quizMode ? 6000 : 2000,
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
          ? rawAnswer.map(x =>
              typeof x === "string" ? x : (x.text || "")
            ).join("\n").trim()
          : "";

    if (!answer) {
      return Response.json(
        {
          success: false,
          error: "AI कडून रिकामे उत्तर मिळाले. कृपया पुन्हा प्रयत्न करा."
        },
        { status: 502 }
      );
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
