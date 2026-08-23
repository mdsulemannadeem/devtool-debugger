const {
    classifySecurityEvent
} = require("./src/ai/security-classifier");

async function run() {
    const event = {
        eventType: "SECURITY_EVENT",
        correlationId: "tab-7-MIXED_CONTENT-1720000000",
        timestamp: Date.now(),
        data: {
            tabId: 7,
            securityType: "MIXED_CONTENT",
            source: "security",
            url: "https://shop.example.com/checkout",
            message: "Mixed Content: The page at 'https://shop.example.com/checkout' was loaded over HTTPS, but requested an insecure script 'http://cdn.example.com/legacy.js'.",
            scriptSnippet: "eval(userInput); document.querySelector('#status').innerHTML = location.hash.slice(1);",
            securityState: "insecure"
        }
    };

    console.log("[test-security] Sending sample security event to Gemini...");

    const result = await classifySecurityEvent(event);

    console.log("\n===== SECURITY CLASSIFICATION =====\n");
    console.log(JSON.stringify(result, null, 2));
}

run().catch((error) => {
    console.error("[test-security] Failed:", error.message);
    process.exit(1);
});