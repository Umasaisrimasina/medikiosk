/** Mock document store for VITE_USE_MOCKS: per-session OCR results plus the demo patient's two documents. */
import type { AppliedCorrection, Correction, OcrResult } from "./client";

const DEMO_ROUTINE_ID = "demo-routine";
const store = new Map<string, OcrResult[]>();

/** A plain synthetic "document" image (SVG data URL) so the demo shows an image beside the data. */
function fakeImage(title: string, lines: string[]): string {
  const rows = lines.map((l, i) => `<text x="40" y="${120 + i * 70}" font-size="30" fill="#2b2b2b" font-family="serif">${l}</text>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="500" viewBox="0 0 600 500"><rect width="600" height="500" fill="#fffdf6"/><text x="40" y="60" font-size="34" font-weight="bold" fill="#8a1c1c" font-family="serif">${title}</text>${rows}<text x="40" y="470" font-size="18" fill="#888">Synthetic sample, not a real document</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function demoDocs(): OcrResult[] {
  return [
    {
      doc_id: "doc-rx", doc_type: "prescription", doc_date: "2026-10-15", prescriber: "Dr. S. Rao",
      image_url: fakeImage("Rx  Dr. S. Rao", ["Tab Metformin ___ BD", "Tab Amlodipine 5 mg OD", "Dx: Type 2 DM"]),
      medications: [
        { name: "Metformin", dose: null, frequency: "BD", duration: "30 days", route: "oral", confidence: 0.41, uncertain: true, alternatives: ["500 mg", "850 mg"], bbox: [110, 60, 200, 700] },
        { name: "Amlodipine", dose: "5 mg", frequency: "OD", duration: "30 days", route: "oral", confidence: 0.92, uncertain: false, alternatives: [], bbox: [250, 60, 340, 700] },
      ],
      labs: [], diagnoses: [{ text: "Type 2 Diabetes Mellitus", confidence: 0.9, uncertain: false, bbox: null }],
      warnings: ["One medicine dose was unreadable and left blank for the doctor to verify."],
    },
    {
      doc_id: "doc-lab", doc_type: "lab_report", doc_date: "2026-11-02", prescriber: null,
      image_url: fakeImage("Lab report", ["HbA1c 8.2 %  (4.0-5.6)", "Hemoglobin 10.2 g/dL", "Creatinine 0.9 mg/dL"]),
      medications: [], diagnoses: [], warnings: [],
      labs: [
        { test: "HbA1c", value: "8.2", unit: "%", ref_range: "4.0-5.6", ref_range_source: "report", abnormal: "high", confidence: 0.96, uncertain: false, bbox: null },
        { test: "Hemoglobin", value: "10.2", unit: "g/dL", ref_range: "13.0-17.0", ref_range_source: "fallback", abnormal: "low", confidence: 0.88, uncertain: false, bbox: null },
        { test: "Creatinine", value: "0.9", unit: "mg/dL", ref_range: "0.7-1.3", ref_range_source: "report", abnormal: "normal", confidence: 0.5, uncertain: true, bbox: null },
      ],
    },
  ];
}

/** Remember a document the kiosk scanned in this browser session. */
export function registerMockDoc(sessionId: string, doc: OcrResult): void {
  store.set(sessionId, [...(store.get(sessionId) ?? []), doc]);
}

/** Mock of the (assumed) documents list for a session. */
export function mockDocuments(sessionId: string): OcrResult[] {
  if (sessionId === DEMO_ROUTINE_ID && !store.has(sessionId)) store.set(sessionId, demoDocs());
  return store.get(sessionId) ?? [];
}

/** Mock of PUT /api/documents/{id}: echoes each correction as applied and verified. */
export function mockUpdateDocument(docId: string, corrections: Correction[]): { ok: boolean; doc_id: string; applied: AppliedCorrection[] } {
  const timestamp = new Date().toISOString();
  return { ok: true, doc_id: docId, applied: corrections.map((c) => ({ ...c, verified: true, by: "doctor", timestamp })) };
}
