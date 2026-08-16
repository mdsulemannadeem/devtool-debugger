import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

import RequestTable from "./components/RequestTable";
import ErrorExplanation from "./components/ErrorExplanation";

function App() {

    const socketRef = useRef(null);

    const [connected, setConnected] =
        useState(false);

    const [events, setEvents] =
        useState([]);

    const [explanations, setExplanations] =
        useState({});

    const [explaining, setExplaining] =
        useState({});
     

    useEffect(() => {

        const socket =
            io("http://localhost:8083");

        socketRef.current = socket;

           function explainError(event) {

    console.log(
        "🔥 EXPLAIN BUTTON CLICKED",
        event
    );

    const socket =
        socketRef.current;

    console.log(
        "🔥 SOCKET:",
        socket
    );

    if (!socket) {
        console.error(
            "Socket is not available"
        );
        return;
    }

    const errorId =
        event.correlationId ||
        event.data?.groupKey;

    console.log(
        "🔥 ERROR ID:",
        errorId
    );

    if (!errorId) {

        console.error(
            "❌ No errorId found",
            event
        );

        return;
    }

    socket.emit(
        "EXPLAIN_ERROR",
        {
            errorId,
            error: event.data || event
        }
    );

    console.log(
        "🔥 EXPLAIN_ERROR SENT"
    );
}

        // --------------------------------
        // Gateway connected
        // --------------------------------

        socket.on("connect", () => {

            console.log(
                "Connected to gateway:",
                socket.id
            );

            setConnected(true);
        });

        // --------------------------------
        // Gateway disconnected
        // --------------------------------

        socket.on("disconnect", () => {

            console.log(
                "Disconnected from gateway"
            );

            setConnected(false);
        });

        // --------------------------------
        // Network / error events
        // --------------------------------

        const handleIncomingEvent =
            (data) => {

                console.log(
                    "Event received:",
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

        // --------------------------------
        // AI explanation started
        // --------------------------------

        socket.on(
            "AI_EXPLANATION_START",
            (data) => {

                console.log(
                    "AI explanation started:",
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

        // --------------------------------
        // AI streaming chunk
        // --------------------------------

        socket.on(
            "AI_EXPLANATION_CHUNK",
            (data) => {

                console.log(
                    "AI chunk:",
                    data.chunk
                );

                setExplanations(
                    (previous) => ({
                        ...previous,

                        [data.errorId]:
                            (previous[data.errorId] || "") +
                            data.chunk
                    })
                );
            }
        );

        // --------------------------------
        // AI completed
        // --------------------------------

        socket.on(
            "AI_EXPLANATION_DONE",
            (data) => {

                console.log(
                    "AI explanation completed:",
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

        // --------------------------------
        // AI error
        // --------------------------------

        socket.on(
            "AI_EXPLANATION_ERROR",
            (data) => {

                console.error(
                    "AI explanation failed:",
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

        // --------------------------------
        // Cleanup
        // --------------------------------

        return () => {

            socket.disconnect();

            socketRef.current = null;
        };

    }, []);

    // ====================================
    // Explain error
    // ====================================

    function explainError(event) {

        const socket =
            socketRef.current;

        if (!socket) {

            console.error(
                "Socket is not connected"
            );

            return;
        }

        const errorId =
            event.correlationId ||
            event.data?.groupKey;

        if (!errorId) {

            console.error(
                "No error ID found:",
                event
            );

            return;
        }

        console.log(
            "Requesting AI explanation:",
            errorId
        );

        socket.emit(
            "EXPLAIN_ERROR",
            {
                errorId: errorId,
                error: event.data || event
            }
        );
    }

    return (
        <div className="h-screen bg-slate-950 text-white">

            {/* Header */}

            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">

                <h1 className="text-xl font-bold">
                    DevTools Debugger
                </h1>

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

            {/* Events */}

            <div className="h-[calc(100vh-60px)] overflow-auto p-4">

                {events.length === 0 ? (

                    <div className="flex h-full items-center justify-center text-slate-400">

                        No network or error events yet.

                    </div>

                ) : (

                    <div className="space-y-4">

                        {events.map(
                            (event, index) => {

                                const errorId =
                                    event.correlationId ||
                                    event.data?.groupKey;

                                const isError =
                                    event.eventType ===
                                    "ERROR_EVENT";

                                return (
                                    <div
                                        key={`${errorId || "event"}-${index}`}
                                        className="rounded-lg border border-slate-700 bg-slate-900 p-4"
                                    >

                                        <div className="flex items-center justify-between">

                                            <div>

                                                <span className="font-semibold">

                                                    {event.eventType ||
                                                        event.type}

                                                </span>

                                            </div>

                                            {errorId && (
                                                <span className="text-xs text-slate-500">
                                                    {errorId}
                                                </span>
                                            )}

                                        </div>

                                        {/* Error details */}

                                        {isError && (

                                            <div className="mt-3">

                                                <div className="text-sm text-slate-300">

                                                    {event.data?.message ||
                                                        event.message ||
                                                        "Unknown error"}

                                                </div>

                                                <button
                                                    onClick={() =>
                                                        explainError(
                                                            event
                                                        )
                                                    }
                                                    disabled={
                                                        explaining[
                                                            errorId
                                                        ]
                                                    }
                                                    className="mt-3 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                                                >

                                                    {explaining[
                                                        errorId
                                                    ]
                                                        ? "Explaining..."
                                                        : "Explain"}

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