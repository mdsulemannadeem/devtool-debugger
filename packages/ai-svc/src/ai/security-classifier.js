const {
    GoogleGenAI
} = require("@google/genai");

const {
    GEMINI_API_KEY
} = require("../config/env");

const ai = new GoogleGenAI({
    apiKey: GEMINI_API_KEY
});

const severitySchema = {
    type: "OBJECT",
    properties: {
        severity: {
            type: "STRING"
        },
        rationale: {
            type: "STRING"
        },
        confidence: {
            type: "NUMBER"
        },
        recommendations: {
            type: "ARRAY",
            items: {
                type: "STRING"
            }
        }
    },
    required: [
        "severity",
        "rationale",
        "confidence",
        "recommendations"
    ]
};

const ALLOWED_SEVERITIES = new Set([
    "critical",
    "high",
    "medium",
    "low"
]);

function collectStrings(value, out = []) {
    if (value == null) {
        return out;
    }

    if (typeof value === "string") {
        out.push(value);
        return out;
    }

    if (Array.isArray(value)) {
        for (const item of value) {
            collectStrings(item, out);
        }
        return out;
    }

    if (typeof value === "object") {
        for (const item of Object.values(value)) {
            collectStrings(item, out);
        }
    }

    return out;
}

function buildPattern(rule, evidence) {
    return {
        pattern: rule.pattern,
        severityHint: rule.severityHint,
        description: rule.description,
        evidence: evidence.slice(0, 3)
    };
}

function detectBadPatterns(securityEvent) {
    const payload = securityEvent.data || securityEvent;
    const joined = collectStrings(payload)
        .join("\n")
        .toLowerCase();

    const rules = [
        {
            pattern: "eval",
            severityHint: "high",
            description: "Dynamic code execution pattern detected.",
            matcher: /\beval\s*\(/gi
        },
        {
            pattern: "innerHTML",
            severityHint: "medium",
            description: "Direct innerHTML usage can enable XSS if input is untrusted.",
            matcher: /\binnerhtml\s*=|\binnerhtml\b/gi
        },
        {
            pattern: "mixed content",
            severityHint: "high",
            description: "Secure page appears to load insecure content.",
            matcher: /mixed\s+content|http:\/\//gi
        }
    ];

    const matches = [];

    for (const rule of rules) {
        const found = joined.match(rule.matcher) || [];
        if (found.length > 0) {
            matches.push(buildPattern(rule, found));
        }
    }

    return matches;
}

function normalizeSeverity(value) {
    const normalized =
        typeof value === "string"
            ? value.trim().toLowerCase()
            : "";

    if (ALLOWED_SEVERITIES.has(normalized)) {
        return normalized;
    }

    return "medium";
}

function normalizeConfidence(value) {
    const confidence = Number(value);
    if (Number.isNaN(confidence)) {
        return 0.5;
    }

    return Math.max(0, Math.min(1, confidence));
}

function buildSeverityReport(classification, badPatterns) {
    const finding = {
        severity: classification.severity,
        rationale: classification.rationale,
        confidence: classification.confidence,
        recommendations: classification.recommendations,
        badPatterns
    };

    return {
        critical: classification.severity === "critical" ? [finding] : [],
        high: classification.severity === "high" ? [finding] : [],
        medium: classification.severity === "medium" ? [finding] : [],
        low: classification.severity === "low" ? [finding] : []
    };
}

async function classifySecurityEvent(securityEvent) {
    const payload = securityEvent.data || securityEvent;
    const badPatterns = detectBadPatterns(payload);

    const prompt = `
You are a security triage assistant inside a Chrome DevTools debugging tool.

Analyze the security event and return a severity classification.

Allowed severities: critical, high, medium, low.

Rules:
- Use ONLY the provided data.
- Treat active mixed content affecting auth/payment/session flows as high or critical.
- If evidence is weak, keep severity conservative.
- Recommendations must be concrete and immediately actionable.

Security event:
${JSON.stringify(payload, null, 2)}

Auto-detected risky patterns:
${JSON.stringify(badPatterns, null, 2)}
`;

    const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: severitySchema
        }
    });

    const parsed = JSON.parse(response.text);

    const classification = {
        severity: normalizeSeverity(parsed.severity),
        rationale: parsed.rationale || "No rationale provided.",
        confidence: normalizeConfidence(parsed.confidence),
        recommendations: Array.isArray(parsed.recommendations)
            ? parsed.recommendations
            : []
    };

    return {
        classification,
        badPatterns,
        report: buildSeverityReport(classification, badPatterns)
    };
}

module.exports = {
    classifySecurityEvent,
    detectBadPatterns
};