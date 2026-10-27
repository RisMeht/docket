"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Camera, Download, X } from "@/components/icons";
import { RECORDING_MAX_BYTES, recordingMime, type RecordingKind } from "@/lib/media-recording";

/** Capture stays on the device. The parent handles a separate, explicit
 * Turn in action; opening this component never requests device access. */
export function MediaRecorderPanel({ value, onChange, disabled }: { value: File | null; onChange: (file: File | null) => void; disabled: boolean }) {
  const [kind, setKind] = useState<RecordingKind>("audio");
  const [pending, setPending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const liveVideo = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  const discard = useRef(false);
  const cancelled = useRef(false);
  const generation = useRef(0);
  const startedAt = useRef(0);
  const previewRef = useCallback((node: HTMLMediaElement | null) => {
    if (!node || !value) return;
    const url = URL.createObjectURL(value);
    node.src = url;
    return () => { node.pause(); node.removeAttribute("src"); URL.revokeObjectURL(url); };
  }, [value]);
  const downloadRef = useCallback((node: HTMLAnchorElement | null) => {
    if (!node || !value) return;
    const url = URL.createObjectURL(value);
    node.href = url;
    return () => URL.revokeObjectURL(url);
  }, [value]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelled.current = true;
      if (recorder.current?.state !== "inactive") recorder.current?.stop();
      stream.current?.getTracks().forEach(track => track.stop());
    };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt.current) / 1000);
      setSeconds(elapsed);
      if (elapsed >= 20 * 60) {
        stop();
        setError("Recording stopped at 20 minutes. You can review and save it below.");
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [recording]);
  useEffect(() => {
    if (recording && liveVideo.current) {
      liveVideo.current.srcObject = stream.current;
      void liveVideo.current.play().catch(() => {});
    }
  }, [recording]);

  function stop() {
    const capture = recorder.current;
    if (capture && capture.state !== "inactive") capture.stop();
  }

  async function start() {
    if (disabled || pending || recording) return;
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("This browser can't record here. Choose an audio or video file below instead.");
      return;
    }
    setPending(true);
    const attempt = ++generation.current;
    cancelled.current = false;
    discard.current = false;
    try {
      const device = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } : false });
      if (!mounted.current || cancelled.current || generation.current !== attempt) { device.getTracks().forEach(track => track.stop()); return; }
      stream.current = device;
      const candidates = kind === "video" ? ["video/webm;codecs=vp8,opus", "video/mp4", "video/webm"] : ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"];
      const mimeType = candidates.find(type => MediaRecorder.isTypeSupported(type));
      const capture = new MediaRecorder(device, { ...(mimeType ? { mimeType } : {}), ...(kind === "video" ? { videoBitsPerSecond: 2_000_000 } : { audioBitsPerSecond: 128_000 }) });
      recorder.current = capture;
      const chunks: Blob[] = [];
      let bytes = 0;
      capture.ondataavailable = event => {
        if (event.data.size) { chunks.push(event.data); bytes += event.data.size; }
        if (bytes > RECORDING_MAX_BYTES && capture.state === "recording") capture.stop();
      };
      capture.onerror = () => {
        if (generation.current !== attempt) { device.getTracks().forEach(track => track.stop()); return; }
        discard.current = true;
        if (capture.state !== "inactive") capture.stop();
        device.getTracks().forEach(track => track.stop());
        if (mounted.current && generation.current === attempt) { setRecording(false); setError("Recording stopped unexpectedly. Try again or choose a saved recording."); }
      };
      capture.onstop = () => {
        device.getTracks().forEach(track => track.stop());
        if (stream.current === device) stream.current = null;
        if (generation.current !== attempt) return;
        if (mounted.current) setRecording(false);
        if (discard.current) return;
        if (!bytes || bytes > RECORDING_MAX_BYTES) { if (mounted.current) setError("This recording couldn't be saved. Try a shorter recording."); return; }
        const type = capture.mimeType || chunks[0]?.type || (kind === "audio" ? "audio/webm" : "video/webm");
        const extension = type.includes("mp4") ? (kind === "audio" ? "m4a" : "mp4") : type.includes("ogg") ? "ogg" : "webm";
        onChange(new File(chunks, `Recording ${new Date().toISOString().replace(/[:.]/g, "-")}.${extension}`, { type }));
      };
      capture.start(1000);
      startedAt.current = Date.now();
      setSeconds(0);
      setRecording(true);
    } catch (error) {
      if (generation.current !== attempt) return;
      stream.current?.getTracks().forEach(track => track.stop());
      stream.current = null;
      if (mounted.current && !cancelled.current) setError(error instanceof DOMException && error.name === "NotAllowedError" ? "Microphone or camera access wasn't allowed. Allow it in your browser's site settings, or choose a saved recording below." : "Couldn't open your microphone or camera. Check that it’s connected and try again.");
    } finally {
      if (mounted.current && generation.current === attempt) setPending(false);
    }
  }

  function choose(file?: File) {
    if (!file) return;
    const type = recordingMime(file.name, file.type);
    if (!type || file.size === 0 || file.size > RECORDING_MAX_BYTES) { setError("Choose an audio or video file under 500 MB."); return; }
    setError(null);
    onChange(type === file.type ? file : new File([file], file.name, { type, lastModified: file.lastModified }));
  }

  return <div className="flex min-w-0 flex-col gap-3">
    {value ? <>
      {value.type.startsWith("video/") ? <video ref={previewRef} controls playsInline className="max-h-56 w-full rounded-[16px] bg-black" aria-label="Review your video recording" /> : <audio ref={previewRef} controls className="w-full" aria-label="Review your audio recording" />}
      <p className="break-words text-[12px] text-foreground-muted">{value.name} · {(value.size / 1024 / 1024).toFixed(1)} MB</p>
      <div className="flex flex-wrap gap-2">
        <a ref={downloadRef} download={value.name} className="glass-control inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-[13px] font-semibold"><Download className="size-4" />Save a copy</a>
        <button type="button" disabled={disabled} onClick={() => onChange(null)} className="glass-control inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-[13px] font-semibold disabled:opacity-50"><X className="size-4" />Record again</button>
      </div>
      <p className="text-[12px] leading-relaxed text-foreground-muted">Play it back, then choose Turn in below. Your recording stays on this device until you send it.</p>
    </> : <>
      {recording && kind === "video" && <video ref={liveVideo} muted playsInline className="aspect-video w-full rounded-[16px] bg-black" aria-label="Live camera preview" />}
      {recording ? <div className="glass-control flex items-center justify-between gap-3 rounded-[18px] p-4">
        <span className="flex items-center gap-2 text-[14px] font-semibold tabular-nums"><span className="size-2 rounded-full bg-danger" aria-hidden />Recording {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
        <button type="button" onClick={stop} className="min-h-11 rounded-full bg-accent px-4 text-[14px] font-semibold text-accent-foreground">Stop & review</button>
      </div> : <>
        <div className="flex gap-2" role="group" aria-label="Recording type">
          {(["audio", "video"] as const).map(type => <button key={type} type="button" disabled={disabled || pending} aria-pressed={kind === type} onClick={() => setKind(type)} className={`glass-control flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full text-[14px] font-semibold disabled:opacity-50 ${kind === type ? "bg-accent-soft text-accent" : "text-foreground-muted"}`}>{type === "audio" ? <Mic className="size-4" /> : <Camera className="size-4" />}{type === "audio" ? "Voice" : "Video"}</button>)}
        </div>
        <button type="button" disabled={disabled || pending} onClick={() => void start()} className="drop-zone min-h-28 disabled:opacity-50"><Mic className="size-7 text-accent" /><span className="text-[16px] font-semibold">{pending ? "Waiting for permission…" : `Record ${kind === "audio" ? "your voice" : "a video"}`}</span><span className="text-[13px] text-foreground-muted">Record, review, then turn it in.</span></button>
      </>}
      {(recording || pending) && <button type="button" onClick={() => { generation.current++; cancelled.current = true; discard.current = true; if (recorder.current?.state !== "inactive") recorder.current?.stop(); stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; setPending(false); setRecording(false); }} className="min-h-10 text-[13px] font-semibold text-foreground-muted">Cancel recording</button>}
      {!recording && <button type="button" disabled={disabled || pending} onClick={() => input.current?.click()} className="glass-control min-h-11 rounded-full px-3 text-[13px] font-semibold disabled:opacity-50">Choose a saved audio or video</button>}
      <input ref={input} type="file" accept="audio/*,video/*,.m4a,.mp3,.wav,.mp4,.mov,.webm" className="hidden" aria-label="Choose a saved recording" onChange={event => { choose(event.target.files?.[0]); event.target.value = ""; }} />
      <p className="text-[12px] leading-relaxed text-foreground-muted">Microphone or camera access is requested only when you press Record. Up to 20 minutes here, or choose a file under 500 MB.</p>
    </>}
    {error && <p role="alert" className="rounded-[14px] bg-overlay-hover px-3 py-2 text-[13px] leading-relaxed text-foreground">{error}</p>}
  </div>;
}
