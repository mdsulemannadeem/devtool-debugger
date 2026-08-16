export function log(...args) {
    console.log("[gateway]", ...args);
}

export function logError(...args) {
    console.error("[gateway]", ...args);
}