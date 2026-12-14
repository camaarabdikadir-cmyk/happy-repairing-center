"use client";
import { useState } from "react";

// Asks for a reason and an explicit Refund / No Refund choice. "Keep it" changes nothing.
export default function CancelDialog({ title, amount, noRefundHint, onClose, onConfirm }) {
  const [reason, setReason] = useState("");
  const [choice, setChoice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const hasMoney = Number(amount) > 0;

  async function submit(e) {
    e.preventDefault();
    if (!reason.trim()) return setError("Fadlan qor sababta (write the reason).");
    if (hasMoney && !choice) return setError("Dooro Refund ama No Refund.");
    setBusy(true);
    setError("");
    try {
      await onConfirm({ reason: reason.trim(), refund: choice === "refund" });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <form className="modal" onSubmit={submit} role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        <label className="field">Reason (Sababta) *
          <textarea rows={3} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        {hasMoney ? (
          <fieldset>
            <legend>Money paid: ${Number(amount).toFixed(2)}</legend>
            <label><input type="radio" name="refund" checked={choice === "refund"} onChange={() => setChoice("refund")} /> <span><strong>Refund</strong> – give the money back to the customer</span></label>
            <label><input type="radio" name="refund" checked={choice === "none"} onChange={() => setChoice("none")} /> <span><strong>No Refund</strong> – {noRefundHint}</span></label>
          </fieldset>
        ) : <p style={{ color: "var(--muted)" }}>No money to refund.</p>}
        {error && <p className="error">{error}</p>}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Keep it</button>
          <button className="btn" disabled={busy}>{busy ? "Cancelling..." : "Confirm cancellation"}</button>
        </div>
      </form>
    </div>
  );
}
