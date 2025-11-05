"use client";

export const dynamic = 'force-dynamic';

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type MediaItem = { url: string; kind: "image" | "video" };

const DEFAULT_SCRIPT = `Ferrari. 2026. A new era for Formula One.

With the incoming 2026 regulations, everything changes: more electrification, active aerodynamics, and a reset that rewards efficiency and agility.

For Maranello, this is a fresh canvas. A lighter, more responsive package. Smarter energy deployment. And aero that adapts, corner to corner.

Expect aggressive packaging, razor-sharp front end, and a car designed around balance ? not just brute downforce. Power unit strategy becomes chess at 300 kilometers an hour.

If Ferrari nails correlation and execution, this could be the season that flips the script.

Ferrari. Ready for 2026. The prancing horse ? charging into the future.`;

function parseMedia(urls: string): MediaItem[] {
  return urls
    .split(/\n|,/) // newline or comma
    .map((u) => u.trim())
    .filter(Boolean)
    .map((u) => {
      const isVideo = /(\.mp4|\.webm|\.m3u8|youtube\.com|youtu\.be|vimeo\.com|\/video)/i.test(u);
      return { url: u, kind: isVideo ? "video" : "image" } as MediaItem;
    });
}

function useBritishMaleVoice() {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  useEffect(() => {
    const pick = () => {
      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find((v) => /en-GB/i.test(v.lang) && /male|George|Daniel|Google UK English Male/i.test(v.name));
      const alt = voices.find((v) => /en-GB/i.test(v.lang));
      setVoice(preferred || alt || null);
    };
    pick();
    if (typeof window !== "undefined") {
      window.speechSynthesis.onvoiceschanged = pick;
    }
  }, []);
  return voice;
}

export default function Page() {
  const [script, setScript] = useState(DEFAULT_SCRIPT);
  const [mediaInput, setMediaInput] = useState("");
  const [duration, setDuration] = useState(45);
  const [isPlaying, setIsPlaying] = useState(false);
  const [recording, setRecording] = useState<{
    blob?: Blob;
    url?: string;
    error?: string;
  }>({});

  const voice = useBritishMaleVoice();
  const stageRef = useRef<HTMLDivElement>(null);
  const mediaItems = useMemo(() => parseMedia(mediaInput), [mediaInput]);

  const segments = useMemo(() => {
    const sentences = script
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const total = Math.max(duration, 5);
    const per = Math.max(2.5, total / sentences.length);
    return sentences.map((text, idx) => ({
      text,
      start: Math.min(Math.round(idx * per), total - 1),
      end: Math.min(Math.round((idx + 1) * per), total),
    }));
  }, [script, duration]);

  const playTTS = useCallback(async (fullText: string) => {
    if (!("speechSynthesis" in window)) return;
    const utter = new SpeechSynthesisUtterance(fullText);
    if (voice) utter.voice = voice;
    utter.rate = 1.02;
    utter.pitch = 1.0;
    utter.volume = 1.0;
    return new Promise<void>((resolve) => {
      utter.onend = () => resolve();
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    });
  }, [voice]);

  const stopTTS = useCallback(() => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const startPlayback = useCallback(async () => {
    setIsPlaying(true);
    await playTTS(script);
    setIsPlaying(false);
  }, [playTTS, script]);

  const startRecording = useCallback(async () => {
    try {
      setRecording({});
      // Ask to capture this tab with audio. User should select the current tab.
      // This captures visuals + audio (including WebAudio + TTS) rendered by the tab.
      // Important: Many browsers require a user gesture; tied to this button.
      // @ts-ignore
      const sysStream: MediaStream = await (navigator.mediaDevices as any).getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      });

      const recorder = new MediaRecorder(sysStream, { mimeType: "video/webm;codecs=vp9,opus" });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        setRecording({ blob, url });
      };

      recorder.start();
      setIsPlaying(true);
      await playTTS(script);

      // Ensure total duration ~ requested duration if TTS ends early/late
      await new Promise((r) => setTimeout(r, Math.max(0, duration * 1000)));

      setIsPlaying(false);
      recorder.stop();
      sysStream.getTracks().forEach((t) => t.stop());
    } catch (e: any) {
      setRecording({ error: e?.message || "Recording failed" });
      setIsPlaying(false);
      stopTTS();
    }
  }, [duration, playTTS, script, stopTTS]);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "360px 1fr", minHeight: "100vh" }}>
      <aside style={{ padding: 16, borderRight: "1px solid #20202a" }}>
        <h2 style={{ marginTop: 0 }}>Ferrari 2026 Shorts Generator</h2>
        <div style={{ fontSize: 12, opacity: 0.85, marginBottom: 12 }}>
          Provide image/video URLs (from X, Ferrari, articles). The app will play a British male voiceover and can record this tab to a 45s WebM. Ensure you have rights to use any media you include.
        </div>

        <label style={{ fontWeight: 600 }}>Duration (seconds)</label>
        <input type="number" value={duration} onChange={(e) => setDuration(Math.max(5, Number(e.target.value) || 45))} style={{ width: "100%", margin: "6px 0 12px", padding: 8, background: "#121219", color: "#fff", border: "1px solid #2a2a36", borderRadius: 8 }} />

        <label style={{ fontWeight: 600 }}>Script</label>
        <textarea value={script} onChange={(e) => setScript(e.target.value)} rows={10} style={{ width: "100%", margin: "6px 0 12px", padding: 8, background: "#121219", color: "#fff", border: "1px solid #2a2a36", borderRadius: 8 }} />

        <label style={{ fontWeight: 600 }}>Media URLs (one per line)</label>
        <textarea placeholder={`https://example.com/ferrari-concept.jpg\nhttps://example.com/f1-clip.mp4`} value={mediaInput} onChange={(e) => setMediaInput(e.target.value)} rows={6} style={{ width: "100%", margin: "6px 0 12px", padding: 8, background: "#121219", color: "#fff", border: "1px solid #2a2a36", borderRadius: 8 }} />

        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={startPlayback} disabled={isPlaying} style={{ flex: 1, padding: "10px 12px", background: isPlaying ? "#2a2a36" : "#e10600", color: "white", border: "none", borderRadius: 8, cursor: isPlaying ? "not-allowed" : "pointer", fontWeight: 700 }}>Play Voice</button>
          <button onClick={stopTTS} disabled={!isPlaying} style={{ padding: "10px 12px", background: "#2a2a36", color: "white", border: "none", borderRadius: 8, cursor: !isPlaying ? "not-allowed" : "pointer", fontWeight: 700 }}>Stop</button>
        </div>

        <div style={{ height: 8 }} />
        <button onClick={startRecording} disabled={isPlaying} style={{ width: "100%", padding: "12px 14px", background: "#00b67a", color: "#0b0b0f", border: "none", borderRadius: 8, cursor: isPlaying ? "not-allowed" : "pointer", fontWeight: 800 }}>Record 45s Video (choose This Tab)</button>

        {recording.url && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>Download</div>
            <a href={recording.url} download={`ferrari-2026-shorts.webm`} style={{ color: "#61dafb" }}>Download WebM</a>
          </div>
        )}
        {recording.error && (
          <div style={{ marginTop: 12, color: "#ff7b7b" }}>{recording.error}</div>
        )}

        <div style={{ marginTop: 16, fontSize: 11, opacity: 0.7 }}>
          Tip: Include vertical-friendly media. The preview on the right shows the exact 9:16 framing captured during recording.
        </div>
      </aside>

      <main style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
        <div ref={stageRef} style={{ position: "relative", width: 360, height: 640, background: "#0c0c12", borderRadius: 12, overflow: "hidden", border: "1px solid #20202a" }}>
          {/* Media carousel */}
          <MediaStage media={mediaItems} playing={isPlaying} />
          {/* Captions overlay */}
          <CaptionOverlay segments={segments} playing={isPlaying} />
          {/* Top-left bug */}
          <div style={{ position: "absolute", top: 10, left: 10, background: "rgba(12,12,18,0.6)", padding: "6px 10px", borderRadius: 999, border: "1px solid #2a2a36", fontSize: 12, fontWeight: 700 }}>
            Ferrari 2026 ? Concept
          </div>
        </div>
      </main>
    </div>
  );
}

