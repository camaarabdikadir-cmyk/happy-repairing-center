"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useUrlSearch, matches } from "@/lib/search";
import SearchBox from "@/components/SearchBox";
export default function SparePartsPage() {
  const [parts, setParts] = useState([]);
  const [search, setSearch] = useUrlSearch();
  const [history, setHistory] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const initialForm = { part_name: "", brand: "", buy_price: "", sell_price: "", current_stock: "", minimum_stock: "" };
  const [form, setForm] = useState(initialForm);
  async function loadData() { 
    try {
      const [p, h] = await Promise.all([api("/spare-parts"), api("/spare-parts/history")]);
      setParts(p); setHistory(h);
    } catch (error) { console.error(error); }
  }
  useEffect(() => { loadData(); }, []);
  function openEdit(p) {
    setEditId(p.part_id);
    setForm({
      part_name: p.part_name, brand: p.brand || "", buy_price: p.buy_price, sell_price: p.sell_price, current_stock: p.current_stock, minimum_stock: p.minimum_stock
    });
    setShowForm(true);
  }
  function resetForm() {
    setEditId(null); setForm(initialForm); setShowForm(false);
  }
  async function submit(e) {
    e.preventDefault();
    if (editId) {
      await api(`/spare-parts/${editId}`, { method: "PUT", body: JSON.stringify(form) });
    } else {
      await api("/spare-parts", { method: "POST", body: JSON.stringify(form) });
    }
    resetForm(); loadData();
  }
  async function stockIn(part) {
    const qty = prompt(`Immisa xabo ayaad soo iibsatay oo aad ku darayso "${part.part_name}"?`, "10");
    if (!qty) return;
    const newBuyPrice = prompt(`Qiimaha aad ku iibsatay xabo kasta?`, part.buy_price);
    if (!newBuyPrice) return;
    await api(`/spare-parts/${part.part_id}/stock-in`, { method: "POST", body: JSON.stringify({ quantity: Number(qty), buy_price: Number(newBuyPrice) }) });
    loadData();
  }
  return (
    <div className="container">
      <div className="section-heading">
        <h2>Spare Parts</h2>
        <div className="line"></div>
        <button className="btn" onClick={() => { resetForm(); setShowForm(!showForm); }}>{showForm ? "Cancel" : "+ New Part"}</button>
      </div>
      {showForm && (
        <form onSubmit={submit} className="form-grid card" style={{ marginBottom: 40, padding: 25, background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h3 className="full" style={{ margin: "0 0 10px 0", fontFamily: "var(--font-heading)" }}>{editId ? "Edit Part" : "New Part"}</h3>
          <label className="field full">Part Name * <input required value={form.part_name} onChange={(e) => setForm({...form, part_name: e.target.value})} /></label>
          <label className="field">Brand <input value={form.brand} onChange={(e) => setForm({...form, brand: e.target.value})} /></label>
          <label className="field">Current Stock <input type="number" placeholder="0" value={form.current_stock || ""} onChange={(e) => setForm({...form, current_stock: Number(e.target.value)})} /></label>
          <label className="field">Buy Price ($) <input type="number" placeholder="0.00" value={form.buy_price || ""} onChange={(e) => setForm({...form, buy_price: Number(e.target.value)})} /></label>
          <label className="field">Sell Price ($) <input type="number" placeholder="0.00" value={form.sell_price || ""} onChange={(e) => setForm({...form, sell_price: Number(e.target.value)})} /></label>
          <label className="field">Min Stock <input type="number" placeholder="5" value={form.minimum_stock || ""} onChange={(e) => setForm({...form, minimum_stock: Number(e.target.value)})} /></label>
          <div className="full" style={{ marginTop: 10 }}><button type="submit" className="btn">{editId ? "Update Part" : "Save Part"}</button></div>
        </form>
      )}
      <SearchBox value={search} onChange={setSearch} placeholder="Search spare parts..." />
      <div className="table-wrap" style={{ marginBottom: 50 }}>
        <table>
          <thead><tr><th>Part Name</th><th>Brand</th><th>Buy Price</th><th>Sell Price</th><th>Stock</th><th>Used in Repairs</th><th>Internal Cost</th><th>Actions</th></tr></thead>
          <tbody>
            {parts.filter((p) => matches(search, p.part_id, [p.part_name, p.brand])).map((p) => {
              const usedQty = Number(p.used_qty) || 0;
              const internalCost = usedQty * Number(p.buy_price || 0);
              return (
                <tr key={p.part_id}>
                  <td style={{ fontWeight: 600 }}>{p.part_name}</td>
                  <td>{p.brand || "-"}</td>
                  <td>${Number(p.buy_price).toFixed(2)}</td>
                  <td>${Number(p.sell_price).toFixed(2)}</td>
                  <td style={{ color: Number(p.current_stock) <= Number(p.minimum_stock) ? "#dc2626" : "var(--text)", fontWeight: 600 }}>{p.current_stock}</td>
                  <td style={{ fontWeight: 600, color: "#dc2626" }}>{usedQty} units</td>
                  <td style={{ fontWeight: 600, color: "#d97706" }}>${internalCost.toFixed(2)}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button className="btn secondary" onClick={() => stockIn(p)} style={{ padding: "6px 10px", minHeight: 32, fontSize: 13, marginRight: 5 }}>+ Stock</button>
                    <button className="btn secondary" onClick={() => openEdit(p)} style={{ padding: "6px 10px", minHeight: 32, fontSize: 13, color: "#d97706", borderColor: "#d97706" }}>Edit</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="section-heading" style={{ marginTop: 40 }}>
        <h2>Recent Usage</h2>
        <div className="line"></div>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Part Name</th><th>Brand</th><th>Qty Used</th><th>Used For</th></tr></thead>
          <tbody>
            {history.map((h) => (
              <tr key={h.stock_out_id}>
                <td>{new Date(h.date).toLocaleDateString()}</td>
                <td style={{ fontWeight: 600 }}>{h.part_name}</td>
                <td>{h.brand || "-"}</td>
                <td style={{ fontWeight: 600, color: "#dc2626" }}>- {h.quantity} units</td>
                <td style={{ color: "var(--muted)" }}>{h.note || "Repair Use"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
