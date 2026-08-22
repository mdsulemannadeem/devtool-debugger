function securityWarnings(cookie) {
    const warnings = [];
    if (!cookie.secure) warnings.push("Secure missing");
    if (!cookie.httpOnly) warnings.push("HttpOnly missing");
    if (!cookie.sameSite) warnings.push("SameSite missing");
    return warnings;
}

function normalizeCookieSnapshot(data) {
    return {
        tabId: data.tabId,
        url: data.url || "current-page",
        timestamp: data.timestamp || Date.now(),
        cookies: (data.cookies || []).map((cookie) => ({
            name: cookie.name, value: cookie.value, domain: cookie.domain,
            path: cookie.path, secure: Boolean(cookie.secure),
            httpOnly: Boolean(cookie.httpOnly), sameSite: cookie.sameSite || null,
            session: Boolean(cookie.session), expires: cookie.expires ?? null,
            warnings: securityWarnings(cookie)
        }))
    };
}

module.exports = { securityWarnings, normalizeCookieSnapshot };
