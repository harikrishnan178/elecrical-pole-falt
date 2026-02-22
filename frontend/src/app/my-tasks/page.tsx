"use client";
import { useMemo } from "react";
import AppLayout from "@/components/AppLayout";
import PoleCard from "@/components/PoleCard";
import { usePoles } from "@/context/SocketContext";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function MyTasksPage() {
    const { role, username } = useAuth();
    const router = useRouter();
    const { poles, connState } = usePoles();

    useEffect(() => {
        if (role === "admin") router.replace("/");
    }, [role, router]);

    const myPoles = useMemo(
        () => poles.filter((p) => p.assigned_to === username),
        [poles, username]
    );

    if (role === "admin") return null;

    const dot =
        connState === "connected" ? "bg-green-400 animate-pulse" :
            connState === "connecting" ? "bg-yellow-400 animate-pulse" : "bg-red-400";

    return (
        <AppLayout>
            <div>
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h1 className="text-xl font-bold text-white flex items-center gap-2">
                            🔧 My Assigned Tasks
                            <span className={`inline-block w-2 h-2 rounded-full ${dot}`} />
                        </h1>
                        <p className="text-sm text-slate-500 mt-0.5">
                            Live — pole turns Green when ESP32 resumes normal data
                        </p>
                    </div>
                    {myPoles.length > 0 && (
                        <span className="px-3 py-1 bg-yellow-500/15 text-yellow-400 border border-yellow-500/25 rounded-full text-xs font-semibold">
                            {myPoles.length} Task{myPoles.length !== 1 ? "s" : ""}
                        </span>
                    )}
                </div>

                <div className="mb-5 p-4 bg-dark-700 border border-dark-500/40 rounded-xl flex items-start gap-3">
                    <span className="text-xl">👷</span>
                    <div>
                        <p className="text-sm font-semibold text-slate-200">Hi, {username}!</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                            Fix the hardware at the pole site. Once fixed, the ESP32 will send{" "}
                            <strong className="text-green-400">Green</strong> data and the card will update.
                            Then click <strong className="text-green-400">✅ Mark Fixed</strong> to close the task.
                        </p>
                    </div>
                </div>

                {myPoles.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-60 text-center">
                        <div className="w-16 h-16 bg-green-500/10 border border-green-500/20 rounded-full flex items-center justify-center mb-4 text-2xl">✅</div>
                        <p className="text-green-400 font-semibold">No tasks assigned to you</p>
                        <p className="text-sm text-slate-500 mt-1">You are all caught up!</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {myPoles.map((pole) => (
                            <PoleCard key={pole.pole_id} pole={pole}
                                onRectified={() => { }}
                                onUpdated={() => { }}
                            />
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
