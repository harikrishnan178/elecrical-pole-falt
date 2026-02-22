"use client";
import { useMemo, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import PoleCard from "@/components/PoleCard";
import { usePoles, type Pole } from "@/context/SocketContext";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";

export default function DashboardPage() {
    const { role } = useAuth();
    const router = useRouter();
    const { poles, connState, setPole } = usePoles();

    // Lineman → My Tasks
    useEffect(() => {
        if (role === "lineman") router.replace("/my-tasks");
    }, [role, router]);

    // Only faulted poles
    const faults = useMemo(
        () => poles.filter((p) => p.status === "Red" || p.status === "Fault"),
        [poles]
    );

    const handleRectified = (poleId: string) =>
        setPole({ ...poles.find((p) => p.pole_id === poleId)!, status: "Green" });

    const handleUpdated = (updated: Pole) => setPole(updated);

    if (role === "lineman") return null;

    const dot =
        connState === "connected" ? "bg-green-400 animate-pulse" :
            connState === "connecting" ? "bg-yellow-400 animate-pulse" : "bg-red-400";

    return (
        <AppLayout>
            <div>
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h1 className="text-xl font-bold text-white flex items-center gap-2">
                            🔴 Critical Faults
                            <span className={`inline-block w-2 h-2 rounded-full ${dot}`} />
                        </h1>
                        <p className="text-sm text-slate-500 mt-0.5">
                            Live — auto-faults when ESP32 stops sending data for 10s
                        </p>
                    </div>
                    {faults.length > 0 && (
                        <span className="px-3 py-1 bg-red-500/15 text-red-400 border border-red-500/25 rounded-full text-xs font-semibold">
                            {faults.length} Fault{faults.length !== 1 ? "s" : ""}
                        </span>
                    )}
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-3 mb-6">
                    {[
                        {
                            label: "Active Faults", value: faults.length,
                            color: faults.length > 0 ? "text-red-400" : "text-green-400",
                            bg: faults.length > 0 ? "bg-red-500/10 border-red-500/20" : "bg-green-500/10 border-green-500/20",
                        },
                        { label: "Total Poles", value: poles.length, color: "text-accent", bg: "bg-accent/10 border-accent/20" },
                        { label: "Auto-Fault Timeout", value: "10 sec", color: "text-slate-300", bg: "bg-dark-700 border-dark-500/50" },
                    ].map(({ label, value, color, bg }) => (
                        <div key={label} className={`${bg} border rounded-xl p-4`}>
                            <p className="text-xs text-slate-500 mb-1">{label}</p>
                            <p className={`text-lg font-bold font-mono ${color}`}>{value}</p>
                        </div>
                    ))}
                </div>

                {faults.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-60 text-center">
                        <div className="w-16 h-16 bg-green-500/10 border border-green-500/20 rounded-full flex items-center justify-center mb-4 text-2xl">✅</div>
                        <p className="text-green-400 font-semibold">No critical faults detected</p>
                        <p className="text-sm text-slate-500 mt-1">All poles operating normally</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {faults.map((pole) => (
                            <PoleCard key={pole.pole_id} pole={pole}
                                onRectified={handleRectified} onUpdated={handleUpdated}
                            />
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
