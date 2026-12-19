import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";

/** Hidden demo loader: long-press the top-right corner for 800ms, then pick Ravi Kumar or Lakshmi Devi. */
export function DemoButton() {
  const nav = useNavigate();
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const down = () => { timer.current = setTimeout(() => setOpen(true), 800); };
  const up = () => clearTimeout(timer.current);

  const load = async (patient: "routine" | "emergency") => {
    setBusy(true); setError(false);
    try {
      const { session_id } = await api.loadDemo(patient);
      setOpen(false);
      nav(`/doctor/${session_id}`);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div aria-hidden onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}
        className="fixed right-0 top-0 z-40 h-16 w-16 select-none" />
      {open && (
        <div role="dialog" aria-label="Demo patients" className="fixed right-4 top-4 z-50 w-72 rounded-card bg-white p-4 shadow-xl">
          <p className="mb-3 text-sm font-semibold text-ink">Demo (fake data)</p>
          <div className="flex flex-col gap-2">
            <button disabled={busy} onClick={() => load("routine")} className="min-h-12 rounded-pill bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50">Ravi Kumar, routine</button>
            <button disabled={busy} onClick={() => load("emergency")} className="min-h-12 rounded-pill bg-emergency px-4 text-sm font-semibold text-white disabled:opacity-50">Lakshmi Devi, emergency</button>
            <button onClick={() => setOpen(false)} className="min-h-10 text-sm font-medium text-text-secondary">Close</button>
          </div>
          {error && <p role="alert" className="mt-2 text-sm font-semibold text-emergency">Could not load the demo patient.</p>}
        </div>
      )}
    </>
  );
}
