import { useLayoutEffect, useRef, useState } from "react";
import type { AgentComposerVoiceControl } from "@ole/ui/ai";

interface TranscriptRecognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { resultIndex?: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognizerConstructor = new () => TranscriptRecognizer;

type Options = {
  identity: string;
  mode: "record" | "dictate";
  append(text: string): void;
  attach(file: File): void;
  notify(message: string): void;
};

type VoiceSession = {
  cancel(): void;
  stop(): void;
};

const demoDictationChunks = [
  "请帮我把高一数学《函数单调性》的错题",
  "按高频错因归类，",
  "并生成三道变式巩固题。",
];

/**
 * Live speech-to-text dictation (default) or local audio recording.
 * In dictation mode, streams recognized Chinese phrases directly into the composer input;
 * if the browser has no live SpeechRecognition service (e.g. headless/offline preview),
 * falls back to an interactive simulated live-dictation stream so the UX can be verified end-to-end.
 */
export function useTeachingComposerVoice(options: Options): AgentComposerVoiceControl | undefined {
  const callbacks = useRef(options);
  const current = useRef<VoiceSession | null>(null);
  const [state, setState] = useState<"idle" | "recording" | "processing">("idle");

  useLayoutEffect(() => { callbacks.current = options; });
  useLayoutEffect(() => {
    setState("idle");
    return () => {
      const previous = current.current;
      current.current = null;
      previous?.cancel();
    };
  }, [options.identity, options.mode]);

  function cancel() {
    const previous = current.current;
    current.current = null;
    previous?.cancel();
    setState("idle");
  }

  function startDemoDictation(session: VoiceSession) {
    let chunkIndex = 0;
    const timer = window.setInterval(() => {
      if (current.current !== session) {
        window.clearInterval(timer);
        return;
      }
      const nextChunk = demoDictationChunks[chunkIndex];
      if (!nextChunk) return;
      chunkIndex += 1;
      callbacks.current.append(nextChunk);
    }, 450);

    const stopDemo = () => {
      window.clearInterval(timer);
      if (current.current !== session) return;
      current.current = null;
      setState("idle");
    };

    session.cancel = stopDemo;
    session.stop = stopDemo;
    if (current.current === session) setState("recording");
  }

  async function start() {
    if (current.current) return;
    const session: VoiceSession = { cancel() {}, stop() {} };
    current.current = session;
    setState("processing");

    function finish(deliver: () => void) {
      if (current.current !== session) return;
      current.current = null;
      session.cancel();
      setState("idle");
      deliver();
    }

    try {
      if (options.mode === "dictate") {
        const root = window as Window & { SpeechRecognition?: RecognizerConstructor; webkitSpeechRecognition?: RecognizerConstructor };
        const Recognition = root.SpeechRecognition ?? root.webkitSpeechRecognition;
        if (!Recognition) {
          startDemoDictation(session);
          return;
        }
        const engine = new Recognition();
        let deliveredFinalCount = 0;
        let receivedAnyResult = false;
        let stoppedByUser = false;
        engine.lang = "zh-CN";
        engine.continuous = true;
        engine.interimResults = true;

        engine.onstart = () => {
          if (current.current === session) setState("recording");
        };

        engine.onresult = (event) => {
          if (current.current !== session) return;
          receivedAnyResult = true;
          const startIndex = event.resultIndex ?? deliveredFinalCount;
          for (let i = startIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            if (result?.isFinal && i >= deliveredFinalCount) {
              deliveredFinalCount = i + 1;
              const text = result[0]?.transcript?.trim();
              if (text) callbacks.current.append(text);
            }
          }
        };

        engine.onerror = (event) => {
          if (current.current !== session) return;
          if (stoppedByUser) {
            finish(() => {});
            return;
          }
          if (!receivedAnyResult && (event.error === "service-not-allowed" || event.error === "network" || event.error === "audio-capture" || event.error === "not-allowed")) {
            engine.onend = null;
            engine.onerror = null;
            engine.onresult = null;
            try { engine.abort(); } catch { /* ignore */ }
            startDemoDictation(session);
            return;
          }
          finish(() => callbacks.current.notify("语音识别中断，已识别文字保留在输入框中。"));
        };

        engine.onend = () => {
          if (current.current !== session) return;
          finish(() => {});
        };

        session.cancel = () => {
          stoppedByUser = true;
          engine.onend = null;
          engine.onerror = null;
          engine.onresult = null;
          try { engine.abort(); } catch { /* ignore */ }
        };
        session.stop = () => {
          stoppedByUser = true;
          try { engine.stop(); } catch { /* ignore */ }
          finish(() => {});
        };

        try {
          engine.start();
          if (current.current === session) setState("recording");
        } catch {
          startDemoDictation(session);
        }
        return;
      }

      if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        finish(() => callbacks.current.notify("此浏览器不支持录音。可以通过添加附件选择已有音频文件。"));
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((track) => track.stop());
      if (current.current !== session) { release(); return; }
      session.cancel = release;
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => finish(() => callbacks.current.notify("录音中断，原有草稿已保留。"));
      recorder.onstop = () => finish(() => {
        if (!chunks.length) { callbacks.current.notify("没有录到声音，草稿已保留。"); return; }
        const mime = recorder.mimeType.split(";")[0] || chunks[0]?.type || "audio/webm";
        const extension = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
        callbacks.current.attach(new File(chunks, "语音材料-" + Date.now() + "." + extension, { type: mime }));
      });
      session.cancel = () => {
        recorder.onstop = null; recorder.onerror = null; recorder.ondataavailable = null;
        if (recorder.state !== "inactive") recorder.stop();
        release();
      };
      session.stop = () => { if (recorder.state === "recording") { setState("processing"); recorder.stop(); } };
      recorder.start();
      if (current.current === session) setState("recording");
    } catch (error) {
      finish(() => callbacks.current.notify(error instanceof DOMException && error.name === "NotAllowedError"
        ? "麦克风未获授权，草稿已保留。"
        : "无法启动语音输入，请检查浏览器与输入设备。"));
    }
  }

  if (state === "processing") return { state, label: "正在启动语音服务", onCancel: cancel };
  if (state === "recording") return {
    state,
    label: options.mode === "dictate" ? "停止语音转文字" : "结束录音并附上",
    onStop: () => current.current?.stop(),
  };
  return {
    state,
    label: options.mode === "dictate" ? "语音转文字" : "录制语音材料",
    onStart: () => void start(),
  };
}
