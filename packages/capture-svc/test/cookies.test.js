const assert = require("assert");
const { normalizeCookieSnapshot } = require("../src/cookies");

const snapshot = normalizeCookieSnapshot({
    tabId: 7,
    cookies: [
        { name: "safe", value: "1", domain: "example.com", secure: true, httpOnly: true, sameSite: "Lax" },
        { name: "unsafe", value: "2", domain: "example.com", secure: false, httpOnly: false }
    ]
});

assert.deepStrictEqual(snapshot.cookies[0].warnings, []);
assert.deepStrictEqual(snapshot.cookies[1].warnings, ["Secure missing", "HttpOnly missing", "SameSite missing"]);
console.log("cookie normalization tests passed");
