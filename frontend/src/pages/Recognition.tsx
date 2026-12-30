import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, CircleHelp, LoaderCircle, ScanFace, ShieldCheck, Sparkles } from "lucide-react";
import { useCamera } from "../hooks/useCamera";
import { api } from "../services/api";
import type { RecognitionResult } from "../types/api";

export function Recognition() {
  const { videoRef, active, cameraError, start, stop, capture } = useCamera();
  const [result, setResult] = useState<RecognitionResult | null>(null);
  const [requestError, setRequestError] = useState("");
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const busyRef = useRef(false);

  const detect = useCallback(async () => {
    if (busyRef.current) return;
    const image = capture();
    if (!image) return;
    busyRef.current = true;
    setBusy(true);
    setRequestError("");
    try {
      const response = await api.recognize(image);
      setResult(response);
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (canvas && video) {
        canvas.width = video.clientWidth;
        canvas.height = video.clientHeight;
        const context = canvas.getContext("2d");
        if (context) {
          context.clearRect(0, 0, canvas.width, canvas.height);
          const scaleX = canvas.width / video.videoWidth;
          const scaleY = canvas.height / video.videoHeight;
          response.faces.forEach((face) => {
            const [x, y, width, height] = face.box;
            const drawX = canvas.width - (x + width) * scaleX;
            context.strokeStyle = face.status === "known" ? "#79f2c0" : "#ffbc70";
            context.lineWidth = 2;
            context.strokeRect(drawX, y * scaleY, width * scaleX, height * scaleY);
            context.fillStyle = face.status === "known" ? "#79f2c0" : "#ffbc70";
            context.fillRect(drawX, y * scaleY - 23, Math.min(190, width * scaleX), 22);
            context.fillStyle = "#0c1018";
            context.font = "600 12px Inter, sans-serif";
            context.fillText(face.name ?? "Unknown", drawX + 7, y * scaleY - 8);
          });
        }
      }
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Recognition request failed.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [capture, videoRef]);

  useEffect(() => {
    if (!active || !auto) return;
    const interval = window.setInterval(() => { void detect(); }, 1800);
    return () => window.clearInterval(interval);
  }, [active, auto, detect]);
  useEffect(() => {
    if (!active) {
      setAuto(false);
      setResult(null);
      setRequestError("");
      const context = canvasRef.current?.getContext("2d");
      if (context && canvasRef.current) context.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  }, [active]);
  useEffect(() => () => stop(), [stop]);

  return <div className="recognition-layout">
    <section className="panel camera-panel">
      <div className="camera-panel-head"><div><div className="section-kicker">CAMERA INPUT</div><h2>Live camera</h2></div><div className={`camera-state ${active ? "camera-state-on" : ""}`}><span />{active ? "Camera active" : "Camera off"}</div></div>
      <div className={`camera-stage ${active ? "camera-stage-active" : ""}`}>
        <video ref={videoRef} className="camera-video" playsInline muted aria-label="Live camera preview" />
        <canvas ref={canvasRef} className="camera-overlay" />
        {!active && <div className="camera-placeholder"><div className="camera-placeholder-icon"><Camera size={24} /></div><strong>Your camera preview</strong><span>Camera access starts only when you choose to begin.</span></div>}
        {active && <div className="camera-corner camera-corner-tl" />}
        {active && <div className="camera-corner camera-corner-tr" />}
        {active && <div className="camera-corner camera-corner-bl" />}
        {active && <div className="camera-corner camera-corner-br" />}
        {active && <div className="camera-live-tag"><i /> LIVE</div>}
      </div>
      {cameraError && <div className="inline-error"><CircleHelp size={15} />{cameraError}</div>}
      {requestError && <div className="inline-error"><CircleHelp size={15} />{requestError}</div>}
      <div className="camera-controls">
        {!active ? <button className="button button-primary" onClick={() => void start()}><Camera size={16} /> Enable camera</button> : <>
          <button className="button button-primary" onClick={() => void detect()} disabled={busy}><ScanFace size={16} /> {busy ? "Scanning…" : "Scan this frame"}</button>
          <button className={`button ${auto ? "button-active" : "button-secondary"}`} onClick={() => { setAuto((value) => !value); setResult(null); }}>{auto ? <><Sparkles size={16} /> Auto scan on</> : <><Sparkles size={16} /> Enable auto scan</>}</button>
          <button className="button button-quiet" onClick={stop}><CameraOff size={16} /> Stop camera</button>
        </>}
      </div>
      <div className="camera-privacy-note"><ShieldCheck size={14} /><span>Frames are processed only after a scan request. Video is not recorded or stored.</span></div>
    </section>
    <aside className="recognition-side">
      <section className="panel result-panel">
        <div className="panel-heading"><div><div className="section-kicker">ANALYSIS</div><h2>Recognition result</h2></div><div className="result-spark"><Sparkles size={16} /></div></div>
        {busy && <div className="result-state"><LoaderCircle size={21} className="spin" /><strong>Analyzing frame</strong><span>Detecting and comparing face embeddings…</span></div>}
        {!busy && !result && <div className="result-state"><div className="result-empty-icon"><ScanFace size={21} /></div><strong>Ready when you are</strong><span>Enable the camera, then scan a frame to identify consenting enrolled users.</span></div>}
        {!busy && result && !result.faces.length && <div className="result-state"><div className="result-empty-icon"><ScanFace size={21} /></div><strong>No face detected</strong><span>Try improving the lighting and face the camera directly.</span></div>}
        {!busy && result?.faces.map((face, i) => <div className={`match-card ${face.status === "known" ? "match-known" : "match-unknown"}`} key={i}>
          <div className={`match-avatar ${face.status === "known" ? "match-avatar-known" : ""}`}><ScanFace size={22} /></div><div className="match-main"><span className={`status-pill status-${face.status}`}>{face.status === "known" ? "Verified match" : "Unknown person"}</span><strong>{face.name ?? "No enrolled match"}</strong>{face.user_id && <span className="match-id">ID · {face.user_id}</span>}</div>
          {face.similarity !== null && <div className="match-score"><strong>{Math.round(face.similarity * 100)}<small>%</small></strong><span>similarity</span></div>}
        </div>)}
        {result && <div className="result-metadata"><span>{result.faces.length} face{result.faces.length === 1 ? "" : "s"} detected</span><span>{result.processing_ms} ms</span></div>}
      </section>
      <section className="threshold-card"><div className="threshold-title"><div className="threshold-icon"><ShieldCheck size={16} /></div><div><strong>Similarity threshold</strong><span>Configured by workspace admin</span></div></div><div className="threshold-status"><span>Unknown-match cutoff</span><strong>Managed in Analytics</strong></div><p>A similarity score is a comparison metric—not a probability or proof of identity.</p></section>
      <div className="safety-callout"><ShieldCheck size={16} /><span>Use only with people who have explicitly agreed to enrollment. Unknown faces are not identified.</span></div>
    </aside>
  </div>;
}
