"use client";
import { useEffect, useState, useMemo } from "react";
import { api } from "@/lib/api";
import { localDate } from "@/lib/date";
import { useUrlSearch, matches } from "@/lib/search";
import CancelDialog from "@/components/CancelDialog";
const STATUSES = ["In Progress", "Delivered"];

export default function RepairsPage() {
  const [repairs, setRepairs] = useState([]);
  const [parts, setParts] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [viewCustomer, setViewCustomer] = useState(null);
  const [editId, setEditId] = useState(null);
  const [search, setSearch] = useUrlSearch(); // <-- search state
  const [cancelTarget, setCancelTarget] = useState(null);

  const initialForm = {
    customer_name: "", customer_phone: "", customer_address: "",
    device_type: "Mobile", brand: "", model: "", imei_serial: "",
    problem: "", repair_cost: "", received_date: localDate(),
    start_date: localDate(), status: "In Progress",
    repair_type: "No Spare Part", spare_part_id: "", spare_part_quantity: "", spare_parts_cost: 0,
  };
  const [form, setForm] = useState(initialForm);

  async function load() { setRepairs(await api("/repairs")); }
  async function loadParts() { setParts(await api("/spare-parts")); }
  useEffect(() => { load(); loadParts(); }, []);

  // Filter repairs based on search
  const filteredRepairs = useMemo(() => {
    return repairs.filter((r) => matches(search, r.repair_id, [r.customer_name, r.customer_phone, r.customer_address, r.brand, r.model, r.problem, r.imei_serial]));
  }, [repairs, search]);

  function openEdit(r) {
    setEditId(r.repair_id);
    setForm({
      customer_name: r.customer_name, customer_phone: r.customer_phone || "", customer_address: r.customer_address || "",
      device_type: r.device_type || "Mobile", brand: r.brand || "", model: r.model || "", imei_serial: r.imei_serial || "",
      problem: r.problem || "", repair_cost: r.repair_cost, received_date: r.received_date ? r.received_date.slice(0,10) : "",
      start_date: r.start_date ? r.start_date.slice(0,10) : "", status: r.status,
      repair_type: r.repair_type || "No Spare Part", spare_part_id: r.spare_part_id || "", spare_part_quantity: r.spare_part_quantity || "", spare_parts_cost: r.spare_parts_cost || 0,
    });
    setShowForm(true);
  }

  function resetForm() {
    setEditId(null);
    setForm(initialForm);
    setShowForm(false);
  }

  async function submit(e) {
    e.preventDefault();
    const payload = { ...form };
    if (!payload.spare_part_id) {
      delete payload.spare_part_id; delete payload.spare_part_quantity; delete payload.spare_parts_cost;
    }
    if (editId) {
      await api(`/repairs/${editId}`, { method: "PUT", body: JSON.stringify(payload) });
    } else {
      await api("/repairs", { method: "POST", body: JSON.stringify(payload) });
    }
    resetForm(); load(); loadParts();
  }

  async function updateStatus(id, status) {
    try { await api(`/repairs/${id}`, { method: "PUT", body: JSON.stringify({ status }) }); }
    catch (e) { alert(e.message); }
    load();
  }

  async function cancelJob(choice) {
    await api(`/repairs/${cancelTarget.repair_id}/cancel`, { method: "POST", body: JSON.stringify(choice) });
    setCancelTarget(null);
    load(); loadParts();
  }

  async function removeRepair(id) {
    if (!confirm("Delete?")) return;
    try { await api(`/repairs/${id}`, { method: "DELETE" }); }
    catch (e) { alert(e.message); }
    load();
  }

  return (
    <div className="container">
      <div className="section-heading">
        <h2>Repairs</h2>
        <div className="line"></div>
        <button className="btn" onClick={() => { resetForm(); setShowForm(!showForm); }}>{showForm ? "Cancel" : "+ New Repair"}</button>
      </div>

      {/* 🔍 SEARCH BAR */}
      <div style={{ marginBottom: 20, display: "flex", gap: 10, alignItems: "center" }}>
        <input
          type="text"
          placeholder="🔍 Search by customer name, phone, device, IMEI, problem, or repair #..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            flex: 1,
            padding: "10px 14px",
            borderRadius: 6,
            border: "1px solid var(--border)",
            background: "var(--surface)",
            fontSize: 14,
          }}
        />
        {search && (
          <button
            className="btn secondary"
            onClick={() => setSearch("")}
            style={{ padding: "10px 14px", minHeight: "auto", fontSize: 13 }}
          >
            Clear
          </button>
        )}
        <small style={{ color: "var(--muted)", whiteSpace: "nowrap" }}>
          {filteredRepairs.length} / {repairs.length}
        </small>
      </div>

      {showForm && (
        <form onSubmit={submit} className="form-grid card" style={{ marginBottom: 40, padding: 25, background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h3 className="full" style={{ margin: "0 0 10px 0", fontFamily: "var(--font-heading)" }}>{editId ? "Edit Repair" : "New Repair"}</h3>
          <label className="field">Customer Name * <input required value={form.customer_name} onChange={(e) => setForm({...form, customer_name: e.target.value})} /></label>
          <label className="field">Phone <input value={form.customer_phone} onChange={(e) => setForm({...form, customer_phone: e.target.value})} /></label>
          <label className="field full">Address <input value={form.customer_address} onChange={(e) => setForm({...form, customer_address: e.target.value})} /></label>
          <label className="field">Device Type <select value={form.device_type} onChange={(e) => setForm({...form, device_type: e.target.value})}><option value="Mobile">Mobile</option><option value="Computer">Computer</option><option value="Printer">Printer</option></select></label>
          <label className="field">Brand <input value={form.brand} onChange={(e) => setForm({...form, brand: e.target.value})} /></label>
          <label className="field">Model <input value={form.model} onChange={(e) => setForm({...form, model: e.target.value})} /></label>
          <label className="field">Problem <input value={form.problem} onChange={(e) => setForm({...form, problem: e.target.value})} /></label>
          <label className="field">Repair Cost ($) <input type="number" placeholder="0.00" value={form.repair_cost} onChange={(e) => setForm({...form, repair_cost: e.target.value})} /></label>
          <label className="field full">Repair Type <select value={form.repair_type} onChange={(e) => setForm({...form, repair_type: e.target.value})}><option>No Spare Part</option><option>Spare Part</option></select></label>
          {form.repair_type === "Spare Part" && (
            <>
              <label className="field">Spare Part <select value={form.spare_part_id} onChange={(e) => setForm({...form, spare_part_id: e.target.value})}><option value="">-- select --</option>{parts.map((p) => <option key={p.part_id} value={p.part_id}>{p.part_name} (Stock: {p.current_stock})</option>)}</select></label>
              <label className="field">Quantity <input type="number" placeholder="1" value={form.spare_part_quantity} onChange={(e) => setForm({...form, spare_part_quantity: e.target.value})} /></label>
            </>
          )}
          <div className="full" style={{ marginTop: 10 }}><button type="submit" className="btn">{editId ? "Update Repair" : "Save Repair"}</button></div>
        </form>
      )}

      <div className="table-wrap">
        <table>
          <thead><tr><th>#</th><th>Customer</th><th>Device</th><th>Cost</th><th>Paid</th><th>Status</th><th>Registered By</th><th>Actions</th></tr></thead>
          <tbody>
            {filteredRepairs.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: "center", padding: 30, color: "var(--muted)" }}>
                  {search ? `No results found for "${search}"` : "No repairs yet"}
                </td>
              </tr>
            ) : (
              filteredRepairs.map((r) => (
                <tr key={r.repair_id}>
                  <td>#{r.repair_id}</td>
                  <td style={{ fontWeight: 600 }}>
                    <button onClick={() => setViewCustomer(r)} style={{ background: "none", border: "none", color: "var(--text)", textDecoration: "underline", cursor: "pointer", padding: 0, fontWeight: 600, fontSize: 14 }}>{r.customer_name}</button>
                    <br/><small style={{ color: "var(--muted)", fontWeight: 400 }}>{r.customer_phone}</small>
                  </td>
                  <td>{r.brand} {r.model}</td>
                  <td>${Number(r.repair_cost || 0).toFixed(2)}</td>
                  <td>${Number(r.paid || 0).toFixed(2)}</td>
                  <td>{r.created_by || "-"}</td>
                  <td>{r.status === "Cancelled"
                    ? <span className="tag-cancelled">Cancelled</span>
                    : <select value={r.status} onChange={(e) => updateStatus(r.repair_id, e.target.value)} style={{ padding: "6px", minHeight: "auto", fontSize: 13, width: "auto" }}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button className="btn secondary" onClick={() => window.location.href = `/dashboard/invoice?id=${r.repair_id}`} style={{ padding: "6px 10px", minHeight: 32, fontSize: 13, marginRight: 5 }}>Invoice</button>
                    {r.status !== "Cancelled" && <>
                      <button className="btn secondary" onClick={() => openEdit(r)} style={{ padding: "6px 10px", minHeight: 32, fontSize: 13, marginRight: 5, color: "#d97706", borderColor: "#d97706" }}>Edit</button>
                      <button className="btn secondary" onClick={() => setCancelTarget(r)} style={{ padding: "6px 10px", minHeight: 32, fontSize: 13, marginRight: 5, color: "#dc2626", borderColor: "#dc2626" }}>Cancel Job</button>
                      <button className="btn danger" onClick={() => removeRepair(r.repair_id)} style={{ padding: "6px 10px", minHeight: 32, fontSize: 13 }}>Delete</button>
                    </>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {cancelTarget && (
        <CancelDialog
          title={`Cancel job #${cancelTarget.repair_id} – ${cancelTarget.customer_name}`}
          amount={cancelTarget.paid}
          noRefundHint="the shop keeps the money"
          onClose={() => setCancelTarget(null)}
          onConfirm={cancelJob}
        />
      )}

      {viewCustomer && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 }}>
          <div className="card" style={{ width: "100%", maxWidth: 500, padding: 30, background: "#fff", borderRadius: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, borderBottom: "1px solid var(--border)", paddingBottom: 10 }}>
              <h3 style={{ margin: 0, fontFamily: "var(--font-heading)" }}>Customer Profile</h3>
              <button onClick={() => setViewCustomer(null)} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer" }}>✕</button>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "auto" }}>
              <tbody>
                <tr><td style={{ padding: "8px 0", borderBottom: "none", color: "var(--muted)" }}>Customer Name:</td><td style={{ padding: "8px 0", borderBottom: "none", fontWeight: 600 }}>{viewCustomer.customer_name}</td></tr>
                <tr><td style={{ padding: "8px 0", borderBottom: "none", color: "var(--muted)" }}>Phone Number:</td><td style={{ padding: "8px 0", borderBottom: "none", fontWeight: 600 }}>{viewCustomer.customer_phone || "N/A"}</td></tr>
                <tr><td style={{ padding: "8px 0", borderBottom: "none", color: "var(--muted)" }}>Address:</td><td style={{ padding: "8px 0", borderBottom: "none", fontWeight: 600 }}>{viewCustomer.customer_address || "N/A"}</td></tr>
                <tr><td style={{ padding: "15px 0 8px", borderBottom: "1px solid var(--border)" }} colSpan="2"></td></tr>
                <tr><td style={{ padding: "8px 0", borderBottom: "none", color: "var(--muted)" }}>Device Type:</td><td style={{ padding: "8px 0", borderBottom: "none", fontWeight: 600 }}>{viewCustomer.device_type}</td></tr>
                <tr><td style={{ padding: "8px 0", borderBottom: "none", color: "var(--muted)" }}>Device:</td><td style={{ padding: "8px 0", borderBottom: "none", fontWeight: 600 }}>{viewCustomer.brand} {viewCustomer.model}</td></tr>
                <tr><td style={{ padding: "8px 0", borderBottom: "none", color: "var(--muted)" }}>Problem:</td><td style={{ padding: "8px 0", borderBottom: "none", fontWeight: 600 }}>{viewCustomer.problem || "N/A"}</td></tr>
                <tr><td style={{ padding: "15px 0 8px", borderBottom: "1px solid var(--border)" }} colSpan="2"></td></tr>
                <tr><td style={{ padding: "8px 0", borderBottom: "none", color: "var(--muted)" }}>Repair Cost:</td><td style={{ padding: "8px 0", borderBottom: "none", fontWeight: 600 }}>${Number(viewCustomer.repair_cost || 0).toFixed(2)}</td></tr>
                <tr><td style={{ padding: "8px 0", borderBottom: "none", color: "var(--muted)" }}>Amount Paid:</td><td style={{ padding: "8px 0", borderBottom: "none", fontWeight: 600, color: "#16a34a" }}>${Number(viewCustomer.paid || 0).toFixed(2)}</td></tr>
                <tr><td style={{ padding: "8px 0", borderBottom: "none", color: "var(--muted)" }}>Balance Due:</td><td style={{ padding: "8px 0", borderBottom: "none", fontWeight: 600, color: "#dc2626" }}>${Number(viewCustomer.status === "Cancelled" ? 0 : (viewCustomer.repair_cost || 0) - (viewCustomer.paid || 0)).toFixed(2)}</td></tr>
              </tbody>
            </table>
            <div style={{ marginTop: 20, textAlign: "right" }}><button className="btn secondary" onClick={() => setViewCustomer(null)}>Close</button></div>
          </div>
        </div>
      )}
    </div>
  );
}