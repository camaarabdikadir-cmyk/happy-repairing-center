"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useUrlSearch, matches } from "@/lib/search";
import SearchBox from "@/components/SearchBox";

const when = (v) => (v ? new Date(v).toLocaleString() : "-");
const money = (v) => `$${Number(v || 0).toFixed(2)}`;

export default function CancellationsPage() {
  const [data, setData] = useState({ jobs: [], payments: [] });
  const [error, setError] = useState("");
  const [search, setSearch] = useUrlSearch();

  useEffect(() => { api("/cancellations").then(setData).catch((e) => setError(e.message)); }, []);

  const jobs = data.jobs.filter((x) => matches(search, x.repair_id, [x.customer_name, x.customer_phone, x.brand, x.model, x.cancellation_reason]));
  // "#12" from global search refers to a job number, so it does not filter payments by payment number
  const payments = data.payments.filter((x) => (/^#\d+$/.test(search.trim())
    ? matches(search, x.repair_id, [])
    : matches(search, x.payment_id, [x.customer_name, x.cancellation_reason, x.refund_status])));

  return (
    <div className="container">
      <div className="section-heading"><h2>Cancelled Jobs & Payments</h2><div className="line" /></div>
      <p style={{ color: "var(--muted)", marginBottom: 16 }}>To cancel, use <strong>Cancel Job</strong> on the Repairs page or <strong>Cancel Payment</strong> on the Payments page.</p>
      <SearchBox value={search} onChange={setSearch} placeholder="Search cancelled records..." />
      {error && <p className="error">{error}</p>}
      <h3>Cancelled Jobs ({jobs.length})</h3>
      <div className="table-wrap" style={{ marginBottom: 32 }}>
        <table>
          <thead><tr><th>Job</th><th>Customer</th><th>Device</th><th>Cost</th><th>Reason</th><th>Cancelled By</th><th>Cancelled At</th></tr></thead>
          <tbody>
            {jobs.map((x) => (
              <tr key={x.repair_id}><td>#{x.repair_id}</td><td>{x.customer_name}</td><td>{x.brand} {x.model}</td><td>{money(x.repair_cost)}</td><td>{x.cancellation_reason || "-"}</td><td>{x.cancelled_by || "-"}</td><td>{when(x.cancelled_at)}</td></tr>
            ))}
            {!jobs.length && <tr><td colSpan="7" style={{ textAlign: "center", padding: 22 }}>No cancelled jobs.</td></tr>}
          </tbody>
        </table>
      </div>
      <h3>Cancelled Payments ({payments.length})</h3>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Payment</th><th>Job</th><th>Customer</th><th>Amount</th><th>Reason</th><th>Refund</th><th>Cancelled By</th><th>Cancelled At</th></tr></thead>
          <tbody>
            {payments.map((x) => (
              <tr key={x.payment_id}><td>#{x.payment_id}</td><td>#{x.repair_id}</td><td>{x.customer_name}</td><td>{money(x.amount_paid)}</td><td>{x.cancellation_reason || "-"}</td><td>{x.refund_status}</td><td>{x.cancelled_by || "-"}</td><td>{when(x.cancelled_at)}</td></tr>
            ))}
            {!payments.length && <tr><td colSpan="8" style={{ textAlign: "center", padding: 22 }}>No cancelled payments.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
