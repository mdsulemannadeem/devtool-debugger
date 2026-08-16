import ReactMarkdown from "react-markdown";

export default function ErrorExplanation({
    explanation,
    streaming
}) {

    if (!explanation) {
        return null;
    }

    return (
        <div className="mt-4 rounded-lg border border-slate-700 bg-slate-950 p-4">

            <div className="mb-3 flex items-center justify-between">

                <h3 className="font-semibold">
                    AI Explanation
                </h3>

                {streaming && (
                    <span className="text-xs text-blue-400">
                        ● Generating...
                    </span>
                )}

            </div>

            <div className="prose prose-invert max-w-none text-sm">
                <ReactMarkdown>
                    {explanation}
                </ReactMarkdown>
            </div>

        </div>
    );
}