function MediaStage({ media, playing }: { media: MediaItem[]; playing: boolean }) {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (!playing || media.length === 0) return;
    setIdx(0);
    const id = setInterval(() => {
      setIdx((i) => (i + 1) % media.length);
    }, 4000);
    return () => clearInterval(id);
  }, [playing, media.length]);

  const current = media[idx];
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {current ? (
        current.kind === "image" ? (
          <ImageFill key={current.url} src={current.url} alt="media" />
        ) : (
          <VideoFill key={current.url} src={current.url} playing={playing} />
        )
      ) : (
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#7a7a85" }}>
          Add media URLs to preview
        </div>
      )}
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 40%, rgba(0,0,0,0.35) 100%)" }} />
    </div>
  );
}

function ImageFill({ src, alt }: { src: string; alt: string }) {
  // Use native img to avoid Next/Image domain restrictions during external capture
  return (
    <img src={src} alt={alt} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
  );
}

function VideoFill({ src, playing }: { src: string; playing: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (playing) {
      v.play().catch(() => void 0);
    } else {
      v.pause();
    }
  }, [playing]);
  return (
    <video ref={ref} src={src} muted playsInline loop style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", background: "#0c0c12" }} />
  );
}

function CaptionOverlay({ segments, playing }: { segments: { text: string; start: number; end: number }[]; playing: boolean }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let id: any;
    if (playing) {
      const t0 = performance.now();
      id = setInterval(() => setT((performance.now() - t0) / 1000), 100);
    } else {
      setT(0);
    }
    return () => clearInterval(id);
  }, [playing]);

  const active = segments.find((s) => t >= s.start && t < s.end) || segments[0];
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 16, display: "grid", gap: 8 }}>
      <div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.2, textShadow: "0 2px 14px rgba(0,0,0,0.6)" }}>{active?.text}</div>
      <div style={{ height: 6, background: "rgba(255,255,255,0.2)", borderRadius: 999 }}>
        <div style={{ height: 6, background: "#e10600", width: `${Math.min(100, ((t - (active?.start ?? 0)) / Math.max(0.01, (active?.end ?? 1) - (active?.start ?? 0))) * 100)}%`, borderRadius: 999 }} />
      </div>
    </div>
  );
}
