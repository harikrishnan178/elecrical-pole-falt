"use client";
import { useEffect, useState } from "react";
import AppLayout from "@/components/AppLayout";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";

const API = "http://localhost:8000";
type Lineman = { _id: string; username: string; role: string };

export default function AdminPage() {
    const { role, token } = useAuth();
    const router = useRouter();

    const [linemen, setLinemen] = useState<Lineman[]>([]);
    const [loading, setLoading] = useState(true);
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [adding, setAdding] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    useEffect(() => {
        if (role && role !== "admin") router.replace("/");
    }, [role, router]);

    const fetchLinemen = async () => {
        setLoading(true);
        fetch(`${API}/api/admin/linemen`, { headers: { Authorization: `Bearer ${token}` } })
            .then((r) => r.json())
            .then((d) => setLinemen(Array.isArray(d) ? d : []))
            .catch(() => setLinemen([]))
            .finally(() => setLoading(false));
    };

    useEffect(() => { if (token) fetchLinemen(); }, [token]);

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault(); setError(""); setSuccess(""); setAdding(true);
        const res = await fetch(`${API}/api/admin/linemen`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ username: username.trim(), password }),
        }).catch(() => null);
        if (!res) { setError("Network error"); setAdding(false); return; }
        const data = await res.json();
        if (!res.ok) setError(data.error || "Failed");
        else { setSuccess(`✅ Lineman '${username}' created`); setUsername(""); setPassword(""); fetchLinemen(); }
        setAdding(false);
    };

    const handleDelete = async (uname: string) => {
        if (!confirm(`Delete lineman '${uname}'?`)) return;
        setDeletingId(uname); setError(""); setSuccess("");
        const res = await fetch(`${API}/api/admin/linemen/${encodeURIComponent(uname)}`, {
            method: "DELETE", headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null);
        if (!res) { setError("Network error"); setDeletingId(null); return; }
        const data = await res.json();
        if (!res.ok) setError(data.error || "Delete failed");
        else { setSuccess(data.message); fetchLinemen(); }
        setDeletingId(null);
    };

    if (role !== "admin") return null;

    return (
        <AppLayout>
            <div className="max-w-2xl">
                <div className="mb-6">
                    <h1 className="text-xl font-bold text-white">👑 Manage Linemen</h1>
                    <p className="text-sm text-slate-500 mt-0.5">Add or remove field lineman accounts</p>
                </div>

                {/* Add form */}
                <div className="bg-dark-700 border border-dark-500/40 rounded-xl p-5 mb-6">
                    <h2 className="text-sm font-semibold text-slate-200 mb-4">Add New Lineman</h2>
                    <form onSubmit={handleAdd} className="flex flex-col gap-3">
                        <div className="flex gap-3">
                            <input value={username} onChange={(e) => setUsername(e.target.value)}
                                placeholder="Username" required
                                className="flex-1 bg-dark-800 border border-dark-500 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-accent"
                            />
                            <input value={password} onChange={(e) => setPassword(e.target.value)}
                                placeholder="Password" type="password" required
                                className="flex-1 bg-dark-800 border border-dark-500 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-accent"
                            />
                        </div>
                        {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</p>}
                        {success && <p className="text-xs text-green-400 bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-2">{success}</p>}
                        <button type="submit" disabled={adding}
                            className="self-start px-4 py-2 bg-accent hover:bg-accent/80 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
                        >
                            {adding ? "Adding…" : "➕ Add Lineman"}
                        </button>
                    </form>
                </div>

                {/* Linemen list */}
                <div className="bg-dark-700 border border-dark-500/40 rounded-xl p-5">
                    <h2 className="text-sm font-semibold text-slate-200 mb-4">
                        Current Linemen{" "}
                        <span className="text-slate-500 font-normal">({linemen.length})</span>
                    </h2>
                    {loading ? (
                        <div className="flex items-center text-slate-500 text-sm gap-2">
                            <div className="animate-spin w-4 h-4 border-2 border-accent border-t-transparent rounded-full" /> Loading…
                        </div>
                    ) : linemen.length === 0 ? (
                        <p className="text-slate-500 text-sm">No linemen yet. Add one above.</p>
                    ) : (
                        <div className="flex flex-col gap-2">
                            {linemen.map((lm) => (
                                <div key={lm._id} className="flex items-center justify-between px-4 py-3 bg-dark-800 rounded-lg border border-dark-600">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-200">👷 {lm.username}</p>
                                        <p className="text-xs text-slate-500">role: {lm.role}</p>
                                    </div>
                                    <button
                                        onClick={() => handleDelete(lm.username)}
                                        disabled={deletingId === lm.username}
                                        className="px-3 py-1.5 text-xs bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg transition-colors disabled:opacity-50"
                                    >
                                        {deletingId === lm.username ? "Deleting…" : "🗑️ Delete"}
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
