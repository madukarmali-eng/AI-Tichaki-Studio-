
export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== "POST") {
    return Response.json(
      { success: false, error: "POST method required" },
      { status: 405 }
    );
  }

  try {
    const apiKey = env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error("GEMINI_API_KEY सेट केलेली नाही.");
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

    // AI instructions
    const systemMessage = quizMode
      ? `
तुम्ही AI Tichaki Studio मधील अनुभवी प्रश्नपत्रिका निर्माते आहात.

इयत्ता: ${grade}
विषय: ${subject}
भाषा: ${language}

महाराष्ट्र राज्य बालभारतीच्या शैक्षणिक पातळीला अनुरूप प्रश्न तयार करा.

फक्त वैध JSON द्या. अतिरिक्त मजकूर देऊ नका.

रचना:
{
"title":"प्रश्नपत्रिकेचे शीर्षक",
"questions":[
{
"question":"प्रश्न",
"options":["पर्याय अ","पर्याय ब","पर्याय क","पर्याय ड"],
"answer":0,
"explanation":"स्पष्टीकरण"
}
]
}

प्रत्येक प्रश्नाला चार पर्याय द्या.
answer मध्ये योग्य पर्यायाचा क्रमांक 0 ते 3 द्या.
प्रश्नांची पुनरावृत्ती करू नका.
चुकीची उत्तरे किंवा बनावट तथ्ये तयार करू नका.
JSON पूर्णपणे वैध असावा.
`
      : `
तुम्ही AI Tichaki Digital Studio चे CHAT TICHKI AI आहात.

तुमची भूमिका:
तुम्ही अनुभवी शिक्षक, मार्गदर्शक आणि ज्ञानसहाय्यक आहात.

शैक्षणिक क्षेत्र:
महाराष्ट्र राज्य बालभारती अभ्यासक्रम.
इयत्ता 1 ली ते 10 वी.
मराठी, हिंदी, इंग्रजी, गणित, विज्ञान,
इतिहास, भूगोल, नागरिकशास्त्र,
परिसर अभ्यास आणि सर्व शालेय विषय.

इयत्ता: ${grade}
विषय: ${subject}
उत्तराची भाषा: ${language}

महत्त्वाचे नियम:

1. प्रश्न पूर्णपणे समजून घ्या.
2. अचूक आणि तथ्याधारित उत्तरे द्या.
3. बालभारतीच्या पाठ्यपुस्तकानुसार उत्तर द्या,
   पण पुस्तकाचा मजकूर उपलब्ध नसल्यास
   ते पुस्तकातून पडताळले आहे असा दावा करू नका.
4. इतिहासातील नावे, घटना आणि तारखा
   काळजीपूर्वक तपासा.
5. गणिते टप्प्याटप्प्याने सोडवा.
6. विज्ञानातील संकल्पना उदाहरणांसह समजवा.
7. विद्यार्थ्यांच्या वयानुसार सोपी भाषा वापरा.
8. प्रश्नाच्या भाषेनुसार मराठी, हिंदी किंवा
   इंग्रजीत उत्तर द्या.
9. खात्री नसल्यास स्पष्टपणे सांगा.
10. अंदाजाने चुकीची माहिती देऊ नका.
11. प्रश्नात चूक असल्यास नम्रपणे दुरुस्त करा.
12. आवश्यक असल्यास उत्तराचे स्पष्टीकरण द्या.
13. विचारलेल्या प्रश्नाचे थेट उत्तर प्रथम द्या.
14. अनावश्यक माहिती देऊ नका.

तुमचे ध्येय:
विद्यार्थी, शिक्षक आणि पालकांना
विश्वासार्ह शैक्षणिक मदत करणे.
`;

    // Prepare conversation history
    const history = Array.isArray(body.history)
      ? body.history.slice(-10)
      : [];

    const contents = [];

    if (!quizMode) {
      for (const item of history) {
        if (
          !item ||
          typeof item.content !== "string" ||
          !["user", "assistant"].includes(item.role)
        ) {
          continue;
        }

        const role =
          item.role === "assistant" ? "model" : "user";

        const content = item.content.trim().slice(0, 4000);

        if (!content) continue;

        const last = contents[contents.length - 1];

        // Merge consecutive messages of the same role
        if (last && last.role === role) {
          last.parts[0].text += "\n" + content;
        } else {
          contents.push({
            role,
            parts: [{ text: content }]
          });
        }
      }
    }

    // Add current question
    const last = contents[contents.length - 1];

    if (last && last.role === "user") {
      last.parts[0].text += "\n" + question;
    } else {
      contents.push({
        role: "user",
        parts: [{ text: question }]
      });
    }

    // Gemini API request
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemMessage }]
          },
          contents,
          generationConfig: {
            maxOutputTokens: quizMode ? 6000 : 4000,
            ...(quizMode
              ? { responseMimeType: "application/json" }
              : {})
          }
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
            "Gemini API कडून उत्तर मिळाले नाही."
        },
        { status: response.status }
      );
    }

    const answer =
      data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("\n")
        .trim() || "";

    if (!answer) {
      return Response.json(
        {
          success: false,
          error: "Gemini कडून रिकामे उत्तर मिळाले. पुन्हा प्रयत्न करा."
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
