"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { usePoles } from "@/context/SocketContext";
import Sidebar from "./Sidebar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
    const { isAuthed } = useAuth();
    const { connState } = usePoles();
    const router = useRouter();

    useEffect(() => {
        if (!isAuthed) router.replace("/login");
    }, [isAuthed, router]);

    if (!isAuthed) return null;

    const dot =
        connState === "connected" ? "bg-green-400 animate-pulse" :
            connState === "connecting" ? "bg-yellow-400 animate-pulse" : "bg-red-400";

    return (
        <div className="flex min-h-screen">
            <Sidebar />
            <main className="flex-1 p-6 overflow-auto">
                {/* Connection indicator */}
                <div className="flex justify-end mb-2">
                    <span className={`inline-block w-2 h-2 rounded-full ${dot}`} title={connState} />
                </div>
                {children}
            </main>
        </div>
    );
}
