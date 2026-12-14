"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useUrlSearch, matches } from "@/lib/search";
import SearchBox from "@/components/SearchBox";
export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useUrlSearch();
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const router = useRouter();
  const initialForm = { username: "", password: "", role: "staff" };
  const [form, setForm] = useState(initialForm);
  useEffect(() => {
    if (localStorage.getItem("role") !== "admin") {
      router.push("/dashboard"); return;
    }
    load();
  }, [router]);
  async function load() {
    try { setError(""); const data = await api("/auth/users"); setUsers(data); } 
    catch (e) { setError(e.message); }
  }
  function openEdit(u) {
    setEditId(u.user_id);
    setForm({ username: u.username, password: "", role: u.role });
    setShowForm(true);
  }
  function resetForm() {
    setEditId(null); setForm(initialForm); setShowForm(false);
  }
  async function submit(e) {
    e.preventDefault();
    try {
      if (editId) {
        await api(`/auth/users/${editId}`, { method: "PUT", body: JSON.stringify(form) });
      } else {
        await api("/auth/users", { method: "POST", body: JSON.stringify(form) });
      }
      resetForm(); load();
    } catch (e) { alert(e.message); }
  }
  async function deleteUser(id) {
    if (!confirm("Delete user?")) return;
    try { await api(`/auth/users/${id}`, { method: "DELETE" }); load(); } catch (e) { alert(e.message); }
  }
  return (
    <div className="container">
      <div className="section-heading">
        <h2>Staff Management</h2>
        <div className="line"></div>
        <button className="btn" onClick={() => { resetForm(); setShowForm(!showForm); }}>{showForm ? "Cancel" : "+ New User"}</button>
      </div>
      {error && <p style={{ color: "red", marginBottom: 20 }}>{error}</p>}
      {showForm && (
        <form onSubmit={submit} className="form-grid card" style={{ marginBottom: 40, padding: 25, background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h3 className="full" style={{ margin: "0 0 10px 0", fontFamily: "var(--font-heading)" }}>{editId ? "Edit User" : "New User"}</h3>
          <label className="field full">Username * <input required value={form.username} onChange={(e) => setForm({...form, username: e.target.value})} /></label>
          <label className="field full">Password {editId ? "(Banaan dhaaf haddii aadan beddelin)" : "*"} 
            <input type="password" required={!editId} value={form.password} onChange={(e) => setForm({...form, password: e.target.value})} />
          </label>
          <label className="field full">Role 
            <select value={form.role} onChange={(e) => setForm({...form, role: e.target.value})}>
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <div className="full" style={{ marginTop: 10 }}><button type="submit" className="btn">{editId ? "Update User" : "Save User"}</button></div>
        </form>
      )}
      <SearchBox value={search} onChange={setSearch} placeholder="Search users..." />
      <div className="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Username</th><th>Role</th><th>Created</th><th>Actions</th></tr></thead>
          <tbody>
            {users.filter((u) => matches(search, u.user_id, [u.username, u.role])).map((u) => (
              <tr key={u.user_id}>
                <td>#{u.user_id}</td>
                <td style={{ fontWeight: 600 }}>{u.username}</td>
                <td><span className="badge" style={{ background: u.role === "admin" ? "#dcfce7" : "#f1f5f9", color: u.role === "admin" ? "#166534" : "var(--text)" }}>{u.role === "admin" ? "Admin" : "Staff"}</span></td>
                <td>{new Date(u.created_at).toLocaleDateString()}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="btn secondary" onClick={() => openEdit(u)} style={{ padding: "6px 10px", minHeight: 32, fontSize: 13, marginRight: 5, color: "#d97706", borderColor: "#d97706" }}>Edit</button>
                  {u.username !== "admin" && (
                    <button className="btn danger" onClick={() => deleteUser(u.user_id)} style={{ padding: "6px 10px", minHeight: 32, fontSize: 13 }}>Delete</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
