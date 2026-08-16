import StatusBadge from "./StatusBadge";

export default function RequestRow({ item }) {

    const isErrorEvent = item.eventType === "ERROR_EVENT" || item.type === "ERROR_EVENT";
    const displayLabel = isErrorEvent ? "ERR" : (item.method || "-");
    const displayUrl = isErrorEvent ? (item.message || item.url || "Error") : (item.url || "-");
    const displayTitle = isErrorEvent ? (item.stack || item.message || item.url || "") : (item.url || "");

    return (
        <div
            className="
                flex
                items-center
                gap-3
                px-3
                h-8
                text-sm
                border-b
                border-slate-800
            "
        >

            <span className="w-16 font-mono text-gray-400">
                {displayLabel}
            </span>

            <span
                className="flex-1 truncate"
                title={displayTitle}
            >
                {displayUrl}
            </span>

            <span className="w-16">
                {isErrorEvent ? (
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">
                        {item.count || 1}
                    </span>
                ) : (
                    <StatusBadge
                        status={item.status}
                    />
                )}
            </span>

            <span className="w-24 text-gray-500 text-xs">
                {item.timestamp
                    ? new Date(
                        item.timestamp * 1000
                    ).toLocaleTimeString()
                    : "-"
                }
            </span>

        </div>
    );
}   

