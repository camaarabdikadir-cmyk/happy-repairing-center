"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { localDate } from "@/lib/date";
import { useUrlSearch, matches } from "@/lib/search";
import SearchBox from "@/components/SearchBox";

const CATEGORIES = ["Rent", "Salary", "Utilities", "Transport", "Tools", "Maintenance", "Internet", "Other"];
const METHODS = ["Cash", "Zaad", "E-Dahab", "Sahal", "Bank", "Other"];
const blank = () => ({ category: "Rent", description: "", amount: "", expense_date: localDate(), payment_method: "Cash", note: "" });
const small = { padding: "6px 10px", minHeight: 32, fontSize: 13 };

export default function ExpensesPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);
  const [editId, setEditId] = useState(null);
  const [show, setShow] = useState(false);
  const [search, setSearch] = useUrlSearch();
  const [error, setError] = useState("");

  async function load() {
    try { setItems(await api("/expenses")); } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);

  const filtered = items.filter((x) => matches(search, x.expense_id, [x.category, x.description, x.payment_method, x.note, x.expense_date]));
  const total = filtered.reduce((s, x) => s + Number(x.amount || 0), 0);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  // Keep an older record's category/method selectable even if it is not in the list
  const options = (list, current) => (list.includes(current) ? list : [...list, current]).map((x) => <option key={x}>{x}</option>);

  function close() { setShow(false); setEditId(null); setForm(blank()); }
  function edit(x) {
    setEditId(x.expense_id);
    setForm({ category: x.category, description: x.description, amount: x.amount, expense_date: x.expense_date.slice(0, 10), payment_method: x.payment_method, note: x.note || "" });
    setShow(true);
    window.scrollTo(0, 0);
  }
  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      await api(editId ? `/expenses/${editId}` : "/expenses", { method: editId ? "PUT" : "POST", body: JSON.stringify(form) });
      close();
      load();
    } catch (err) { setError(err.message); }
  }
  async function remove(id) {
    if (!confirm("Delete this expense record?")) return;
    try { await api(`/expenses/${id}`, { method: "DELETE" }); load(); } catch (e) { setError(e.message); }
  }

  return (
    <div className="container">
      <div className="section-heading">
        <h2>Expenses</h2>
        <div className="line" />
        <button className="btn" onClick={() => (show ? close() : setShow(true))}>{show ? "Cancel" : "+ Add Expense"}</button>
      </div>
      <div className="money-grid" style={{ marginBottom: 22 }}>
        <div className="money-card"><h3>Total Expenses</h3><div className="amount">${total.toFixed(2)}</div></div>
        <div className="money-card"><h3>Records</h3><div className="amount">{filtered.length}</div></div>
      </div>
      <SearchBox value={search} onChange={setSearch} placeholder="Search expenses..." />
      {error && <p className="error">{error}</p>}
      {show && (
        <form onSubmit={submit} className="form-grid card" style={{ padding: 22, marginBottom: 24, border: "1px solid var(--border)" }}>
          <h3 className="full">{editId ? "Edit Expense" : "New Expense"}</h3>
          <label className="field">Category<select value={form.category} onChange={set("category")}>{options(CATEGORIES, form.category)}</select></label>
          <label className="field">Amount ($)<input type="number" min="0.01" step="0.01" required value={form.amount} onChange={set("amount")} /></label>
          <label className="field full">Description<input required value={form.description} onChange={set("description")} /></label>
          <label className="field">Date<input type="date" required value={form.expense_date} onChange={set("expense_date")} /></label>
          <label className="field">Payment Method<select value={form.payment_method} onChange={set("payment_method")}>{options(METHODS, form.payment_method)}</select></label>
          <label className="field full">Note<input value={form.note} onChange={set("note")} /></label>
          <div className="full"><button className="btn">Save Expense</button></div>
        </form>
      )}
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Method</th><th>Amount</th><th>Actions</th></tr></thead>
          <tbody>
            {filtered.map((x) => (
              <tr key={x.expense_id}>
                <td>{x.expense_date.slice(0, 10)}</td>
                <td>{x.category}</td>
                <td>{x.description}{x.note && <><br /><small style={{ color: "var(--muted)" }}>{x.note}</small></>}</td>
                <td>{x.payment_method}</td>
                <td>${Number(x.amount).toFixed(2)}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="btn secondary" style={small} onClick={() => edit(x)}>Edit</button>{" "}
                  <button className="btn danger" style={small} onClick={() => remove(x.expense_id)}>Delete</button>
                </td>
              </tr>
            ))}
            {!filtered.length && <tr><td colSpan="6" style={{ textAlign: "center", padding: 24 }}>No expenses found.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
