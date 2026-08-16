import RequestRow from "./RequestRow";

export default function RequestTable({ requests }) {

    if (requests.length === 0) {

        return (
            <div className="flex items-center justify-center h-full text-gray-400">

                No requests captured yet

            </div>
        );
    }

    return (
        <div className="h-full flex flex-col">

            {/* Header */}

            <div className="flex items-center gap-3 px-3 py-2 text-xs font-semibold text-gray-400 border-b border-slate-700">

                <span className="w-16">
                    Method
                </span>

                <span className="flex-1">
                    URL
                </span>

                <span className="w-16">
                    Status
                </span>

                <span className="w-24">
                    Time
                </span>

            </div>


            {/* Requests */}

            <div className="flex-1 overflow-auto">

                {requests.map((request, index) => (

                    <RequestRow
                        key={`${request.eventType || request.type || "event"}-${request.correlationId || index}-${index}`}
                        item={request}
                    />

                ))}

            </div>

        </div>
    );
}