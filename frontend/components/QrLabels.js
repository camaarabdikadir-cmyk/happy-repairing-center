"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";

export const productCode = (p) => `HR-P-${p.product_id}`;

function Label({ product, image }) {
  return (
    <div className="qr-label">
      <img src={image} alt={`QR code ${productCode(product)}`} />
      <strong>{product.product_name}</strong>
      <span>${Number(product.sell_price || 0).toFixed(2)} · {productCode(product)}</span>
    </div>
  );
}

// QR labels for one product or many: preview, print, or download as a picture
export default function QrLabels({ products, onClose }) {
  const [images, setImages] = useState({});
  const [copies, setCopies] = useState(1);
  const [error, setError] = useState("");
  const single = products.length === 1;
  const ready = products.every((p) => images[p.product_id]);

  useEffect(() => {
    Promise.all(products.map(async (p) => [p.product_id, await QRCode.toDataURL(productCode(p), { width: 400, margin: 2 })]))
      .then((pairs) => setImages(Object.fromEntries(pairs)))
      .catch((e) => setError(e.message));
  }, [products]);

  // Only the labels are printed while this window is open
  useEffect(() => {
    document.body.classList.add("printing-labels");
    return () => document.body.classList.remove("printing-labels");
  }, []);

  const count = Math.min(Math.max(Math.floor(Number(copies)) || 1, 1), 100);

  return (
    <>
      <div className="modal-backdrop">
        <div className="modal" role="dialog" aria-modal="true" aria-label="Product QR code">
          <h3>{single ? "Product QR code" : `QR labels for ${products.length} products`}</h3>
          {error && <p className="error">{error}</p>}
          {!ready ? <p>Preparing...</p> : single
            ? <div style={{ alignSelf: "center" }}><Label product={products[0]} image={images[products[0].product_id]} /></div>
            : <div className="qr-grid" style={{ maxHeight: 320, overflowY: "auto" }}>{products.map((p) => <Label key={p.product_id} product={p} image={images[p.product_id]} />)}</div>}
          <label className="field">{single ? "Number of labels" : "Labels per product"}
            <input type="number" min="1" max="100" value={copies} onChange={(e) => setCopies(e.target.value)} />
          </label>
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
            <button type="button" className="btn secondary" onClick={onClose}>Close</button>
            {single && ready && <a className="btn secondary" href={images[products[0].product_id]} download={`${productCode(products[0])}.png`}>Download</a>}
            <button type="button" className="btn" onClick={() => window.print()} disabled={!ready}>Print</button>
          </div>
        </div>
      </div>
      {ready && createPortal(
        <div className="label-sheet qr-grid">
          {products.flatMap((p) => Array.from({ length: count }, (_, i) => <Label key={`${p.product_id}-${i}`} product={p} image={images[p.product_id]} />))}
        </div>,
        document.body
      )}
    </>
  );
}
