"use client";
import { useEffect, useState, useMemo } from "react";
import { api } from "@/lib/api";
import { useUrlSearch, matches } from "@/lib/search";
import CancelDialog from "@/components/CancelDialog";

export default function PaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [repairs, setRepairs] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [correctTarget, setCorrectTarget] = useState(null); // 🛠️ payment-ka la saxayo
  const [search, setSearch] = useUrlSearch();
  const [cancelTarget, setCancelTarget] = useState(null);
  const [error, setError] = useState("");
  const initialForm = { repair_id: "", amount_paid: 0, payment_method: "Cash", note: "" };
  const [form, setForm] = useState(initialForm);

  // 🛠️ Form-ka correction
  const [correctionForm, setCorrectionForm] = useState({ difference: 0, note: "" });

  async function load() {
    try {
      const [pays, reps] = await Promise.all([api("/payments"), api("/repairs")]);
      setPayments(pays);
      setRepairs(reps);
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => { load(); }, []);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => matches(search, p.payment_id, [
      p.customer_name, p.payment_method, p.note, p.amount_paid, p.repair_id,
      p.payment_date ? new Date(p.payment_date).toLocaleDateString() : "",
    ]));
  }, [payments, search]);

  const filteredTotal = useMemo(
    () => filteredPayments.filter(p => p.status !== "Cancelled").reduce((sum, p) => sum + Number(p.amount_paid || 0), 0),
    [filteredPayments]
  );

  const selectedRepair = repairs.find((r) => String(r.repair_id) === String(form.repair_id));
  const remainingBalance = selectedRepair
    ? Number(
        selectedRepair.balance !== undefined
          ? selectedRepair.balance
          : (selectedRepair.repair_cost || 0) - (selectedRepair.paid || 0)
      )
    : 0;

  async function submit(e) {
    e.preventDefault();
    setError("");

    if (!form.repair_id) { setError("Fadlan dooro repair-ka macmiilka."); return; }
    if (!form.amount_paid || Number(form.amount_paid) <= 0) {
      setError("Lacagta la bixiyay waa in ay ka weynaataa 0."); return;
    }
    if (Number(form.amount_paid) > remainingBalance) {
      setError(`Lacagta ($${Number(form.amount_paid).toFixed(2)}) ka badan tahay hadhaaga ($${remainingBalance.toFixed(2)}).`);
      return;
    }

    try {
      await api("/payments", { method: "POST", body: JSON.stringify(form) });
      setShowForm(false);
      setForm({ ...form, amount_paid: 0, note: "" });
      load();
    } catch (err) {
      setError(err?.message || "Khalad ayaa dhacay.");
    }
  }

  async function cancelPayment(choice) {
    await api(`/payments/${cancelTarget.payment_id}/cancel`, { method: "POST", body: JSON.stringify(choice) });
    setCancelTarget(null);
    load();
  }

  // 🛠️ Dir correction-ka
  async function submitCorrection(e) {
    e.preventDefault();
    setError("");

    const diff = Number(correctionForm.difference);
    if (!diff || diff === 0) {
      setError("Fadlan geli farqiqa (tusaale -5 ama 5).");
      return;
    }
    if (!correctionForm.note.trim()) {
      setError("Fadlan qor sababta correction-ka.");
      return;
    }

    try {
      await api("/payments/correction", {
        method: "POST",
        body: JSON.stringify({
          payment_id: correctTarget.payment_id,
          difference: diff,
          note: correctionForm.note,
        }),
      });
      setCorrectTarget(null);
      setCorrectionForm({ difference: 0, note: "" });
      load();
    } catch (err) {
      setError(err?.message || "Khalad ayaa dhacay markii correction-ka la keydinayay.");
    }
  }

  return (
    <div className="container">
      <div className="section-heading">
        <h2>Payments</h2>
        <div className="line"></div>
        <button className="btn" onClick={() => { setShowForm(!showForm); setError(""); }}>
          {showForm ? "Cancel" : "+ New Payment"}
        </button>
      </div>

      {/* FORM-KA PAYMENT CUSUB */}
      {showForm && (
        <form onSubmit={submit} className="form-grid card" style={{ marginBottom: 40, padding: 25, background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h3 className="full" style={{ margin: "0 0 10px 0", fontFamily: "var(--font-heading)" }}>New Payment</h3>
          <label className="field full">Dooro Repair-ka
            <select required value={form.repair_id} onChange={(e) => { setForm({...form, repair_id: e.target.value}); setError(""); }}>
              <option value="">-- Soo xarayso macmiil --</option>
              {repairs.filter((r) => r.status !== "Cancelled").map((r) => {
                const balance = r.balance !== undefined ? r.balance : (r.repair_cost - (r.paid || 0));
                return (
                  <option key={r.repair_id} value={r.repair_id}>
                    #{r.repair_id} - {r.customer_name} | Hadhay: ${Number(balance).toFixed(2)}
                  </option>
                );
              })}
            </select>
          </label>
          <label className="field">Lacagta ($)
            <input type="number" step="0.01" min="0.01" required placeholder="0.00"
              value={form.amount_paid || ""}
              onChange={(e) => { setForm({...form, amount_paid: Number(e.target.value)}); setError(""); }} />
            {selectedRepair && (
              <small style={{ color: "var(--muted)", marginTop: 4 }}>
                Hadhaaga: <strong>${remainingBalance.toFixed(2)}</strong>
              </small>
            )}
          </label>
          <label className="field">Habka
            <select value={form.payment_method} onChange={(e) => setForm({...form, payment_method: e.target.value})}>
              <option>Cash</option><option>Zaad</option><option>E-Dahab</option><option>Sahal</option>
            </select>
          </label>
          <label className="field full">Faahfaahin <input value={form.note} onChange={(e) => setForm({...form, note: e.target.value})} /></label>
          {error && <div className="full" style={{ padding: "10px 14px", background: "#fee2e2", color: "#b91c1c", border: "1px solid #fca5a5", borderRadius: 6, fontSize: 14 }}>⚠️ {error}</div>}
          <div className="full" style={{ marginTop: 10 }}><button type="submit" className="btn">Keydi Lacagta</button></div>
        </form>
      )}

      {/* FORM-KA CORRECTION */}
      {correctTarget && (
        <form onSubmit={submitCorrection} className="form-grid card" style={{ marginBottom: 40, padding: 25, background: "#fffbeb", border: "1px solid #fde68a" }}>
          <h3 className="full" style={{ margin: "0 0 10px 0", fontFamily: "var(--font-heading)" }}>
            🛠️ Correction — Payment #{correctTarget.payment_id}
          </h3>
          <div className="full" style={{ marginBottom: 10, fontSize: 14, color: "var(--muted)" }}>
            Customer: <strong>{correctTarget.customer_name}</strong> · Originally: <strong>${Number(correctTarget.amount_paid).toFixed(2)}</strong>
            <br/>
            <em>Payment-kii hore lama beddelayo. Waxaa la abuurayaa entry cusub oo correction ah.</em>
          </div>

          <label className="field">Farqiqa ($)
            <input type="number" step="0.01" required placeholder="e.g. -5 ama 5"
              value={correctionForm.difference || ""}
              onChange={(e) => setCorrectionForm({ ...correctionForm, difference: Number(e.target.value) })}
            />
            <small style={{ color: "var(--muted)", marginTop: 4 }}>
              <strong>-5</strong> = lacag ka yar (refund) · <strong>5</strong> = lacag dheeraad ah
            </small>
          </label>

          <label className="field full">Sababta *
            <input required value={correctionForm.note}
              placeholder="Tusaale: Khalad gelin — waxaa la rabay $20 laakiin $25 ayaa la geliyay"
              onChange={(e) => setCorrectionForm({ ...correctionForm, note: e.target.value })}
            />
          </label>

          {error && <div className="full" style={{ padding: "10px 14px", background: "#fee2e2", color: "#b91c1c", border: "1px solid #fca5a5", borderRadius: 6, fontSize: 14 }}>⚠️ {error}</div>}

          <div className="full" style={{ marginTop: 10, display: "flex", gap: 10 }}>
            <button type="submit" className="btn">Keydi Correction</button>
            <button type="button" className="btn secondary" onClick={() => { setCorrectTarget(null); setCorrectionForm({ difference: 0, note: "" }); setError(""); }}>Cancel</button>
          </div>
        </form>
      )}

      {/* SEARCH */}
      <div style={{ marginBottom: 20, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <input type="text" placeholder="🔍 Search by customer, method, note, amount, or date..."
          value={search} onChange={(e) => setSearch(e.target.value)}
          style={{ flex: 1, minWidth: 220, padding: "10px 14px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--surface)", fontSize: 14 }} />
        {search && <button className="btn secondary" onClick={() => setSearch("")} style={{ padding: "10px 14px", minHeight: "auto", fontSize: 13 }}>Clear</button>}
        <small style={{ color: "var(--muted)", whiteSpace: "nowrap" }}>
          {filteredPayments.length} / {payments.length} · Total: <strong style={{ color: "#16a34a" }}>${filteredTotal.toFixed(2)}</strong>
        </small>
      </div>

      <div style={{ overflowX: "auto", marginBottom: 50 }}>
        <table>
          <thead><tr><th>Date</th><th>Customer</th><th>Amount</th><th>Method</th><th>Status</th><th>Note</th><th>Taken By</th><th>Actions</th></tr></thead>
          <tbody>
            {filteredPayments.length === 0 ? (
              <tr><td colSpan={8} style={{ textAlign: "center", padding: 30, color: "var(--muted)" }}>
                {search ? `No payments found for "${search}"` : "No payments yet"}
              </td></tr>
            ) : filteredPayments.map((p) => {
              const isNegative = Number(p.amount_paid) < 0;
              return (
                <tr key={p.payment_id} style={{ background: isNegative ? "#fef2f2" : "transparent" }}>
                  <td>{new Date(p.payment_date).toLocaleDateString()}</td>
                  <td style={{ fontWeight: 600 }}>{p.customer_name}</td>
                  <td style={{ color: isNegative ? "#dc2626" : "#16a34a", fontWeight: 600 }}>
                    {isNegative ? "-" : ""}${Math.abs(Number(p.amount_paid)).toFixed(2)}
                  </td>
                  <td><span className="badge" style={{ background: "var(--hover-bg)", color: "var(--text)" }}>{p.payment_method}</span></td>
                  <td>{p.status === "Cancelled" ? <span className="tag-cancelled">Cancelled · {p.refund_status}</span> : "Active"}</td>
                  <td style={{ color: "var(--muted)" }}>{p.note || "-"}</td>
                  <td>{p.created_by || "-"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {p.status !== "Cancelled" && <>
                      <button className="btn secondary" onClick={() => { setCorrectTarget(p); setCorrectionForm({ difference: 0, note: "" }); setError(""); }}
                        style={{ padding: "6px 10px", minHeight: 32, fontSize: 13, color: "#d97706", borderColor: "#d97706" }}>
                        Correct
                      </button>
                      <button className="btn danger" onClick={() => setCancelTarget(p)} style={{ padding: "6px 10px", minHeight: 32, fontSize: 13, marginLeft: 5 }}>Cancel Payment</button>
                    </>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {cancelTarget && (
        <CancelDialog
          title={`Cancel payment #${cancelTarget.payment_id} – ${cancelTarget.customer_name}`}
          amount={cancelTarget.amount_paid}
          noRefundHint="this entry was a mistake; no money is returned and it is not counted"
          onClose={() => setCancelTarget(null)}
          onConfirm={cancelPayment}
        />
      )}
    </div>
  );
}
