import { useEffect, useState } from "react";

const areas = ["localStorage", "sessionStorage"];

export default function StorageGrid({ storage, onUpdate, onDelete }) {
    const [area, setArea] = useState("localStorage");
    const [drafts, setDrafts] = useState({});
    const [newEntry, setNewEntry] = useState({ key: "", value: "" });
    const entries = storage[area] || [];

    useEffect(() => {
        setDrafts(Object.fromEntries(entries.map(({ key, value }) => [key, { key, value }])));
    }, [area, entries]);

    function updateDraft(originalKey, field, value) {
        setDrafts((current) => ({ ...current, [originalKey]: { ...(current[originalKey] || {}), [field]: value } }));
    }

    function applyEntry(originalKey) {
        const draft = drafts[originalKey];
        const key = draft?.key?.trim();
        if (key) onUpdate({ storageArea: area, previousKey: originalKey, key, value: draft.value ?? "" });
    }

    function addEntry() {
        const key = newEntry.key.trim();
        if (!key) return;
        onUpdate({ storageArea: area, previousKey: null, key, value: newEntry.value });
        setNewEntry({ key: "", value: "" });
    }

    return (
        <section className="overflow-hidden rounded-xl border border-slate-700/80 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950/40 shadow-xl shadow-black/20">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/80 bg-slate-900/70 px-5 py-4">
                <div>
                    <div className="flex items-center gap-2"><span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-500/15 text-sm text-blue-300">▣</span><h2 className="text-base font-semibold tracking-tight">Web storage</h2></div>
                    <p className="mt-1 text-xs text-slate-400"><span className="mr-1 text-emerald-400">●</span>Live sync · {entries.length} {entries.length === 1 ? "entry" : "entries"}</p>
                </div>
                <div className="flex rounded-lg border border-slate-700 bg-slate-950/60 p-1 text-xs font-medium">
                    {areas.map((name) => <button key={name} onClick={() => setArea(name)} className={`rounded-md px-3 py-1.5 transition ${area === name ? "bg-blue-600 text-white shadow" : "text-slate-400 hover:text-slate-100"}`}>{name === "localStorage" ? "Local storage" : "Session storage"}</button>)}
                </div>
            </div>
            <div className="max-h-72 overflow-auto">
                <table className="w-full table-fixed border-collapse text-left text-sm">
                    <thead className="sticky top-0 z-10 bg-slate-800/95 text-[11px] uppercase tracking-wider text-slate-400 backdrop-blur"><tr><th className="w-[31%] px-4 py-3 font-medium">Key</th><th className="w-[43%] px-3 py-3 font-medium">Value</th><th className="w-[26%] px-3 py-3 text-right font-medium">Actions</th></tr></thead>
                    <tbody>
                        {entries.map(({ key, value }) => {
                            const draft = drafts[key] || { key, value };
                            const changed = draft.key !== key || draft.value !== value;
                            return <tr key={key} className="border-t border-slate-800/90 transition hover:bg-white/[0.025]">
                                <td className="px-3 py-2"><input className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 font-mono text-xs outline-none focus:border-blue-500/70 focus:bg-slate-800" value={draft.key} onChange={(event) => updateDraft(key, "key", event.target.value)} /></td>
                                <td className="px-3 py-2"><input className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-blue-500/70 focus:bg-slate-800" value={draft.value} onChange={(event) => updateDraft(key, "value", event.target.value)} onKeyDown={(event) => event.key === "Enter" && applyEntry(key)} /></td>
                                <td className="whitespace-nowrap px-3 py-2 text-right"><button disabled={!changed || !draft.key.trim()} onClick={() => applyEntry(key)} className="rounded-md bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-35">Apply</button><button className="ml-1.5 rounded-md px-2 py-1.5 text-xs text-slate-400 transition hover:bg-red-500/10 hover:text-red-300" onClick={() => onDelete(area, key)}>Delete</button></td>
                            </tr>;
                        })}
                        {!entries.length && <tr><td colSpan="3" className="px-4 py-8 text-center text-sm text-slate-500">No entries in this storage area yet.</td></tr>}
                    </tbody>
                </table>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] gap-2 border-t border-slate-700/80 bg-slate-950/35 px-4 py-3">
                <input className="min-w-0 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs outline-none placeholder:text-slate-600 focus:border-blue-500" value={newEntry.key} placeholder="New key" onChange={(event) => setNewEntry((current) => ({ ...current, key: event.target.value }))} />
                <input className="min-w-0 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs outline-none placeholder:text-slate-600 focus:border-blue-500" value={newEntry.value} placeholder="Value" onChange={(event) => setNewEntry((current) => ({ ...current, value: event.target.value }))} onKeyDown={(event) => event.key === "Enter" && addEntry()} />
                <button onClick={addEntry} disabled={!newEntry.key.trim()} className="rounded-md border border-blue-400/30 bg-blue-500/15 px-3 py-2 text-xs font-semibold text-blue-200 transition hover:bg-blue-500/25 disabled:cursor-not-allowed disabled:opacity-35">Add entry</button>
            </div>
        </section>
    );
}
