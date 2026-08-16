const { explainError } = require("./src/ai/error-explainer");

async function test() {

    const fakeError = {
        eventType: "ERROR_EVENT",

        correlationId: "test-001",

        data: {
            type: "ERROR_EVENT",

            message: "foo is not defined",

            url: "https://example.com/app.js",

            stack:
                "ReferenceError: foo is not defined",

            source: "javascript",

            lineNumber: 42,

            columnNumber: 10,

            count: 1
        }
    };

    console.log(
        "[test] Sending error to Gemini..."
    );

    const result =
        await explainError(fakeError);

    console.log(
        "\n===== GEMINI RESPONSE =====\n"
    );

    console.log(result);
}

test().catch((error) => {

    console.error(
        "[test] Gemini test failed:",
        error.message
    );

    process.exit(1);
});