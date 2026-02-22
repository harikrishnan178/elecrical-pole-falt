"use client";
import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/context/AuthContext";

const API = "http://localhost:8000";

type Event = {
    _id: string;
    pole_id: string;
    event_type: string;
    note: string;
    timestamp: string;
};

export default function HistoryPage() {
    const { token } = useAuth();
    const [events, setEvents] = useState<Event[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!token) return;
        fetch(`${API}/api/events`, { headers: { Authorization: `Bearer ${token}` } })
            .then((r) => r.json())
            .then((d) => setEvents(Array.isArray(d) ? d : []))
            .catch(() => setEvents([]))
            .finally(() => setLoading(false));
    }, [token]);

    const typeColor = (t: string) => {
        if (t === "FAULT") return "bg-red-500/20 text-red-400 border-red-500/30";
        if (t === "RECTIFY") return "bg-green-500/20 text-green-400 border-green-500/30";
        if (t === "ASSIGN") return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
        return "bg-slate-500/20 text-slate-400 border-slate-500/30";
    };

    return (
        <AppLayout>
            <div>
                <div className="mb-6">
                    <h1 className="text-xl font-bold text-white">📜 Event History</h1>
                    <p className="text-sm text-slate-500 mt-0.5">All fault, assign, and rectify events</p>
                </div>

                {loading ? (
                    <div className="flex items-center justify-center h-40 text-slate-500">
                        <div className="animate-spin mr-3 w-5 h-5 border-2 border-accent border-t-transparent rounded-full" />
                        Loading…
                    </div>
                ) : events.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-60 text-slate-500">
                        <p>No events recorded yet</p>
                    </div>
                ) : (
                    <div className="flex flex-col gap-2">
                        {events.map((ev) => (
                            <div key={ev._id} className="bg-dark-700 border border-dark-500/40 rounded-xl px-4 py-3 flex items-center gap-4">
                                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${typeColor(ev.event_type)} shrink-0`}>
                                    {ev.event_type}
                                </span>
                                <span className="font-mono text-xs text-slate-300 shrink-0">{ev.pole_id}</span>
                                <span className="text-xs text-slate-400 flex-1 truncate">{ev.note || "—"}</span>
                                <span className="text-xs text-slate-600 shrink-0">
                                    {new Date(ev.timestamp).toLocaleString()}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
