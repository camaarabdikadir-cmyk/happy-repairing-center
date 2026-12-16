"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
function InvoiceContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const id = searchParams.get("id");
  const [repair, setRepair] = useState(null);
  const [storeInfo, setStoreInfo] = useState({ store_name: "happy.repairing", subtitle: "Berbera", phone: "", email: "" });
  const [error, setError] = useState("");
  useEffect(() => {
    // Soo qaado xogta dukaanka
    api("/settings").then(setStoreInfo).catch(console.error);
    // Soo qaado repair-ka
    if (id) {
      api(`/repairs/${id}`)
        .then((data) => setRepair(data))
        .catch((err) => setError(err.message));
    } else {
      setError("Repair ID-ga lama helin.");
    }
  }, [id]);
  if (error) return <div className="container" style={{ color: "red" }}>Khalad: {error}</div>;
  if (!repair) return <div className="container">Loading Invoice...</div>;
  const cost = Number(repair.repair_cost) || 0;
  const paid = Number(repair.paid) || 0;
  const cancelled = repair.status === "Cancelled";
  const balance = cancelled ? 0 : cost - paid;
  const line = { margin: "1px 0" };
  const head = { background: "#a80000", color: "#fff", padding: "1px 4px", margin: "0 0 2px 0", fontSize: 8, display: "inline-block" };
  const cell = { padding: "2px 3px", border: "1px solid #000" };
  return (
    <>
      <style>{`
        /* A7 receipt: 74 x 105 mm */
        .a7 { width: 74mm; min-height: 105mm; box-sizing: border-box; padding: 4mm; margin: 0 auto; background: #fff; color: #000; font-size: 9px; line-height: 1.25; box-shadow: 0 2px 12px rgba(0,0,0,.25); }
        .a7 p { margin: 1px 0; }
        @page { size: 74mm 105mm; margin: 0; }
        @media print {
          .topbar, .nav, .no-print { display: none !important; }
          html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
          .container { padding: 0 !important; margin: 0 !important; max-width: none !important; }
          .a7 { box-shadow: none; min-height: 0; height: 105mm; overflow: hidden; break-inside: avoid; }
        }
      `}</style>
      <div className="container">
        <div className="no-print" style={{ display: "flex", gap: 10, marginBottom: 20, justifyContent: "center", flexWrap: "wrap" }}>
          <button className="btn" onClick={() => window.print()}>🖨️ Print Invoice (A7)</button>
          <button className="btn secondary" onClick={() => router.push("/dashboard/repairs")}>⬅️ Back to Repairs</button>
        </div>
        <div className="a7">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1.5px solid #a80000", paddingBottom: 4, marginBottom: 4 }}>
            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <img src="/icon.jpg" alt="Logo" style={{ width: 30, height: 30, objectFit: "contain" }} />
              <div>
                <div style={{ fontFamily: "var(--font-heading)", fontSize: 13, fontWeight: "bold", color: "#a80000", lineHeight: 1 }}>{storeInfo.store_name}</div>
                <div style={{ fontSize: 7, letterSpacing: 0.5, fontWeight: "bold" }}>{storeInfo.subtitle}</div>
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 11, fontWeight: "bold", color: "#a80000" }}>INVOICE</div>
              {cancelled && <div style={{ fontWeight: "bold", color: "#dc2626" }}>CANCELLED</div>}
              <div style={{ fontWeight: "bold" }}>#JOB-{String(repair.repair_id).padStart(5, "0")}</div>
              <div>{new Date(repair.received_date || repair.created_at).toLocaleDateString()}</div>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 6, marginBottom: 4 }}>
            <div style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
              <h4 style={head}>BILL TO</h4>
              <p style={{ ...line, fontWeight: "bold" }}>{repair.customer_name}</p>
              <p style={line}>{repair.customer_phone || "-"}</p>
              <p style={line}>{repair.customer_address || ""}</p>
            </div>
            <div style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
              <h4 style={head}>DEVICE</h4>
              <p style={{ ...line, fontWeight: "bold" }}>{repair.brand} {repair.model}</p>
              <p style={line}>IMEI: {repair.imei_serial || "N/A"}</p>
            </div>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 4, minWidth: 0, fontSize: 9 }}>
            <thead>
              <tr style={{ background: "#a80000", color: "#fff" }}>
                <th style={{ ...cell, textAlign: "left", color: "#fff" }}>DESCRIPTION</th>
                <th style={{ ...cell, width: 22, color: "#fff" }}>QTY</th>
                <th style={{ ...cell, width: 46, textAlign: "right", color: "#fff" }}>AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={cell}>{repair.problem || "Repair"}</td>
                <td style={{ ...cell, textAlign: "center" }}>1</td>
                <td style={{ ...cell, textAlign: "right" }}>${cost.toFixed(2)}</td>
              </tr>
            </tbody>
          </table>
          <table style={{ width: "60%", marginLeft: "auto", borderCollapse: "collapse", minWidth: 0, fontSize: 9 }}>
            <tbody>
              <tr><td style={{ ...cell, fontWeight: "bold", background: "#eee" }}>Total</td><td style={{ ...cell, textAlign: "right" }}>${cost.toFixed(2)}</td></tr>
              <tr><td style={{ ...cell, fontWeight: "bold", background: "#eee" }}>La Bixiyay</td><td style={{ ...cell, textAlign: "right" }}>${paid.toFixed(2)}</td></tr>
              <tr><td style={{ ...cell, fontWeight: "bold", background: "#a80000", color: "#fff" }}>Hadhay</td><td style={{ ...cell, textAlign: "right", fontWeight: "bold" }}>${balance.toFixed(2)}</td></tr>
            </tbody>
          </table>
          <div style={{ textAlign: "center", marginTop: 6, fontSize: 8, color: "#333" }}>
            {repair.created_by && <p>Diiwaan galiyay / Served by: <strong>{repair.created_by}</strong></p>}
            <p>Thank you for your business!</p>
            <p>{storeInfo.phone} {storeInfo.phone && storeInfo.email ? "|" : ""} {storeInfo.email}</p>
          </div>
        </div>
      </div>
    </>
  );
}
export default function InvoicePage() {
  return <Suspense fallback={<div className="container">Loading...</div>}><InvoiceContent /></Suspense>;
}
