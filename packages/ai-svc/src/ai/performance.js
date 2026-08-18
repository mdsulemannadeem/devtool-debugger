const { GoogleGenAI } = require("@google/genai");

const { GEMINI_API_KEY } = require("../config/env");

const ai = new GoogleGenAI({
    apiKey: GEMINI_API_KEY
});

const performanceSchema = {
    type: "OBJECT",
    properties: {
        score: {
            type: "NUMBER"
        },
        issues: {
            type: "ARRAY",
            items: {
                type: "STRING"
            }
        },
        fixes: {
            type: "ARRAY",
            items: {
                type: "STRING"
            }
        }
    },
    required: [
        "score",
        "issues",
        "fixes"
    ]
};

async function analyzePerformance(performanceEvent) {
    const performanceData = performanceEvent.data || performanceEvent;

    const prompt = `
You are an AI performance assistant inside a Chrome DevTools debugging tool.
Analyze ONLY the performance metrics provided.

Metrics:
${JSON.stringify(performanceData, null, 2)}

Generate a performance report.

Rules:
- score must be between 0 and 100
- higher score means better performance
- identify only issues supported by the metrics
- do not invent measurements
- fixes must be practical
- keep issues concise
- keep fixes concise
`;

    const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: performanceSchema,
          
        }
    });

    const result = JSON.parse(response.text);

    return {
        score: Number(result.score ?? 0),
        issues: Array.isArray(result.issues) ? result.issues : [],
        fixes: Array.isArray(result.fixes) ? result.fixes : []
    };
}

module.exports = {
    analyzePerformance
};
