"use client";
import { Pole } from "@/context/SocketContext";
import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";

const API = "http://localhost:8000";

interface PoleCardProps {
    pole: Pole;
    onRectified?: (poleId: string) => void;
    onUpdated?: (pole: Pole) => void;
}

export default function PoleCard({ pole, onRectified, onUpdated }: PoleCardProps) {
    const { token, role } = useAuth();
    const [assigning, setAssigning] = useState(false);
    const [linemen, setLinemen] = useState<string[]>([]);
    const [lineman, setLineman] = useState("");
    const [assignMsg, setAssignMsg] = useState("");
    const [loading, setLoading] = useState(false);

    const isFault = pole.status === "Red" || pole.status === "Fault";
    const isAssigned = !!pole.assigned_to;
    const authHeader = { Authorization: `Bearer ${token}` };

    // Fetch real linemen when admin opens the Assign panel
    useEffect(() => {
        if (!assigning || role !== "admin") return;
        fetch(`${API}/api/admin/linemen`, { headers: authHeader })
            .then((r) => r.json())
            .then((data) => {
                const names: string[] = Array.isArray(data) ? data.map((u: { username: string }) => u.username) : [];
                setLinemen(names);
                if (names.length > 0 && !lineman) setLineman(names[0]);
            })
            .catch(() => setLinemen([]));
    }, [assigning, role, token]);

    const handleRectify = async () => {
        setLoading(true);
        const res = await fetch(`${API}/api/poles/${pole.pole_id}/rectify`, {
            method: "POST", headers: authHeader,
        });
        const data = await res.json();
        setLoading(false);
        if (res.ok) onRectified?.(pole.pole_id);
        else alert(data.error);
    };

    const handleAssign = async () => {
        setAssignMsg("");
        const res = await fetch(`${API}/api/poles/${pole.pole_id}/assign`, {
            method: "POST",
            headers: { ...authHeader, "Content-Type": "application/json" },
            body: JSON.stringify({ lineman }),
        });
        const data = await res.json();
        if (res.ok) {
            setAssigning(false);
            onUpdated?.({ ...pole, assigned_to: lineman } as Pole);
        } else {
            setAssignMsg(data.error);
        }
    };

    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${pole.lat},${pole.lon}`;
    const statusCls = isFault
        ? "border-red-500/40 bg-red-950/20 fault-pulse"
        : "border-green-500/20 bg-dark-700";

    return (
        <div className={`relative rounded-xl border p-4 transition-all duration-300 animate-fade-in ${statusCls}`}>

            {/* Header */}
            <div className="flex items-center justify-between mb-3">
                <div>
                    <h3 className="font-mono font-semibold text-sm text-slate-200">{pole.pole_id}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{pole.region} › {pole.area}</p>
                </div>
                <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${isFault
                        ? "bg-red-500/20 text-red-400 border border-red-500/30"
                        : "bg-green-500/20 text-green-400 border border-green-500/30"
                    }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${isFault ? "bg-red-400 animate-pulse" : "bg-green-400"}`} />
                    {pole.status}
                </span>
            </div>

            {/* Assigned banner */}
            {isAssigned && (
                <div className="mb-3 px-3 py-1.5 bg-yellow-500/10 border border-yellow-500/20 rounded-lg flex items-center gap-2">
                    <span className="text-yellow-400 text-xs">👷</span>
                    <span className="text-xs text-yellow-300">
                        Assigned to <strong>{pole.assigned_to}</strong>
                    </span>
                </div>
            )}

            {/* Sensor Grid */}
            <div className="grid grid-cols-3 gap-2 mb-3">
                {[
                    { label: "Voltage", value: `${(pole.voltage ?? 0).toFixed(1)} V`, warn: isFault },
                    { label: "Current", value: `${((pole.current ?? 0) * 100).toFixed(1)} A`, warn: isFault },
                    { label: "Power", value: `${(pole.power ?? 0).toFixed(0)} W`, warn: false },
                    { label: "Frequency", value: `${(pole.frequency ?? 0).toFixed(1)} Hz`, warn: false },
                    { label: "PF", value: `${(pole.pf ?? 0).toFixed(3)}`, warn: false },
                    { label: "Updated", value: pole.last_updated ? new Date(pole.last_updated).toLocaleTimeString() : "—", warn: false },
                ].map(({ label, value, warn }) => (
                    <div key={label} className="bg-dark-800/80 rounded-lg p-2">
                        <p className="text-[10px] text-slate-500 uppercase tracking-wide">{label}</p>
                        <p className={`font-mono text-xs mt-0.5 font-semibold ${warn ? "text-red-400" : "text-slate-200"}`}>
                            {value}
                        </p>
                    </div>
                ))}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-2 mt-1">
                <a href={mapsUrl} target="_blank" rel="noreferrer"
                    className="flex items-center gap-1 px-3 py-1.5 text-xs bg-accent/10 hover:bg-accent/20 text-accent border border-accent/20 rounded-lg transition-colors"
                >
                    📍 Location
                </a>

                {/* Admin: assign if fault and not yet assigned */}
                {role === "admin" && isFault && !isAssigned && (
                    <button onClick={() => setAssigning(!assigning)}
                        className="px-3 py-1.5 text-xs bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 border border-yellow-500/20 rounded-lg transition-colors"
                    >
                        👷 Assign
                    </button>
                )}

                {/* Admin: already assigned — locked */}
                {role === "admin" && isFault && isAssigned && (
                    <span className="px-3 py-1.5 text-xs bg-dark-600 text-slate-500 border border-dark-500/30 rounded-lg cursor-not-allowed">
                        🔒 Assigned
                    </span>
                )}

                {/* Lineman: waiting while still faulted */}
                {role === "lineman" && isFault && (
                    <span className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded-lg">
                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
                        Waiting for fix…
                    </span>
                )}

                {/* Lineman: Mark Fixed only after pole turns Green */}
                {role === "lineman" && !isFault && (
                    <button onClick={handleRectify} disabled={loading}
                        className="px-3 py-1.5 text-xs bg-green-500/10 hover:bg-green-500/20 text-green-400 border border-green-500/20 rounded-lg transition-colors disabled:opacity-50"
                    >
                        {loading ? "…" : "✅ Mark Fixed"}
                    </button>
                )}
            </div>

            {/* Assign dropdown panel */}
            {assigning && (
                <div className="mt-3 p-3 bg-dark-600 rounded-lg border border-yellow-500/20">
                    <div className="flex gap-2 items-center">
                        <select value={lineman} onChange={(e) => setLineman(e.target.value)}
                            className="flex-1 bg-dark-800 border border-dark-500 rounded-lg px-2 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-accent"
                        >
                            {linemen.length === 0
                                ? <option value="">No linemen — add via Admin panel</option>
                                : linemen.map((l) => <option key={l}>{l}</option>)
                            }
                        </select>
                        <button onClick={handleAssign}
                            className="px-3 py-1.5 text-xs bg-yellow-500 hover:bg-yellow-400 text-black font-semibold rounded-lg transition-colors"
                        >
                            Confirm
                        </button>
                    </div>
                    {assignMsg && <p className="mt-2 text-xs text-red-400">{assignMsg}</p>}
                </div>
            )}
        </div>
    );
}
