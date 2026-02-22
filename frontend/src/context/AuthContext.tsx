"use client";
import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";

const API = "http://localhost:8000";

interface AuthCtx {
    token: string | null;
    username: string | null;
    role: string | null;
    isAuthed: boolean;
    login: (u: string, p: string) => Promise<string | null>;
    logout: () => void;
}

const Ctx = createContext<AuthCtx>({
    token: null, username: null, role: null, isAuthed: false,
    login: async () => null, logout: () => { },
});

export function AuthProvider({ children }: { children: ReactNode }) {
    const [token, setToken] = useState<string | null>(null);
    const [username, setUsername] = useState<string | null>(null);
    const [role, setRole] = useState<string | null>(null);

    // Persist session in localStorage
    useEffect(() => {
        const t = localStorage.getItem("pf_token");
        const u = localStorage.getItem("pf_username");
        const r = localStorage.getItem("pf_role");
        if (t) { setToken(t); setUsername(u); setRole(r); }
    }, []);

    const login = async (u: string, p: string): Promise<string | null> => {
        const res = await fetch(`${API}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: u, password: p }),
        });
        const data = await res.json();
        if (!res.ok) return data.error || "Login failed";
        setToken(data.token); setUsername(data.username); setRole(data.role);
        localStorage.setItem("pf_token", data.token);
        localStorage.setItem("pf_username", data.username);
        localStorage.setItem("pf_role", data.role);
        return null;
    };

    const logout = () => {
        fetch(`${API}/api/auth/logout`, {
            method: "POST", headers: { Authorization: `Bearer ${token}` },
        }).catch(() => { });
        setToken(null); setUsername(null); setRole(null);
        localStorage.removeItem("pf_token");
        localStorage.removeItem("pf_username");
        localStorage.removeItem("pf_role");
    };

    return (
        <Ctx.Provider value={{ token, username, role, isAuthed: !!token, login, logout }}>
            {children}
        </Ctx.Provider>
    );
}

export const useAuth = () => useContext(Ctx);
