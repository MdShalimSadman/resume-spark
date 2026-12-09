import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { resume } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured");
    }

    const prompt = `
You are an expert ATS (Applicant Tracking System) analyzer.
Evaluate the resume below against typical ATS parsing rules and current job market standards for the target role (position mentioned in the resume).

Resume:${resume}

You MUST generate a JSON object with the following structure. Do not include any text outside the JSON object.

JSON Structure:
{
  "atsScore": [Number 0-100],
  "summary": "[Brief, overall assessment of ATS readiness]",
  "strengths": ["[Good point 1]", "[Good point 2]", "..."],
  "issues": ["[Issue 1 reduces score]", "[Issue 2 reduces score]", "..."],
  "fixSuggestions": ["[Fix suggestion 1]", "[Fix suggestion 2]", "..."],
  "keywordOptimization": ["[Keyword suggestion 1]", "[Keyword suggestion 2]", "..."]
}
    `;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
          },
        }),
      },
    );

    const responseData = await response.json();

    if (!response.ok) {
      throw new Error(
        `Gemini API request failed (${response.status}): ${JSON.stringify(responseData)}`
      );
    }

    const jsonStringResult = responseData.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join("");

    if (!jsonStringResult) {
      throw new Error("Gemini returned an empty ATS analysis");
    }

    const structuredResult = JSON.parse(jsonStringResult);

    return NextResponse.json({ result: structuredResult }, { status: 200 });
  } catch (error) {
    console.error("ATS CHECK ERROR:", error);
    return NextResponse.json(
      { error: "Failed to analyze resume" },
      { status: 500 }
    );
  }
}
