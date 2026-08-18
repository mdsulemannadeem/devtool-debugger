export default function PerformanceCard({
    metrics
}) {

    return (
        <div className="rounded-lg border border-slate-700 bg-slate-900 p-4">

            <h2 className="mb-4 text-lg font-semibold">
                Performance
            </h2>


            <div className="grid grid-cols-3 gap-3">

                <div className="rounded bg-slate-800 p-3">
                    <div className="text-xs text-slate-400">
                        LCP
                    </div>

                    <div className="mt-1 text-xl font-bold">
                        {metrics.lcp != null
                            ? `${Math.round(metrics.lcp)} ms`
                            : "--"}
                    </div>
                </div>


                <div className="rounded bg-slate-800 p-3">
                    <div className="text-xs text-slate-400">
                        INP
                    </div>

                    <div className="mt-1 text-xl font-bold">
                        {metrics.inp != null
                            ? `${Math.round(metrics.inp)} ms`
                            : "--"}
                    </div>
                </div>


                <div className="rounded bg-slate-800 p-3">
                    <div className="text-xs text-slate-400">
                        CLS
                    </div>

                    <div className="mt-1 text-xl font-bold">
                        {metrics.cls != null
                            ? metrics.cls.toFixed(3)
                            : "--"}
                    </div>
                </div>

            </div>

        </div>
    );
}