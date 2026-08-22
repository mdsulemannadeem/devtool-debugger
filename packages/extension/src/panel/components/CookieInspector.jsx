import { useMemo, useState } from "react";

export default function CookieInspector({ cookies, onRefresh, refreshing, refreshError }) {
    const [filter, setFilter] = useState("");
    const [onlyWarnings, setOnlyWarnings] = useState(false);
    const visible = useMemo(() => cookies.filter((cookie) => {
        const term = filter.toLowerCase();
        const matches = !term || [cookie.name, cookie.domain, cookie.value].some((value) => String(value || "").toLowerCase().includes(term));
        return matches && (!onlyWarnings || cookie.warnings?.length);
    }), [cookies, filter, onlyWarnings]);

    return (
        <section className="mt-4 overflow-hidden rounded-xl border border-amber-500/20 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/20 shadow-xl shadow-black/20">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/80 px-5 py-4">
                <div><h2 className="text-base font-semibold">Cookie inspector</h2><p className="mt-1 text-xs text-slate-400">{cookies.length} cookies · <span className="text-amber-300">{cookies.filter((cookie) => cookie.warnings?.length).length} need attention</span></p></div>
                <button disabled={refreshing} onClick={onRefresh} className="rounded-md border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:cursor-wait disabled:opacity-60">{refreshing ? "Refreshing…" : "Refresh"}</button>
            </div>
            <div className="flex flex-wrap gap-2 border-b border-slate-800 px-4 py-3">
                <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter name, domain, or value" className="min-w-52 flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-xs outline-none placeholder:text-slate-600 focus:border-amber-400" />
                <button onClick={() => setOnlyWarnings((current) => !current)} className={`rounded-md px-3 py-2 text-xs font-medium ${onlyWarnings ? "bg-amber-500/20 text-amber-200" : "bg-slate-800 text-slate-400"}`}>Warnings only</button>
            </div>
            {refreshError && <p className="border-b border-red-500/20 bg-red-500/10 px-4 py-2 text-xs text-red-200">Cookie refresh failed: {refreshError}</p>}
            <div className="max-h-80 overflow-auto"><table className="w-full min-w-[700px] table-fixed text-left text-xs"><thead className="sticky top-0 bg-slate-800/95 uppercase tracking-wider text-slate-400"><tr><th className="w-[18%] px-4 py-3">Name</th><th className="w-[19%] px-3 py-3">Domain</th><th className="w-[24%] px-3 py-3">Value</th><th className="w-[16%] px-3 py-3">Flags</th><th className="w-[23%] px-3 py-3">Security</th></tr></thead><tbody>
                {visible.map((cookie) => <tr key={`${cookie.name}-${cookie.domain}-${cookie.path}`} className="border-t border-slate-800/90 hover:bg-white/[0.025]"><td className="truncate px-4 py-3 font-mono text-slate-100">{cookie.name}</td><td className="truncate px-3 py-3 text-slate-300">{cookie.domain}</td><td className="truncate px-3 py-3 font-mono text-slate-400">{cookie.value}</td><td className="px-3 py-3"><span className={cookie.secure ? "text-emerald-300" : "text-red-300"}>Secure {cookie.secure ? "✓" : "×"}</span><br /><span className={cookie.httpOnly ? "text-emerald-300" : "text-red-300"}>HttpOnly {cookie.httpOnly ? "✓" : "×"}</span><br /><span className={cookie.sameSite ? "text-emerald-300" : "text-red-300"}>SameSite {cookie.sameSite || "—"}</span></td><td className="px-3 py-3">{cookie.warnings?.length ? <div className="flex flex-wrap gap-1">{cookie.warnings.map((warning) => <span key={warning} className="rounded bg-amber-500/15 px-1.5 py-1 text-[10px] text-amber-200">{warning}</span>)}</div> : <span className="text-emerald-300">No issues</span>}</td></tr>)}
                {!visible.length && <tr><td colSpan="5" className="px-4 py-8 text-center text-slate-500">No cookies match this filter.</td></tr>}
            </tbody></table></div>
        </section>
    );
}

