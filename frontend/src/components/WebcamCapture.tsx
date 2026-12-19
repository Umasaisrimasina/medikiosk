import { useEffect, useRef, useState } from "react";
import { PillButton } from "./ui/PillButton";
import { useLang } from "../LangContext";
import { t } from "../i18n/strings";

/** Laptop webcam capture: shows a live preview, and Take photo returns a JPEG File for upload. */
export function WebcamCapture({ onCapture, onClose }: { onCapture: (f: File) => void; onClose: () => void }) {
  const { lang } = useLang();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: "environment" } }).then((s) => {
      if (!live) { s.getTracks().forEach((x) => x.stop()); return; }
      stream.current = s;
      if (video.current) video.current.srcObject = s;
    }).catch(() => setFailed(true));
    if (!navigator.mediaDevices) setFailed(true);
    return () => { live = false; stream.current?.getTracks().forEach((x) => x.stop()); };
  }, []);

  const snap = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) onCapture(new File([b], "photo.jpg", { type: "image/jpeg" })); }, "image/jpeg", 0.9);
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4">
      <div className="w-full max-w-xl space-y-4 rounded-card bg-surface p-5 shadow-float">
        {failed ? <p role="alert" className="text-base font-semibold text-emergency">{t("cameraFailed", lang)}</p>
          : <video ref={video} autoPlay playsInline muted className="aspect-video w-full rounded-tile bg-ink object-cover" />}
        <div className="flex gap-3">
          {!failed && <PillButton size="md" fullWidth onClick={snap}>{t("takePhoto", lang)}</PillButton>}
          <PillButton variant="secondary" size="md" fullWidth onClick={onClose}>{t("close", lang)}</PillButton>
        </div>
      </div>
    </div>
  );
}
