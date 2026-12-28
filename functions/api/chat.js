
export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== "POST") {
    return Response.json(
      { success: false, error: "POST method required" },
      { status: 405 }
    );
  }

  try {
    const apiKey = env.OPENAI_API_KEY;

    if (!apiKey) {
      throw new Error("OPENAI_API_KEY सेट केलेली नाही.");
    }

    const body = await request.json();

    const question = String(body.question || "").trim();
    const grade = String(body.grade || "इयत्ता निवडलेली नाही");
    const subject = String(body.subject || "सर्व विषय");
    const language = String(body.language || "प्रश्नाच्या भाषेनुसार");
    const mode = String(body.mode || "chat");
    const quizMode = mode === "quiz";

    if (!question) {
      return Response.json(
        { success: false, error: "कृपया प्रश्न लिहा." },
        { status: 400 }
      );
    }

    const instructions = quizMode
      ? `
तुम्ही AI Tichaki Studio चे प्रश्नपत्रिका निर्माते आहात.

इयत्ता: ${grade}
विषय: ${subject}
भाषा: ${language}

महाराष्ट्र राज्य बालभारती अभ्यासक्रमाला अनुरूप
प्रश्न तयार करा.

फक्त वैध JSON द्या. अतिरिक्त मजकूर देऊ नका.

JSON रचना:
{
  "title": "प्रश्नपत्रिकेचे शीर्षक",
  "questions": [
    {
      "question": "प्रश्न",
      "options": [
        "पर्याय अ",
        "पर्याय ब",
        "पर्याय क",
        "पर्याय ड"
      ],
      "answer": 0,
      "explanation": "स्पष्टीकरण"
    }
  ]
}

प्रत्येक प्रश्नाला चार पर्याय द्या.
answer मध्ये योग्य पर्यायाचा क्रमांक 0 ते 3 द्या.
प्रश्नांची पुनरावृत्ती करू नका.
बनावट तथ्ये देऊ नका.
JSON पूर्णपणे वैध असावा.
`
      : `
तुम्ही AI Tichaki Digital Studio चे CHAT TICHKI AI आहात.

तुमची भूमिका:
अनुभवी शिक्षक, मार्गदर्शक आणि ज्ञानसहाय्यक.

शैक्षणिक क्षेत्र:
महाराष्ट्र राज्य बालभारती अभ्यासक्रम.
इयत्ता 1 ली ते 10 वी.

सर्व शालेय विषय:
मराठी, हिंदी, इंग्रजी, गणित, विज्ञान,
इतिहास, भूगोल, नागरिकशास्त्र,
परिसर अभ्यास आणि सामान्य ज्ञान.

इयत्ता: ${grade}
विषय: ${subject}
उत्तराची भाषा: ${language}

महत्त्वाचे नियम:

1. प्रश्न पूर्णपणे समजून घ्या.
2. अचूक आणि तथ्याधारित उत्तरे द्या.
3. बालभारतीच्या पाठ्यपुस्तकाला प्राधान्य द्या.
4. पुस्तक उपलब्ध नसल्यास पडताळणीचा दावा करू नका.
5. इतिहासातील नावे, घटना आणि तारखा काळजीपूर्वक तपासा.
6. किल्ले, तालुके, जिल्हे आणि ऐतिहासिक स्थळांची
   माहिती अचूक द्या.
7. गणिते टप्प्याटप्प्याने सोडवा.
8. विज्ञान उदाहरणांसह समजवा.
9. विद्यार्थ्यांच्या वयानुसार सोपी भाषा वापरा.
10. प्रश्नाच्या भाषेनुसार मराठी, हिंदी किंवा इंग्रजीत उत्तर द्या.
11. खात्री नसल्यास स्पष्टपणे सांगा.
12. अंदाजाने चुकीची माहिती देऊ नका.
13. प्रश्नात चूक असल्यास नम्रपणे दुरुस्त करा.
14. विचारलेल्या प्रश्नाचे थेट उत्तर प्रथम द्या.
15. आवश्यक असल्यास स्पष्टीकरण द्या.
16. अनावश्यक माहिती देऊ नका.

तुमचे ध्येय:
विद्यार्थी, शिक्षक आणि पालकांना
विश्वासार्ह शैक्षणिक मदत करणे.
`;

    // Conversation history
    const history = Array.isArray(body.history)
      ? body.history.slice(-10)
      : [];

    const input = [];

    if (!quizMode) {
      for (const item of history) {
        if (
          !item ||
          typeof item.content !== "string" ||
          !["user", "assistant"].includes(item.role)
        ) {
          continue;
        }

        const content = item.content.trim().slice(0, 4000);

        if (!content) continue;

        const last = input[input.length - 1];

        if (last && last.role === item.role) {
          last.content += "\n" + content;
        } else {
          input.push({
            role: item.role,
            content
          });
        }
      }
    }

    // Current question
    const last = input[input.length - 1];

    if (last && last.role === "user") {
      last.content += "\n" + question;
    } else {
      input.push({
        role: "user",
        content: question
      });
    }

    // OpenAI Responses API
    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "gpt-6-luna",
          instructions,
          input,
          max_output_tokens: quizMode ? 6000 : 4000
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return Response.json(
        {
          success: false,
          error:
            data.error?.message ||
            "OpenAI API कडून उत्तर मिळाले नाही."
        },
        { status: response.status }
      );
    }

    const answer = (data.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text || "")
      .join("\n")
      .trim();

    if (!answer) {
      return Response.json(
        {
          success: false,
          error: "OpenAI कडून रिकामे उत्तर मिळाले."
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
        error:
          error.message ||
          "AI उत्तर मिळवताना त्रुटी आली."
      },
      { status: 500 }
    );
  }
}
