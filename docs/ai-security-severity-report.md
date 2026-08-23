# AI Security Severity Classification (ai-svc)

## Queue Flow

- Input queue: `security-events`
- Service: `packages/ai-svc`
- Output queue: `ai-results`
- Output event type: `AI_SECURITY_SEVERITY_REPORT`

## What Gets Auto-Flagged

The classifier auto-detects these risky patterns before Gemini triage:

- `eval(...)`
- `innerHTML` usage / assignment
- mixed content indicators (`mixed content`, `http://` on secure context)

Auto-flags are included in `data.badPatterns` with:

- `pattern`
- `severityHint`
- `description`
- `evidence`

## Report Format

Each output message has this shape:

```json
{
  "eventType": "AI_SECURITY_SEVERITY_REPORT",
  "correlationId": "...",
  "timestamp": 0,
  "data": {
    "originalSecurityEvent": {},
    "classification": {
      "severity": "critical|high|medium|low",
      "rationale": "...",
      "confidence": 0.0,
      "recommendations": ["..."]
    },
    "badPatterns": [],
    "report": {
      "critical": [],
      "high": [],
      "medium": [],
      "low": []
    }
  }
}
```

`report` always contains all four buckets: `critical`, `high`, `medium`, `low`.

## Manual Validation Case

Use `packages/ai-svc/test-security.js` to send a realistic mixed-content + `eval` + `innerHTML` case to Gemini and inspect whether:

1. Severity is sensible.
2. Rationale references actual event evidence.
3. Recommendations are directly actionable.

## Official Docs (for edge cases)

- Gemini API docs: https://ai.google.dev/gemini-api/docs
- OWASP XSS prevention cheat sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- MDN `innerHTML` security note: https://developer.mozilla.org/docs/Web/API/Element/innerHTML
- MDN mixed content: https://developer.mozilla.org/docs/Web/Security/Mixed_content
- MDN `eval` warning: https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/eval