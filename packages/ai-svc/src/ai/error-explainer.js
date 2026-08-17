const {
    GoogleGenAI
} = require("@google/genai");

const {
    GEMINI_API_KEY
} = require("../config/env");

const ai = new GoogleGenAI({
    apiKey: GEMINI_API_KEY
});

function normalizeChunkText(chunk) {
    if (!chunk) {
        return "";
    }

    return chunk.text || "";
}

async function streamPrompt(prompt, onChunk) {
    const stream = await ai.models.generateContentStream({
        model: "gemini-3.6-flash",
        contents: prompt,
        config: {
            maxOutputTokens: 1200
        }
    });

    for await (const chunk of stream) {
        const text = normalizeChunkText(chunk);

        if (!text) {
            continue;
        }

        await onChunk(text);
    }
}

async function explainErrorStream(request, onChunk) {
    const prompt = `
You are an AI debugging assistant inside a Chrome DevTools debugging tool.

Analyze this runtime or console error event.

Return exactly these sections:
1. What happened
2. Likely cause
3. Suggested fix
4. What to check next

Use ONLY the provided debugging data.
Do not invent missing code paths, APIs, or infrastructure.

Error event:
${JSON.stringify(request.error || request, null, 2)}
`;

    await streamPrompt(prompt, onChunk);
}

async function explainFailedRequestStream(failedRequest, onChunk) {
    const prompt = `
You are an AI debugging assistant inside a Chrome DevTools debugging tool.

Analyze this failed HTTP request.

Return exactly these sections:
1. What happened
2. Likely cause
3. Suggested fix
4. What to check next

Use ONLY the provided debugging data.
Do not invent:
- headers
- response body
- server behavior
- code
- database details

Failed request:
${JSON.stringify(failedRequest, null, 2)}
`;

    await streamPrompt(prompt, onChunk);
}

module.exports = {
    explainErrorStream,
    explainFailedRequestStream
};
