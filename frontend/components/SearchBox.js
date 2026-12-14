export default function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="no-print" style={{ display: "flex", gap: 10, marginBottom: 18 }}>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="search-input" />
      {value && <button type="button" className="btn secondary" onClick={() => onChange("")}>Clear</button>}
    </div>
  );
}
