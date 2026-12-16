"use client";

import { useEffect, useRef, useState } from "react";

// Reads barcodes and QR codes with the camera, then calls onScan(code) once
export default function QrScanner({ onScan, onClose }) {
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(true);

  // Fallback when the live camera cannot focus: read the code from a photo
  async function readPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const reader = new Html5Qrcode("photo-reader", { verbose: false });
      const text = await reader.scanFile(file, false);
      onScanRef.current(text.trim());
    } catch {
      setError("Code-ka sawirka lagama akhrin karo. Qaado sawir cad oo dhow.");
    }
  }

  useEffect(() => {
    let scanner;
    let cancelled = false;
    let scanned = false;

    async function stop() {
      try {
        if (scanner?.isScanning) await scanner.stop();
        scanner?.clear();
      } catch (e) {
        console.error("Scanner stop error:", e);
      }
    }

    const ready = (async () => {
      const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import("html5-qrcode");
      if (cancelled) return;
      scanner = new Html5Qrcode("barcode-reader", {
        formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.QR_CODE],
        verbose: false,
      });
      await scanner.start(
        { facingMode: "environment" },
        // A large box suits both wide barcodes and square QR codes
        {
          fps: 10,
          // Ask for a sharp HD picture; the default is only 640x480
          videoConstraints: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
          qrbox: (w, h) => ({ width: Math.floor(w * 0.85), height: Math.floor(h * 0.7) }),
        },
        (text) => {
          if (scanned || cancelled) return;
          scanned = true;
          onScanRef.current(text.trim());
        },
        () => {}
      );
      if (!cancelled) setStarting(false);
    })().catch((err) => {
      console.error(err);
      if (cancelled) return;
      setStarting(false);
      setError("Camera lama furin. Hubi inaad oggolaatay Camera permission-ka, kuna isticmaal localhost ama HTTPS.");
    });

    return () => {
      cancelled = true;
      ready.then(stop); // also turns the camera off if it was still starting
    };
  }, []);

  return (
    <div className="modal-backdrop" style={{ zIndex: 10000 }}>
      <div className="modal" style={{ maxWidth: 760 }} role="dialog" aria-modal="true" aria-label="Camera scanner">
        <h3>Scan Barcode ama QR</h3>
        <p style={{ color: "var(--muted)", fontSize: 14 }}>Camera-ga ku jeedi code-ka alaabta.</p>
        <div id="barcode-reader" style={{ width: "100%", minHeight: 150 }} />
        {starting && <p style={{ textAlign: "center", fontSize: 14 }}>Camera-ga waa la furayaa...</p>}
        {error && <p className="error">{error}</p>}
        <p style={{ color: "var(--muted)", fontSize: 14 }}>Haddii uu akhrin waayo: 15–25 cm u jirso, iftiin ku filan ku qabso, ama sawir ka qaad.</p>
        <label className="field">Sawir ka akhri (photo)
          <input type="file" accept="image/*" onChange={readPhoto} />
        </label>
        <div id="photo-reader" style={{ display: "none" }} />
        <button type="button" className="btn" onClick={onClose}>Xir Scanner-ka</button>
      </div>
    </div>
  );
}
