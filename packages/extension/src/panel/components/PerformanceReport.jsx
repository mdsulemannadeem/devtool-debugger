export default function PerformanceReport({ report }) {
  if (!report) {
    return null;
  }

  const { score, issues = [], fixes = [] } = report;

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900 p-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-white">Performance Report</h2>
        <div className="rounded bg-slate-800 px-2 py-1 text-sm font-bold text-emerald-400">
          Score: {score}
        </div>
      </div>

      <div className="mt-4">
        <h3 className="mb-2 font-semibold text-red-400">Issues</h3>
        <ul className="space-y-2">
          {issues.length === 0 ? (
            <li className="rounded bg-slate-800 p-2 text-sm text-slate-300">
              No issues detected from current metrics.
            </li>
          ) : (
            issues.map((issue, index) => (
              <li
                key={index}
                className="rounded bg-slate-800 p-2 text-sm text-slate-200"
              >
                ⚠️ {issue}
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="mt-4">
        <h3 className="mb-2 font-semibold text-green-400">Fix Checklist</h3>
        <div className="space-y-2">
          {fixes.length === 0 ? (
            <div className="rounded bg-slate-800 p-2 text-sm text-slate-300">
              No actionable fixes suggested from this dataset.
            </div>
          ) : (
            fixes.map((fix, index) => (
              <label
                key={index}
                className="flex gap-2 rounded bg-slate-800 p-2 text-sm text-slate-200"
              >
                <input type="checkbox" />
                <span>{fix}</span>
              </label>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
