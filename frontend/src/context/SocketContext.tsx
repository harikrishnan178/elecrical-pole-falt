"use client";
import React, {
    createContext, useContext, useEffect, useState,
    useMemo, useCallback, ReactNode,
} from "react";
import { io, Socket } from "socket.io-client";

const BACKEND = "http://localhost:8000";

export type Pole = {
    _id?: string;
    pole_id: string;
    region: string;
    area: string;
    status: "Green" | "Red" | "Fault";
    voltage: number;
    current: number;
    power: number;
    frequency: number;
    pf: number;
    lat?: number;
    lon?: number;
    assigned_to: string | null;
    assigned_at: string | null;
    last_updated: string;
};

export type ConnState = "connecting" | "connected" | "disconnected";

interface SocketCtx {
    poles: Pole[];
    connState: ConnState;
    setPole: (p: Pole) => void;
}

const Ctx = createContext<SocketCtx>({
    poles: [], connState: "connecting", setPole: () => { },
});

export function SocketProvider({ children }: { children: ReactNode }) {
    const [connState, setConnState] = useState<ConnState>("connecting");
    const [polesMap, setPolesMap] = useState<Map<string, Pole>>(new Map());

    const setPole = useCallback((p: Pole) => {
        setPolesMap((prev) => { const n = new Map(prev); n.set(p.pole_id, p); return n; });
    }, []);

    useEffect(() => {
        const socket: Socket = io(BACKEND, {
            path: "/socket.io",
            transports: ["polling", "websocket"],
            reconnectionAttempts: Infinity,
            reconnectionDelay: 2000,
        });

        socket.on("connect", () => { console.log("[Socket] ✅ connected"); setConnState("connected"); });
        socket.on("disconnect", () => { console.log("[Socket] ❌ disconnected"); setConnState("disconnected"); });
        socket.on("connect_error", (e) => { console.warn("[Socket]", e.message); setConnState("disconnected"); });

        socket.on("all_poles", (data: Pole[]) => {
            console.log("[Socket] all_poles →", data.length);
            setPolesMap(new Map(data.map((p) => [p.pole_id, p])));
        });

        socket.on("pole_update", (p: Pole) => {
            console.log("[Socket] pole_update →", p.pole_id, p.status);
            setPolesMap((prev) => { const n = new Map(prev); n.set(p.pole_id, p); return n; });
        });

        return () => { socket.disconnect(); };
    }, []);

    const poles = useMemo(() => Array.from(polesMap.values()), [polesMap]);
    const value = useMemo(() => ({ poles, connState, setPole }), [poles, connState, setPole]);

    return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const usePoles = () => useContext(Ctx);
