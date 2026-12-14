"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
// Pages that "Search all pages" can jump to by name
const PAGES = [
  ["Dashboard", "/dashboard"], ["Repairs", "/dashboard/repairs"], ["Sales", "/dashboard/sales"], ["Spare Parts", "/dashboard/spare-parts"],
  ["Payments", "/dashboard/payments"], ["Expenses", "/dashboard/expenses"], ["Create Report", "/dashboard/reports"],
  ["Cancelled Jobs & Payments", "/dashboard/cancellations"], ["Users", "/dashboard/users", true], ["Settings", "/dashboard/settings", true],
];
export default function DashLayout({ children }) {
  const path = usePathname();
  const router = useRouter();
  const [user, setUser] = useState({ username: "admin", role: "admin" });
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState("light");
  const [globalSearch, setGlobalSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchStatus, setSearchStatus] = useState("");
  useEffect(() => {
    setMounted(true);
    const name = localStorage.getItem("username") || "admin";
    const role = localStorage.getItem("role") || "admin";
    setUser({ username: name, role });
    const savedTheme = localStorage.getItem("theme") || "light";
    setTheme(savedTheme);
    applyTheme(savedTheme);
  }, []);
  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [path]);
  useEffect(() => {
    const q = globalSearch.trim();
    setSearchResults([]);
    if (q.length < 2) { setSearchOpen(false); return; }
    let stale = false;
    setSearchStatus("Searching...");
    setSearchOpen(true);
    const timer = setTimeout(async () => {
      try {
        const results = await api(`/search?q=${encodeURIComponent(q)}`);
        if (!stale) { setSearchResults(results); setSearchStatus(""); }
      } catch (e) {
        if (!stale) setSearchStatus(`Search failed: ${e.message}`);
      }
    }, 250);
    return () => { stale = true; clearTimeout(timer); };
  }, [globalSearch]);
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 768) setMenuOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  function applyTheme(t) {
    if (t === "system") {
      const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    } else {
      document.documentElement.setAttribute("data-theme", t);
    }
  }
  function changeTheme(t) {
    setTheme(t);
    localStorage.setItem("theme", t);
    applyTheme(t);
  }
  if (!mounted) return null;
  function logout() {
    localStorage.clear();
    router.push("/login");
  }
  const isAdmin = user.role === "admin";
  const term = globalSearch.trim().toLowerCase();
  const pageResults = PAGES.filter(([name, , adminOnly]) => (isAdmin || !adminOnly) && name.toLowerCase().includes(term))
    .map(([name, href]) => ({ id: href, title: name, href, type: "Page" }));
  const ThemeSwitcher = () => (
    <div className="theme-switcher">
      <button onClick={() => changeTheme("light")} className={theme === "light" ? "active" : ""} title="Light">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
      </button>
      <button onClick={() => changeTheme("dark")} className={theme === "dark" ? "active" : ""} title="Dark">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
      </button>
      <button onClick={() => changeTheme("system")} className={theme === "system" ? "active" : ""} title="System">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
      </button>
    </div>
  );
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {menuOpen && <div className="mobile-overlay" onClick={() => setMenuOpen(false)}></div>}
      <div className="topbar">
        <div className="brand">
          <img src="/icon.jpg" alt="Happy Repairing Center" className="logo topbar-logo" />
          happy.repairing
          <span className="subtitle">Berbera, Somaliland</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
          <div className="global-search" style={{ position: "relative", width: "min(340px,38vw)" }}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSearchOpen(false); }}
            onKeyDown={(e) => { if (e.key === "Escape") setSearchOpen(false); }}>
            <input aria-label="Search all pages" placeholder="Search all pages..." value={globalSearch} onChange={(e) => setGlobalSearch(e.target.value)} onFocus={() => globalSearch.trim().length >= 2 && setSearchOpen(true)} className="search-input" style={{ width: "100%", padding: "9px 12px" }} />
            {searchOpen && <div className="search-results">
              {[...pageResults, ...searchResults].map((r) => (
                <Link key={`${r.type}-${r.id}`} href={r.href} onClick={() => { setSearchOpen(false); setGlobalSearch(""); }}>
                  <strong>{r.title}</strong>
                  <div>{r.type === "Page" ? "Page" : `${r.type} · #${r.id} · ${r.detail} · ${r.status}`}</div>
                </Link>
              ))}
              {(searchStatus || (!pageResults.length && !searchResults.length)) && <p>{searchStatus || "No matching records."}</p>}
            </div>}
          </div>
          <span style={{ color: "var(--muted)", fontSize: 15 }} className="desktop-only">
            {user.username} ({isAdmin ? "Admin" : "Staff"})
          </span>
          <div className="desktop-only">
            <ThemeSwitcher />
          </div>
          <button className="btn danger desktop-only" onClick={logout} style={{ padding: "8px 15px", minHeight: 40, fontSize: 15 }}>Logout</button>
          <button className="mobile-menu-btn" onClick={() => setMenuOpen(!menuOpen)} style={{ background: "transparent", border: "none", fontSize: 28, color: "var(--text)" }}>
            {menuOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>
      {/* NAVIGATION / MOBILE DRAWER */}
      <div className={`nav ${menuOpen ? "active" : ""}`}>
        {/* HEADER-KA MENU-GA MOBILKA (Wuxuu leeyahay qoraal & Xiritaan) */}
        <div className="mobile-drawer-header">
          <span style={{ fontFamily: "var(--font-heading)", fontSize: 20, fontWeight: 700 }}>Menu</span>
          <button onClick={() => setMenuOpen(false)} style={{ background: "none", border: "none", fontSize: 24, cursor: "pointer", color: "var(--text)" }}>✕</button>
        </div>
        <div className="mobile-theme-wrapper" style={{ display: "none" }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>Theme</span>
          <ThemeSwitcher />
        </div>
        <Link href="/dashboard" className={path === "/dashboard" ? "active" : ""}>Dashboard</Link>
        <Link href="/dashboard/repairs" className={path === "/dashboard/repairs" ? "active" : ""}>Repairs</Link>
        <Link href="/dashboard/sales" className={path === "/dashboard/sales" ? "active" : ""}>Sales</Link>
        <Link href="/dashboard/spare-parts" className={path === "/dashboard/spare-parts" ? "active" : ""}>Spare Parts</Link>
        <Link href="/dashboard/payments" className={path === "/dashboard/payments" ? "active" : ""}>Payments</Link>
        <Link href="/dashboard/expenses" className={path === "/dashboard/expenses" ? "active" : ""}>Expenses</Link>
        <Link href="/dashboard/reports" className={path === "/dashboard/reports" ? "active" : ""}>Reports</Link>
        <Link href="/dashboard/cancellations" className={path === "/dashboard/cancellations" ? "active" : ""}>Cancelled Jobs & Payments</Link>
        {isAdmin && (
          <>
            <Link href="/dashboard/users" className={path === "/dashboard/users" ? "active" : ""}>Users</Link>
            <Link href="/dashboard/settings" className={path === "/dashboard/settings" ? "active" : ""}>Settings</Link>
          </>
        )}
        <button className="btn danger mobile-logout-btn" onClick={logout} style={{ display: "none", margin: "20px 25px", width: "calc(100% - 50px)" }}>
          Logout
        </button>
      </div>
      <main style={{ flex: 1 }}><Suspense fallback={<div className="container">Loading...</div>}>{children}</Suspense></main>
    </div>
  );
}
