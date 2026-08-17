export default function SuggestedFixCard({
    explanation,
    streaming
}) {

    if (!explanation && !streaming) {
        return null;
    }

    return (
        <div
            className="
                mt-4
                rounded-lg
                border
                border-blue-800
                bg-slate-900
                p-4
            "
        >

            <div
                className="
                    mb-3
                    flex
                    items-center
                    justify-between
                "
            >

                <h3
                    className="
                        font-semibold
                        text-blue-400
                    "
                >
                    Suggested Fix
                </h3>

                {streaming && (
                    <span
                        className="
                            text-xs
                            text-slate-400
                        "
                    >
                        Generating...
                    </span>
                )}

            </div>

            <div
                className="
                    whitespace-pre-wrap
                    text-sm
                    text-slate-300
                "
            >
                {explanation || "Preparing analysis..."}
            </div>

        </div>
    );
}
