"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
    const { login } = useAuth();
    const router = useRouter();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault(); setError(""); setLoading(true);
        const err = await login(username, password);
        if (err) { setError(err); setLoading(false); return; }
        router.replace("/");
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-dark-900">
            <div className="w-full max-w-sm bg-dark-700 border border-dark-500/40 rounded-2xl p-8 shadow-2xl">
                <div className="mb-8 text-center">
                    <h1 className="text-2xl font-bold text-white">⚡ PoleFault</h1>
                    <p className="text-slate-400 text-sm mt-1">Sign in to monitor electrical poles</p>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <div>
                        <label className="text-xs text-slate-500 mb-1 block">Username</label>
                        <input
                            value={username} onChange={(e) => setUsername(e.target.value)}
                            className="w-full bg-dark-800 border border-dark-500 rounded-lg px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-accent transition-colors"
                            placeholder="admin"
                            required
                        />
                    </div>
                    <div>
                        <label className="text-xs text-slate-500 mb-1 block">Password</label>
                        <input
                            type="password"
                            value={password} onChange={(e) => setPassword(e.target.value)}
                            className="w-full bg-dark-800 border border-dark-500 rounded-lg px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-accent transition-colors"
                            placeholder="••••••••"
                            required
                        />
                    </div>

                    {error && (
                        <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                            {error}
                        </p>
                    )}

                    <button type="submit" disabled={loading}
                        className="mt-2 w-full py-2.5 bg-accent hover:bg-accent/80 text-white font-semibold rounded-lg transition-colors disabled:opacity-50"
                    >
                        {loading ? "Signing in…" : "Sign In"}
                    </button>
                </form>
            </div>
        </div>
    );
}
