"use client";
import { useMemo, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { usePoles } from "@/context/SocketContext";

export default function DatabasePage() {
    const { poles } = usePoles();
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("All");

    const filtered = useMemo(() =>
        poles
            .filter((p) => filter === "All" || p.status === filter)
            .filter((p) =>
                p.pole_id.toLowerCase().includes(search.toLowerCase()) ||
                p.region.toLowerCase().includes(search.toLowerCase()) ||
                p.area.toLowerCase().includes(search.toLowerCase())
            ),
        [poles, filter, search]
    );

    return (
        <AppLayout>
            <div>
                <div className="mb-6">
                    <h1 className="text-xl font-bold text-white">🗄️ All Poles</h1>
                    <p className="text-sm text-slate-500 mt-0.5">Complete pole database — live</p>
                </div>

                {/* Controls */}
                <div className="flex gap-3 mb-4 flex-wrap">
                    <input
                        value={search} onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search pole ID, region…"
                        className="bg-dark-700 border border-dark-500 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-accent w-64"
                    />
                    {["All", "Green", "Red", "Fault"].map((s) => (
                        <button key={s} onClick={() => setFilter(s)}
                            className={`px-3 py-2 text-xs rounded-lg border transition-colors ${filter === s
                                    ? "bg-accent/20 text-accent border-accent/30"
                                    : "bg-dark-700 text-slate-400 border-dark-500 hover:text-white"
                                }`}
                        >
                            {s}
                        </button>
                    ))}
                    <span className="ml-auto text-xs text-slate-500 self-center">
                        {filtered.length} / {poles.length} poles
                    </span>
                </div>

                {/* Table */}
                <div className="rounded-xl border border-dark-500/40 overflow-hidden">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-dark-700 text-slate-400 text-xs uppercase tracking-wide">
                                <th className="text-left px-4 py-3">Pole ID</th>
                                <th className="text-left px-4 py-3">Region</th>
                                <th className="text-left px-4 py-3">Zone</th>
                                <th className="text-left px-4 py-3">Status</th>
                                <th className="text-left px-4 py-3">Voltage</th>
                                <th className="text-left px-4 py-3">Current</th>
                                <th className="text-left px-4 py-3">Assigned</th>
                                <th className="text-left px-4 py-3">Updated</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((p, i) => {
                                const isFault = p.status === "Red" || p.status === "Fault";
                                return (
                                    <tr key={p.pole_id}
                                        className={`border-t border-dark-600 transition-colors ${isFault ? "bg-red-950/10 hover:bg-red-950/20" : i % 2 === 0 ? "bg-dark-800/40 hover:bg-dark-700" : "hover:bg-dark-700"
                                            }`}
                                    >
                                        <td className="px-4 py-2.5 font-mono text-xs text-slate-200">{p.pole_id}</td>
                                        <td className="px-4 py-2.5 text-slate-400">{p.region}</td>
                                        <td className="px-4 py-2.5 text-slate-400">{p.area}</td>
                                        <td className="px-4 py-2.5">
                                            <span className={`flex items-center gap-1 w-fit px-2 py-0.5 rounded-full text-xs font-semibold ${isFault ? "bg-red-500/20 text-red-400" : "bg-green-500/20 text-green-400"
                                                }`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${isFault ? "bg-red-400 animate-pulse" : "bg-green-400"}`} />
                                                {p.status}
                                            </span>
                                        </td>
                                        <td className="px-4 py-2.5 font-mono text-xs text-slate-300">{(p.voltage ?? 0).toFixed(1)} V</td>
                                        <td className="px-4 py-2.5 font-mono text-xs text-slate-300">{((p.current ?? 0) * 100).toFixed(1)} A</td>
                                        <td className="px-4 py-2.5 text-xs text-yellow-400">{p.assigned_to || "—"}</td>
                                        <td className="px-4 py-2.5 text-xs text-slate-500">
                                            {p.last_updated ? new Date(p.last_updated).toLocaleTimeString() : "—"}
                                        </td>
                                    </tr>
                                );
                            })}
                            {filtered.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500 text-sm">No poles match your filter</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
