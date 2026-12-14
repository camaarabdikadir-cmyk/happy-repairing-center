"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { localDate, monthStart } from "@/lib/date";

const money = (v) => `${Number(v) < 0 ? "-" : ""}$${Math.abs(Number(v || 0)).toFixed(2)}`;
const day = (v) => String(v || "").slice(0, 10);
const saleTotal = (s) => Number(s.quantity) * Number(s.sell_price);
const paymentStatus = (p) => (p.status === "Cancelled" ? `Cancelled (${p.refund_status})${p.counted ? "" : " - not counted"}` : "Active");

function Table({ title, head, rows }) {
  return (
    <>
      <h3 style={{ margin: "28px 0 8px" }}>{title} ({rows.length})</h3>
      <div className="table-wrap">
        <table>
          <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(([key, ...cells]) => <tr key={key}>{cells.map((c, i) => <td key={i}>{c}</td>)}</tr>)}
            {!rows.length && <tr><td colSpan={head.length} style={{ textAlign: "center" }}>No records in this period.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function ReportsPage() {
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(localDate);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function generate(start = from, end = to) {
    setBusy(true);
    setError("");
    try { setData(await api(`/reports?from=${start}&to=${end}`)); }
    catch (e) { setData(null); setError(e.message); }
    setBusy(false);
  }
  function quick(start) {
    const end = localDate();
    setFrom(start);
    setTo(end);
    generate(start, end);
  }

  function csv() {
    const s = data.summary;
    const rows = [
      ["Happy Repairing Report", data.from, data.to],
      [],
      ["Repair payments", s.repairRevenue], ["Product sales", s.salesRevenue], ["Expenses", s.expenseTotal], ["Refunds", s.refunds], ["Net", s.net],
      [],
      ["Type", "ID", "Date", "Name", "Status/Category", "Amount"],
      ...data.repairs.map((x) => ["Repair", x.repair_id, day(x.received_date), x.customer_name, x.status, x.repair_cost]),
      ...data.payments.map((x) => ["Payment", x.payment_id, day(x.payment_date), x.customer_name, paymentStatus(x), x.amount_paid]),
      ...data.refunds.map((x) => ["Refund", x.refund_id, day(x.refund_date), x.customer_name, x.reason, x.amount]),
      ...data.sales.map((x) => ["Sale", x.stock_out_id, day(x.date), x.product_name, "Sold", saleTotal(x)]),
      ...data.expenses.map((x) => ["Expense", x.expense_id, day(x.expense_date), x.description, x.category, x.amount]),
    ];
    const cell = (v) => {
      let text = String(v ?? "");
      if (/^[=+@\t\r]/.test(text) || /^-(?!\d)/.test(text)) text = "'" + text; // stop Excel running it as a formula
      return `"${text.replaceAll('"', '""')}"`;
    };
    const body = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type: "text/csv;charset=utf-8" }));
    a.download = `happy-repairing-report-${data.from}-to-${data.to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const byCategory = data ? Object.entries(data.expenses.reduce((m, e) => ({ ...m, [e.category]: (m[e.category] || 0) + Number(e.amount) }), {})).sort((a, b) => b[1] - a[1]) : [];

  return (
    <div className="container">
      <div className="section-heading no-print"><h2>Create Report</h2><div className="line" /></div>
      <div className="card no-print" style={{ padding: 22, marginBottom: 24, border: "1px solid var(--border)" }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
          <button className="btn secondary" onClick={() => quick(localDate())}>Today</button>
          <button className="btn secondary" onClick={() => quick(monthStart())}>This Month</button>
          <button className="btn secondary" onClick={() => quick(`${new Date().getFullYear()}-01-01`)}>This Year</button>
        </div>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "end" }}>
          <label className="field">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="field">To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <button className="btn" onClick={() => generate()} disabled={busy}>{busy ? "Working..." : "Generate Report"}</button>
          {data && <>
            <button className="btn secondary" onClick={() => window.print()}>Print / Save PDF</button>
            <button className="btn secondary" onClick={csv}>Export CSV</button>
          </>}
        </div>
        {error && <p className="error" style={{ marginTop: 12 }}>{error}</p>}
      </div>

      {data && (
        <div>
          <img src="/icon.jpg" alt="Happy Repairing Center" className="print-only" style={{ width: 150, marginBottom: 8 }} />
          <h2>Business Report</h2>
          <p style={{ marginBottom: 16 }}>{data.from} to {data.to}</p>
          <div className="money-grid report-grid">
            {[["Repair Payments", data.summary.repairRevenue], ["Product Sales", data.summary.salesRevenue], ["Expenses", data.summary.expenseTotal], ["Refunds", data.summary.refunds], ["Net", data.summary.net]].map(([label, value]) => (
              <div className="money-card" key={label}><h3>{label}</h3><div className="amount">{money(value)}</div></div>
            ))}
          </div>
          <p style={{ color: "var(--muted)", marginTop: 10, fontSize: 14 }}>Net = repair payments + product sales − expenses − refunds. Stock purchases are only included if you record them as expenses.</p>

          <Table title="Repairs" head={["Job", "Customer", "Device", "Status", "Cost", "Paid"]}
            rows={data.repairs.map((x) => [x.repair_id, `#${x.repair_id}`, x.customer_name, `${x.brand || ""} ${x.model || ""}`, x.status, money(x.repair_cost), money(x.paid)])} />
          <Table title="Payments" head={["Payment", "Date", "Customer", "Method", "Status", "Amount"]}
            rows={data.payments.map((x) => [x.payment_id, `#${x.payment_id}`, day(x.payment_date), x.customer_name, x.payment_method, paymentStatus(x), money(x.amount_paid)])} />
          <Table title="Refunds" head={["Date", "Customer", "Job", "Reason", "Amount"]}
            rows={data.refunds.map((x) => [x.refund_id, day(x.refund_date), x.customer_name, `#${x.repair_id}`, x.reason, money(x.amount)])} />
          <Table title="Product Sales" head={["Date", "Product", "Quantity", "Unit Price", "Total"]}
            rows={data.sales.map((x) => [x.stock_out_id, day(x.date), x.product_name, x.quantity, money(x.sell_price), money(saleTotal(x))])} />
          <Table title="Expenses by Category" head={["Category", "Total"]} rows={byCategory.map(([name, total]) => [name, name, money(total)])} />
          <Table title="Expenses" head={["Date", "Category", "Description", "Amount"]}
            rows={data.expenses.map((x) => [x.expense_id, day(x.expense_date), x.category, x.description, money(x.amount)])} />
        </div>
      )}
    </div>
  );
}
