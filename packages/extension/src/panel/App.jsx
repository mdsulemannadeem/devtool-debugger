import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

import RequestTable from "./components/RequestTable";
import ErrorExplanation from "./components/ErrorExplanation";
import SuggestedFixCard from "./components/SuggestedFixCard";
import PerformanceReport from "./components/PerformanceReport";
import StorageGrid from "./components/StorageGrid";
import CookieInspector from "./components/CookieInspector";
import ReportExport from "./components/ReportExport";

function App() {

    // --------------------------------
    // Socket
    // --------------------------------

    const socketRef = useRef(null);


    // --------------------------------
    // State
    // --------------------------------

    const [connected, setConnected] = useState(false);

    const [events, setEvents] = useState([]);

    const [explanations, setExplanations] = useState({});

    const [explaining, setExplaining] = useState({});

    const [performance, setPerformance] = useState({
        lcp: null,
        inp: null,
        cls: null
    });

    const [performanceReport, setPerformanceReport] =
        useState(null);

    const [slowElements, setSlowElements] = useState([]);
    const [paintRects, setPaintRects] = useState([]);
    const [inspectedNode, setInspectedNode] = useState(null);
    const [inspectError, setInspectError] = useState("");
    const [storage, setStorage] = useState({ localStorage: [], sessionStorage: [] });
    const [cookies, setCookies] = useState([]);
    const [refreshingCookies, setRefreshingCookies] = useState(false);
    const [cookieRefreshError, setCookieRefreshError] = useState("");


    // ====================================
    // Socket.IO connection
    // ====================================

    useEffect(() => {

        console.log(
            "Connecting to gateway..."
        );

        const socket = io(
            "http://localhost:8083",
            {
                transports: ["websocket"]
            }
        );

        socketRef.current = socket;


        // --------------------------------
        // Connected
        // --------------------------------

        socket.on("connect", () => {

            console.log(
                "Connected to gateway:",
                socket.id
            );

            setConnected(true);
        });


        // --------------------------------
        // ALL SOCKET EVENTS
        // --------------------------------

        socket.onAny(
            (eventName, data) => {

                console.log(
                    "🔥 SOCKET EVENT:",
                    eventName,
                    data
                );
            }
        );


        // --------------------------------
        // Connection error
        // --------------------------------

        socket.on(
            "connect_error",
            (error) => {

                console.error(
                    "❌ Gateway connection error:",
                    error.message
                );

                setConnected(false);
            }
        );


        // --------------------------------
        // Disconnected
        // --------------------------------

        socket.on(
            "disconnect",
            (reason) => {

                console.log(
                    "Disconnected from gateway:",
                    reason
                );

                setConnected(false);
            }
        );


        // ====================================
        // NETWORK / ERROR EVENTS
        // ====================================

        const handleIncomingEvent = (data) => {

            console.log(
                "📡 Event received:",
                data
            );

            setEvents(
                (previousEvents) => [
                    data,
                    ...previousEvents
                ]
            );
        };


        socket.on(
            "NETWORK_EVENT",
            handleIncomingEvent
        );

        socket.on(
            "ERROR_EVENT",
            handleIncomingEvent
        );

        socket.on(
            "FAILED_REQUEST",
            handleIncomingEvent
        );


        // ====================================
        // AI EXPLANATION START
        // ====================================

        socket.on(
            "AI_EXPLANATION_START",
            (data) => {

                console.log(
                    "🤖 AI explanation started:",
                    data
                );

                setExplanations(
                    (previous) => ({
                        ...previous,
                        [data.errorId]: ""
                    })
                );

                setExplaining(
                    (previous) => ({
                        ...previous,
                        [data.errorId]: true
                    })
                );
            }
        );


        // ====================================
        // AI STREAMING CHUNK
        // ====================================

        socket.on(
            "AI_EXPLANATION_CHUNK",
            (data) => {

                console.log(
                    "🤖 AI chunk:",
                    data.chunk
                );

                setExplanations(
                    (previous) => ({
                        ...previous,

                        [data.errorId]:
                            (
                                previous[data.errorId] ||
                                ""
                            ) + data.chunk
                    })
                );
            }
        );


        // ====================================
        // AI DONE
        // ====================================

        socket.on(
            "AI_EXPLANATION_DONE",
            (data) => {

                console.log(
                    "🤖 AI explanation completed:",
                    data
                );

                setExplaining(
                    (previous) => ({
                        ...previous,
                        [data.errorId]: false
                    })
                );
            }
        );


        // ====================================
        // AI ERROR
        // ====================================

        socket.on(
            "AI_EXPLANATION_ERROR",
            (data) => {

                console.error(
                    "❌ AI explanation failed:",
                    data
                );

                setExplaining(
                    (previous) => ({
                        ...previous,
                        [data.errorId]: false
                    })
                );
            }
        );


        // ====================================
        // PERFORMANCE EVENT
        // ====================================

        socket.on(
            "PERFORMANCE_EVENT",
            (data) => {

                console.log(
                    "📊 Performance event:",
                    data
                );

                const metrics =
                    data.data?.metrics ||
                    data.metrics ||
                    {};

                setPerformance(metrics);
            }
        );

        socket.on("DOM_EVENT", (event) => {
            const data = event.data || event;
            if (event.eventType === "DOM_SLOW_ELEMENTS") {
                setSlowElements(data.elements || []);
            } else if (event.eventType === "DOM_PAINT_RECTS") {
                setPaintRects(data.rects || []);
            } else if (event.eventType === "DOM_INSPECTED") {
                setInspectedNode(data.node || null);
                setInspectError("");
            } else if (event.eventType === "DOM_DEBUGGER_ERROR") {
                setInspectError(data.message || "Debugger is unavailable.");
            }
        });

        socket.on("STORAGE_EVENT", (event) => {
            const data = event.data || event;
            const area = data.storageArea;
            if (area !== "localStorage" && area !== "sessionStorage") return;
            setStorage((current) => {
                const entries = current[area] || [];
                if (data.operation === "snapshot") {
                    return { ...current, [area]: data.entries || [] };
                }
                if (data.operation === "clear") return { ...current, [area]: [] };
                if (data.operation === "remove") {
                    return { ...current, [area]: entries.filter((entry) => entry.key !== data.key) };
                }
                if (data.operation === "set") {
                    const exists = entries.some((entry) => entry.key === data.key);
                    const next = entries.map((entry) => entry.key === data.key ? { key: data.key, value: data.value } : entry);
                    return { ...current, [area]: exists ? next : [...next, { key: data.key, value: data.value }] };
                }
                return current;
            });
        });

        socket.on("COOKIE_SNAPSHOT", (event) => {
            setCookies(event.data?.cookies || event.cookies || []);
            setRefreshingCookies(false);
        });


        // ====================================
        // AI PERFORMANCE REPORT
        // ====================================

        socket.on(
            "AI_PERFORMANCE_REPORT",
            (data) => {

                console.log(
                    "🤖📊 AI performance report:",
                    data
                );

                const report =
                    data.data?.report ||
                    data.report ||
                    null;

                if (!report) {

                    console.warn(
                        "⚠️ AI performance report is empty:",
                        data
                    );

                    return;
                }

                setPerformanceReport(
                    report
                );
            }
        );


        // ====================================
        // Cleanup
        // ====================================

        return () => {

            console.log(
                "Cleaning up gateway socket"
            );

            socket.disconnect();

            socketRef.current = null;
        };

    }, []);

    function startInspecting() {
        setInspectError("");
        if (!chrome?.runtime?.sendMessage || !chrome?.devtools?.inspectedWindow) {
            setInspectError("Click-to-inspect is only available from the DevTools panel.");
            return;
        }
        chrome.runtime.sendMessage(
            { type: "START_DOM_INSPECT", tabId: chrome.devtools.inspectedWindow.tabId },
            (response) => {
                if (chrome.runtime.lastError || !response?.ok) {
                    setInspectError(response?.error || chrome.runtime.lastError?.message || "Could not start inspection.");
                }
            }
        );
    }

    function updateStorage({ storageArea, previousKey, key, value }) {
        if (!chrome?.runtime?.sendMessage || !chrome?.devtools?.inspectedWindow) return;
        chrome.runtime.sendMessage({ type: "UPDATE_STORAGE", tabId: chrome.devtools.inspectedWindow.tabId, storageArea, previousKey, key, value }, (response) => {
            if (chrome.runtime.lastError || !response?.ok) {
                setInspectError(response?.error || chrome.runtime.lastError?.message || "Could not update storage.");
            }
        });
    }

    function deleteStorage(storageArea, key) {
        if (!chrome?.runtime?.sendMessage || !chrome?.devtools?.inspectedWindow) return;
        chrome.runtime.sendMessage({ type: "DELETE_STORAGE", tabId: chrome.devtools.inspectedWindow.tabId, storageArea, key }, (response) => {
            if (chrome.runtime.lastError || !response?.ok) {
                setInspectError(response?.error || chrome.runtime.lastError?.message || "Could not delete storage entry.");
            }
        });
    }

    function refreshCookies() {
        if (!chrome?.runtime?.sendMessage || !chrome?.devtools?.inspectedWindow) return;
        setRefreshingCookies(true);
        setCookieRefreshError("");
        chrome.runtime.sendMessage({ type: "REFRESH_COOKIES", tabId: chrome.devtools.inspectedWindow.tabId }, (response) => {
            if (chrome.runtime.lastError || !response?.ok) {
                setCookieRefreshError(response?.error || chrome.runtime.lastError?.message || "Could not refresh cookies.");
                setRefreshingCookies(false);
            }
        });
    }


    // ====================================
    // Explain Error
    // ====================================

    function explainError(event) {

        console.log(
            "🔥 EXPLAIN BUTTON CLICKED"
        );

        const socket =
            socketRef.current;


        if (!socket) {

            console.error(
                "❌ Socket is not available"
            );

            return;
        }


        if (!socket.connected) {

            console.error(
                "❌ Socket is not connected"
            );

            return;
        }


        const errorId =
            event.correlationId ||
            event.data?.groupKey;


        if (!errorId) {

            console.error(
                "❌ No error ID found:",
                event
            );

            return;
        }


        if (explaining[errorId]) {

            console.log(
                "Already explaining:",
                errorId
            );

            return;
        }


        setExplaining(
            (previous) => ({
                ...previous,
                [errorId]: true
            })
        );


        setExplanations(
            (previous) => ({
                ...previous,
                [errorId]: ""
            })
        );


        console.log(
            "📤 Sending EXPLAIN_ERROR:",
            {
                errorId,
                error:
                    event.data ||
                    event
            }
        );


        socket.emit(
            "EXPLAIN_ERROR",
            {
                errorId,

                error:
                    event.data ||
                    event
            }
        );
    }


    // ====================================
    // Explain Failed Request
    // ====================================

    function explainFailedRequest(event) {

        const socket =
            socketRef.current;


        if (
            !socket ||
            !socket.connected
        ) {

            console.error(
                "❌ Socket is not connected"
            );

            return;
        }


        const errorId =
            event.correlationId;


        if (!errorId) {

            console.error(
                "❌ No failed request ID found:",
                event
            );

            return;
        }


        if (explaining[errorId]) {
            return;
        }


        setExplaining(
            (previous) => ({
                ...previous,
                [errorId]: true
            })
        );


        setExplanations(
            (previous) => ({
                ...previous,
                [errorId]: ""
            })
        );


        socket.emit(
            "EXPLAIN_FAILED_REQUEST",
            {
                errorId,

                failedRequest:
                    event.data ||
                    {
                        url:
                            event.url,

                        method:
                            event.method,

                        status:
                            event.status,

                        statusText:
                            event.statusText,

                        requestHeaders:
                            event.requestHeaders,

                        responseHeaders:
                            event.responseHeaders,

                        responseBody:
                            event.responseBody,

                        errorText:
                            event.errorText,

                        blockedReason:
                            event.blockedReason,

                        canceled:
                            event.canceled,

                        timestamp:
                            event.timestamp
                    }
            }
        );
    }


    // ====================================
    // UI
    // ====================================

    return (

        <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-slate-950 text-white">

            {/* ================================= */}
            {/* HEADER */}
            {/* ================================= */}

                <div
                className="
                    flex
                    items-center
                    justify-between
                    border-b
                    border-slate-700/80
                    bg-slate-950/70
                    backdrop-blur
                    px-4
                    py-3
                "
                >

                <div>
                    <h1 className="text-xl font-bold tracking-tight">DevTools Debugger</h1>
                    <p className="mt-0.5 text-xs text-slate-500">Inspect, edit, and diagnose in one place</p>
                </div>


                {connected ? (

                    <span className="text-sm text-green-400">
                        ● Connected
                    </span>

                ) : (

                    <span className="text-sm text-red-400">
                        ● Disconnected
                    </span>

                )}

                </div>

                <div className="p-4 pb-0">
                    <StorageGrid storage={storage} onUpdate={updateStorage} onDelete={deleteStorage} />
                    <CookieInspector cookies={cookies} onRefresh={refreshCookies} refreshing={refreshingCookies} refreshError={cookieRefreshError} />
                    <ReportExport />
                </div>

                <section className="mb-4 rounded-lg border border-slate-700 bg-slate-900 p-4">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-semibold">DOM inspector</h2>
                            <p className="text-xs text-slate-400">Select an element on the page to inspect it.</p>
                        </div>
                        <button
                            onClick={startInspecting}
                            className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium hover:bg-blue-500"
                        >
                            Inspect element
                        </button>
                    </div>
                    {inspectError && <p className="mt-3 text-sm text-amber-300">{inspectError}</p>}
                    {inspectedNode && (
                        <p className="mt-3 text-sm text-slate-200">
                            Selected: <span className="font-mono">{inspectedNode.nodeName?.toLowerCase()}</span>
                            {inspectedNode.rect && ` — ${Math.round(inspectedNode.rect.width)} × ${Math.round(inspectedNode.rect.height)} at ${Math.round(inspectedNode.rect.x)}, ${Math.round(inspectedNode.rect.y)}`}
                        </p>
                    )}
                    {slowElements.length > 0 && (
                        <div className="mt-3 text-sm text-amber-200">
                            <span className="font-semibold">Slow element{slowElements.length > 1 ? "s" : ""}:</span>{" "}
                            {slowElements.map((element) => element.selector || element.name).join(", ")}
                        </div>
                    )}
                    {paintRects.length > 0 && (
                        <p className="mt-2 text-xs text-slate-400">
                            Paint invalidations: {paintRects.length}. Latest: {Math.round(paintRects.at(-1).width)} × {Math.round(paintRects.at(-1).height)} at {Math.round(paintRects.at(-1).x)}, {Math.round(paintRects.at(-1).y)}.
                        </p>
                    )}
                </section>


            {/* ================================= */}
            {/* CONTENT */}
            {/* ================================= */}

            <div
                className="
                    h-[calc(100vh-60px)]
                    overflow-auto
                    p-4
                "
            >

                {/* ================================= */}
                {/* PERFORMANCE METRICS */}
                {/* ================================= */}

                {(performance.lcp !== null ||
                    performance.inp !== null ||
                    performance.cls !== null) && (

                    <div
                        className="
                            mb-4
                            rounded-lg
                            border
                            border-slate-700
                            bg-slate-900
                            p-4
                        "
                    >

                        <h2 className="mb-3 text-lg font-semibold">
                            Performance
                        </h2>


                        <div className="grid grid-cols-3 gap-3">

                            <div className="rounded bg-slate-800 p-3">

                                <div className="text-xs text-slate-400">
                                    LCP
                                </div>

                                <div className="mt-1 text-lg font-semibold">
                                    {performance.lcp ?? "—"} ms
                                </div>

                            </div>


                            <div className="rounded bg-slate-800 p-3">

                                <div className="text-xs text-slate-400">
                                    INP
                                </div>

                                <div className="mt-1 text-lg font-semibold">
                                    {performance.inp ?? "—"} ms
                                </div>

                            </div>


                            <div className="rounded bg-slate-800 p-3">

                                <div className="text-xs text-slate-400">
                                    CLS
                                </div>

                                <div className="mt-1 text-lg font-semibold">
                                    {performance.cls ?? "—"}
                                </div>

                            </div>

                        </div>

                    </div>
                )}


                {/* ================================= */}
                {/* AI PERFORMANCE REPORT */}
                {/* ================================= */}

                {performanceReport && (

                    <div className="mb-4">

                        <PerformanceReport
                            report={
                                performanceReport
                            }
                        />

                    </div>
                )}


                {/* ================================= */}
                {/* EMPTY STATE */}
                {/* ================================= */}

                {events.length === 0 ? (

                    <div
                        className="
                            flex
                            min-h-[300px]
                            items-center
                            justify-center
                            text-slate-400
                        "
                    >

                        <div className="text-center">

                            <div className="text-4xl">
                                📡
                            </div>

                            <h2
                                className="
                                    mt-4
                                    text-lg
                                    font-semibold
                                    text-white
                                "
                            >
                                No network or error events yet
                            </h2>

                            <p
                                className="
                                    mt-2
                                    text-sm
                                    text-slate-500
                                "
                            >
                                Start debugging a webpage
                                to capture events.
                            </p>

                        </div>

                    </div>

                ) : (

                    /* ================================= */
                    /* EVENTS */
                    /* ================================= */

                    <div className="space-y-4">

                        {events.map(
                            (event, index) => {

                                const errorId =
                                    event.correlationId ||
                                    event.data?.groupKey;

                                const isError =
                                    event.eventType ===
                                    "ERROR_EVENT";

                                const isFailedRequest =
                                    event.eventType ===
                                    "FAILED_REQUEST";


                                return (

                                    <div
                                        key={`
                                            ${errorId || "event"}
                                            -
                                            ${index}
                                        `}
                                        className="
                                            rounded-lg
                                            border
                                            border-slate-700
                                            bg-slate-900
                                            p-4
                                        "
                                    >

                                        {/* EVENT HEADER */}

                                        <div
                                            className="
                                                flex
                                                items-center
                                                justify-between
                                            "
                                        >

                                            <div>

                                                <span className="font-semibold">
                                                    {
                                                        event.eventType ||
                                                        event.type
                                                    }
                                                </span>

                                            </div>


                                            {errorId && (

                                                <span
                                                    className="
                                                        text-xs
                                                        text-slate-500
                                                    "
                                                >
                                                    {errorId}
                                                </span>

                                            )}

                                        </div>


                                        {/* ERROR */}

                                        {isError && (

                                            <div className="mt-3">

                                                <div
                                                    className="
                                                        text-sm
                                                        text-slate-300
                                                    "
                                                >

                                                    {
                                                        event.data?.message ||
                                                        event.message ||
                                                        "Unknown error"
                                                    }

                                                </div>


                                                <button
                                                    onClick={() =>
                                                        explainError(event)
                                                    }
                                                    disabled={
                                                        explaining[errorId]
                                                    }
                                                    className="
                                                        mt-3
                                                        rounded
                                                        bg-blue-600
                                                        px-3
                                                        py-1.5
                                                        text-xs
                                                        font-medium
                                                        hover:bg-blue-500
                                                        disabled:cursor-not-allowed
                                                        disabled:opacity-50
                                                    "
                                                >

                                                    {
                                                        explaining[errorId]
                                                            ? "Explaining..."
                                                            : "Explain"
                                                    }

                                                </button>


                                                <ErrorExplanation
                                                    explanation={
                                                        explanations[
                                                            errorId
                                                        ]
                                                    }
                                                    streaming={
                                                        explaining[
                                                            errorId
                                                        ]
                                                    }
                                                />

                                            </div>

                                        )}


                                        {/* FAILED REQUEST */}

                                        {isFailedRequest && (

                                            <div className="mt-3">

                                                <div
                                                    className="
                                                        text-sm
                                                        text-slate-300
                                                    "
                                                >

                                                    {
                                                        event.data?.status
                                                            ? `HTTP ${event.data.status}`
                                                            : event.status
                                                                ? `HTTP ${event.status}`
                                                                : "Network request failed"
                                                    }

                                                </div>


                                                <button
                                                    onClick={() =>
                                                        explainFailedRequest(
                                                            event
                                                        )
                                                    }
                                                    disabled={
                                                        explaining[errorId]
                                                    }
                                                    className="
                                                        mt-3
                                                        rounded
                                                        bg-blue-600
                                                        px-3
                                                        py-1.5
                                                        text-xs
                                                        font-medium
                                                        hover:bg-blue-500
                                                        disabled:cursor-not-allowed
                                                        disabled:opacity-50
                                                    "
                                                >

                                                    {
                                                        explaining[errorId]
                                                            ? "Explaining..."
                                                            : "Explain Failure"
                                                    }

                                                </button>


                                                <SuggestedFixCard
                                                    explanation={
                                                        explanations[
                                                            errorId
                                                        ]
                                                    }
                                                    streaming={
                                                        explaining[
                                                            errorId
                                                        ]
                                                    }
                                                />

                                            </div>

                                        )}

                                    </div>

                                );
                            }
                        )}

                    </div>

                )}

            </div>

        </div>
    );
}

export default App;
