const {
    GoogleGenAI
} = require("@google/genai");

const {
    GEMINI_API_KEY
} = require("../config/env");

const ai = new GoogleGenAI({
    apiKey: GEMINI_API_KEY
});

async function explainErrorStream(
    errorEvent,
    onChunk
) {

    const errorData =
        errorEvent.error ||
        errorEvent.data ||
        errorEvent;

    const systemPrompt = `
You are an AI debugging assistant
inside a Chrome DevTools debugging tool.

Analyze the JavaScript error using ONLY
the debugging context provided.

Return exactly these sections:

1. What happened
2. Likely cause
3. How to fix it
4. What to check next

Do not invent information that is not
present in the debugging context.

Keep the explanation practical and concise.
`;

    const userPrompt = `
Here is the captured debugging error:

${JSON.stringify(
    errorData,
    null,
    2
)}

Explain this error for a developer.
`;

    const stream =
        await ai.models.generateContentStream({

            model:
                process.env.GEMINI_MODEL ||
                "gemini-3.6-flash",

            contents:
                `${systemPrompt}\n\n${userPrompt}`,

            config: {
                maxOutputTokens: 1000
            }
        });

    for await (
        const chunk of stream
    ) {

        const text =
            chunk.text || "";

        if (text) {
            await onChunk(text);
        }
    }
}

module.exports = {
    explainErrorStream
};