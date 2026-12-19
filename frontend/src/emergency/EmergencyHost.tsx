import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { RedFlagOverlay } from "../components/ui/RedFlagOverlay";
import { useLang } from "../LangContext";
import { t } from "../i18n/strings";
import { speak, stopSpeaking } from "../voice/voice";
import { useEmergency } from "./EmergencyContext";

const POLL_MS = 2000;

/**
 * Renders the full-screen RedFlagOverlay whenever an emergency was reported, on any screen.
 * Speaks the instruction, polls GET /api/session/{id}/alert every 2s, switches to "Staff is coming"
 * when staff acknowledge, and closes when the alert is resolved.
 */
export function EmergencyHost() {
  const { triage, clear } = useEmergency();
  const { lang, sessionId } = useLang();
  const [acknowledged, setAcknowledged] = useState(false);
  const alertId = useRef<string | null>(null);
  const resolvedIds = useRef<Set<string>>(new Set());
  const spokenAck = useRef(false);

  const say = useCallback((ack: boolean) => {
    const url = ack ? null : triage?.spoken_instruction_url ?? null;
    void speak(t(ack ? "staffComing" : "stayHere", lang), lang, url);
  }, [lang, triage]);

  // Open: reset state and speak the instruction once.
  useEffect(() => {
    if (!triage) { stopSpeaking(); return; }
    setAcknowledged(false); spokenAck.current = false; alertId.current = null;
    say(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triage]);

  // Poll for acknowledgement or resolution.
  useEffect(() => {
    if (!triage || !sessionId) return;
    let stop = false;
    const poll = async () => {
      try {
        const a = await api.sessionAlert(sessionId);
        if (stop) return;
        // "none" after we have seen an alert means it was resolved (the backend stops listing resolved alerts).
        if (!a.alert_id) { if (alertId.current) { alertId.current = null; clear(); } return; }
        if (resolvedIds.current.has(a.alert_id)) return;
        alertId.current = a.alert_id;
        if (a.status === "acknowledged") {
          setAcknowledged(true);
          if (!spokenAck.current) { spokenAck.current = true; say(true); }
        } else if (a.status === "resolved") {
          resolvedIds.current.add(a.alert_id);
          clear();
        }
      } catch { /* keep polling; the overlay stays up */ }
    };
    void poll();
    const id = window.setInterval(poll, POLL_MS);
    return () => { stop = true; window.clearInterval(id); };
  }, [triage, sessionId, clear, say]);

  if (!triage) return null;

  /** Fallback: staff long-press on the kiosk itself. */
  const staffAck = async () => {
    try { if (alertId.current) await api.ackAlert(alertId.current, t("kioskStaffName", "en")); } catch { /* still show the state locally */ }
    setAcknowledged(true);
    if (!spokenAck.current) { spokenAck.current = true; say(true); }
  };

  return (
    <RedFlagOverlay reasons={triage.reasons} acknowledged={acknowledged}
      onReplay={() => say(acknowledged)} onStaffAcknowledge={() => void staffAck()} />
  );
}
