"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

const adminNav = [
    { href: "/", label: "🔴 Dashboard" },
    { href: "/explore", label: "🗺️ Explore" },
    { href: "/database", label: "🗄️ Database" },
    { href: "/history", label: "📜 History" },
    { href: "/admin", label: "👑 Manage Linemen" },
];

const linemanNav = [
    { href: "/my-tasks", label: "🔧 My Tasks" },
    { href: "/database", label: "🗄️ Database" },
    { href: "/history", label: "📜 History" },
];

export default function Sidebar() {
    const pathname = usePathname();
    const router = useRouter();
    const { role, username, logout } = useAuth();

    const navItems = role === "admin" ? adminNav : linemanNav;

    const handleLogout = () => { logout(); router.replace("/login"); };

    return (
        <aside className="w-60 min-h-screen bg-dark-800 border-r border-dark-600 flex flex-col py-6 px-4 gap-1 shrink-0">
            {/* Logo */}
            <div className="mb-6 px-2">
                <h1 className="text-lg font-bold text-white">⚡ PoleFault</h1>
                <p className="text-xs text-slate-500 mt-0.5">Real-time Monitor</p>
            </div>

            {/* Nav */}
            {navItems.map(({ href, label }) => {
                const active = pathname === href;
                return (
                    <Link key={href} href={href}
                        className={`px-3 py-2 rounded-lg text-sm transition-colors ${active
                                ? "bg-accent/20 text-accent font-semibold"
                                : "text-slate-400 hover:text-white hover:bg-dark-700"
                            }`}
                    >
                        {label}
                    </Link>
                );
            })}

            {/* Footer */}
            <div className="mt-auto pt-4 border-t border-dark-600">
                <p className="text-xs text-slate-500 mb-1 px-2">Logged in as</p>
                <p className="text-sm font-semibold text-slate-200 px-2 mb-3">{username}</p>
                <span className="mx-2 px-2 py-0.5 text-xs rounded-full bg-accent/20 text-accent border border-accent/30">
                    {role}
                </span>
                <button onClick={handleLogout}
                    className="mt-4 w-full text-xs text-left px-3 py-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                >
                    🚪 Logout
                </button>
            </div>
        </aside>
    );
}
