"use client";
import { useMemo, useState, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import { usePoles, Pole } from "@/context/SocketContext";

/* ── helpers ──────────────────────────────────────────────────────────────── */
function fmt(n: number | undefined, dec = 1) { return (n ?? 0).toFixed(dec); }
function timeAgo(iso: string | null) {
    if (!iso) return "—";
    const d = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (d < 60) return `${d}s ago`;
    if (d < 3600) return `${Math.floor(d / 60)}m ago`;
    return `${Math.floor(d / 3600)}h ago`;
}
function isFault(s: string) { return s === "Red" || s === "Fault"; }

/* ── breadcrumb ───────────────────────────────────────────────────────────── */
type Crumb = { label: string; action: () => void };
function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
    return (
        <nav className="flex items-center gap-1 text-sm flex-wrap">
            {crumbs.map((c, i) => (
                <span key={i} className="flex items-center gap-1">
                    {i > 0 && <span className="text-slate-600">/</span>}
                    <button
                        onClick={c.action}
                        className={`px-2 py-0.5 rounded-md transition-colors ${i === crumbs.length - 1
                            ? "text-slate-200 font-semibold cursor-default"
                            : "text-slate-400 hover:text-white hover:bg-dark-600"}`}
                    >
                        {c.label}
                    </button>
                </span>
            ))}
        </nav>
    );
}

/* ── folder card ──────────────────────────────────────────────────────────── */
function FolderCard({ name, count, hasFault, onClick }: { name: string; count: number; hasFault: boolean; onClick: () => void }) {
    return (
        <button onClick={onClick}
            className={`group flex flex-col items-center gap-2 p-5 rounded-2xl border transition-all hover:scale-105 active:scale-100 cursor-pointer
                ${hasFault ? "border-red-500/40 bg-red-500/5 hover:bg-red-500/10" : "border-dark-500/40 bg-dark-700 hover:border-slate-500/50 hover:bg-dark-600"}`}>
            <div className="relative">
                <svg viewBox="0 0 80 64" className="w-16 h-12" fill="none">
                    <rect x="0" y="10" width="80" height="54" rx="8" fill={hasFault ? "#3f1515" : "#1e2433"} />
                    <rect x="0" y="10" width="80" height="54" rx="8" stroke={hasFault ? "#ef4444" : "#334155"} strokeWidth="1.5" />
                    <path d="M0 20 Q0 10 8 10 H28 L36 18 H72 Q80 18 80 26 V20Z" fill={hasFault ? "#5c2020" : "#273044"} />
                    <path d="M0 20 Q0 10 8 10 H28 L36 18 H72 Q80 18 80 26 V20Z" stroke={hasFault ? "#ef4444" : "#334155"} strokeWidth="1" />
                </svg>
                {hasFault && <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500 animate-pulse border-2 border-dark-800" />}
            </div>
            <div className="text-center">
                <p className="text-sm font-semibold text-slate-200 group-hover:text-white truncate max-w-[7rem]">{name}</p>
                <p className="text-xs text-slate-500 mt-0.5">{count} item{count !== 1 ? "s" : ""}</p>
            </div>
        </button>
    );
}

/* ── live data card for a pole ────────────────────────────────────────────── */
function LivePoleCard({ pole, tick }: { pole: Pole; tick: number }) {
    const fault = isFault(pole.status);
    // subtle flash on each tick to indicate refresh
    const [flash, setFlash] = useState(false);
    useEffect(() => {
        setFlash(true);
        const t = setTimeout(() => setFlash(false), 600);
        return () => clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tick]);

    return (
        <div className={`rounded-2xl border p-4 transition-all duration-500
            ${flash ? "ring-1 ring-accent/30" : ""}
            ${fault ? "border-red-500/40 bg-red-500/5 shadow-lg shadow-red-500/10" : "border-dark-500/40 bg-dark-700"}`}>

            {/* header */}
            <div className="flex items-start justify-between mb-3">
                <div>
                    <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${fault ? "bg-red-400 animate-pulse" : "bg-green-400"}`} />
                        <h3 className="font-mono font-bold text-slate-100 text-sm">{pole.pole_id}</h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 ml-4.5">{pole.region} › {pole.area}</p>
                </div>
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0
                    ${fault ? "bg-red-500/20 text-red-400 border border-red-500/30" : "bg-green-500/20 text-green-400 border border-green-500/30"}`}>
                    {pole.status}
                </span>
            </div>

            {/* metrics 2×3 grid */}
            <div className="grid grid-cols-3 gap-1.5 mb-3">
                {[
                    { label: "Voltage", val: `${fmt(pole.voltage, 1)} V`, alert: fault },
                    { label: "Current", val: `${fmt((pole.current ?? 0) * 100, 2)} A`, alert: fault },
                    { label: "Power", val: `${fmt(pole.power, 2)} kW`, alert: fault },
                    { label: "Frequency", val: `${fmt(pole.frequency, 2)} Hz`, alert: false },
                    { label: "Pwr Factor", val: `${fmt(pole.pf, 3)}`, alert: false },
                    { label: "Updated", val: timeAgo(pole.last_updated), alert: false },
                ].map(({ label, val, alert }) => (
                    <div key={label} className="bg-dark-800 rounded-lg px-2 py-1.5 border border-dark-600/30">
                        <p className="text-[9px] uppercase tracking-wider text-slate-500 mb-0.5">{label}</p>
                        <p className={`font-mono font-semibold text-[11px] leading-tight ${alert ? "text-red-400" : "text-slate-100"}`}>{val}</p>
                    </div>
                ))}
            </div>

            {/* GPS if available */}
            {pole.lat != null && (
                <div className="bg-dark-800 rounded-lg px-2 py-1.5 border border-dark-600/30 mb-2">
                    <p className="text-[9px] uppercase tracking-wider text-slate-500 mb-0.5">GPS</p>
                    <p className="font-mono text-[11px] text-slate-300">{pole.lat.toFixed(4)}, {pole.lon?.toFixed(4)}</p>
                </div>
            )}

            {/* assignment */}
            <div className="border-t border-dark-600/30 pt-2 flex items-center justify-between gap-2">
                <p className="text-[11px] text-slate-400">
                    {pole.assigned_to
                        ? <span className="text-yellow-400">👷 {pole.assigned_to}</span>
                        : <span className="text-slate-600 italic">Unassigned</span>}
                </p>
                {pole.assigned_at && (
                    <p className="text-[10px] text-slate-600">{timeAgo(pole.assigned_at)}</p>
                )}
            </div>
        </div>
    );
}

/* ── live header strip ────────────────────────────────────────────────────── */
function LiveStrip({ countdown }: { countdown: number }) {
    return (
        <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span>Live · refreshing in <span className="text-slate-300 font-mono">{countdown}s</span></span>
        </div>
    );
}

/* ── main ─────────────────────────────────────────────────────────────────── */
export default function ExplorePage() {
    const { poles } = usePoles();
    const [region, setRegion] = useState<string | null>(null);
    const [zone, setZone] = useState<string | null>(null);

    /* 5-second tick for live card flash */
    const [tick, setTick] = useState(0);
    const [countdown, setCountdown] = useState(5);
    useEffect(() => {
        const cd = setInterval(() => {
            setCountdown((c) => {
                if (c <= 1) { setTick((t) => t + 1); return 5; }
                return c - 1;
            });
        }, 1000);
        return () => clearInterval(cd);
    }, []);

    /* tree */
    const tree = useMemo(() => {
        const t = new Map<string, Map<string, Pole[]>>();
        for (const p of poles) {
            if (!t.has(p.region)) t.set(p.region, new Map());
            const z = t.get(p.region)!;
            if (!z.has(p.area)) z.set(p.area, []);
            z.get(p.area)!.push(p);
        }
        return t;
    }, [poles]);

    const view = zone && region ? "zone" : region ? "region" : "root";

    const crumbs: Crumb[] = [
        { label: "🗺️ All Regions", action: () => { setRegion(null); setZone(null); } },
        ...(region ? [{ label: `🏙️ ${region}`, action: () => setZone(null) }] : []),
        ...(region && zone ? [{ label: `📁 ${zone}`, action: () => { } }] : []),
    ];

    const totalFault = poles.filter((p) => isFault(p.status)).length;
    const zonePoles = (region && zone) ? (tree.get(region)?.get(zone) ?? []) : [];

    return (
        <AppLayout>
            {/* top bar */}
            <div className="mb-4 flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h1 className="text-xl font-bold text-white">🗺️ Explore Poles</h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        {poles.length} pole{poles.length !== 1 ? "s" : ""}
                        {totalFault > 0 && <span className="text-red-400 ml-2">· {totalFault} fault{totalFault !== 1 ? "s" : ""}</span>}
                    </p>
                </div>
                {view === "zone" && <LiveStrip countdown={countdown} />}
            </div>

            {/* breadcrumb */}
            <div className="flex items-center gap-2 mb-5 px-3 py-2 rounded-xl bg-dark-700 border border-dark-500/40">
                <Breadcrumbs crumbs={crumbs} />
            </div>

            {/* ── ROOT: region folders ─────────────────────────────────── */}
            {view === "root" && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                    {Array.from(tree.entries()).map(([r, zMap]) => {
                        const allPoles = Array.from(zMap.values()).flat();
                        return (
                            <FolderCard key={r} name={r} count={zMap.size}
                                hasFault={allPoles.some((p) => isFault(p.status))}
                                onClick={() => setRegion(r)} />
                        );
                    })}
                </div>
            )}

            {/* ── REGION: zone folders ─────────────────────────────────── */}
            {view === "region" && region && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                    {Array.from((tree.get(region) ?? new Map()).entries()).map(([z, pList]) => (
                        <FolderCard key={z} name={z} count={pList.length}
                            hasFault={pList.some((p: Pole) => isFault(p.status))}
                            onClick={() => setZone(z)} />
                    ))}
                </div>
            )}

            {/* ── ZONE: live pole cards ─────────────────────────────────── */}
            {view === "zone" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {zonePoles.length === 0
                        ? <p className="text-slate-600 text-sm col-span-full">No poles in this zone.</p>
                        : zonePoles.map((pole) => (
                            <LivePoleCard key={pole.pole_id} pole={pole} tick={tick} />
                        ))
                    }
                </div>
            )}
        </AppLayout>
    );
}
