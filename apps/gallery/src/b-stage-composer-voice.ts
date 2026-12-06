import { useLayoutEffect, useRef, useState } from "react";
import type { AgentComposerVoiceControl } from "@ole/ui/ai";

interface TranscriptRecognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally: boolean;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognizerConstructor = {
  new(): TranscriptRecognizer;
  available?(options: { langs: string[]; processLocally: true }): Promise<string>;
};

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

/** The sample records locally or uses an installed on-device dictation provider. */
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
        if (!Recognition?.available || await Recognition.available({ langs: ["zh-CN"], processLocally: true }) !== "available") {
          finish(() => callbacks.current.notify("此浏览器没有可用的本机中文听写。可以使用系统听写，或在会话设置中改用录制语音材料。"));
          return;
        }
        if (current.current !== session) return;
        const engine = new Recognition();
        let transcript = "";
        engine.lang = "zh-CN";
        engine.processLocally = true;
        engine.continuous = true;
        engine.interimResults = false;
        engine.onresult = event => {
          transcript = Array.from(event.results).filter(result => result.isFinal).map(result => result[0].transcript).join("");
        };
        engine.onerror = event => finish(() => callbacks.current.notify(event.error === "not-allowed" ? "麦克风未获授权，草稿已保留。" : "中文听写未完成，草稿已保留。"));
        engine.onend = () => finish(() => {
          if (transcript.trim()) callbacks.current.append(transcript.trim());
          else callbacks.current.notify("没有识别到文字，草稿已保留。");
        });
        session.cancel = () => { engine.onend = null; engine.onerror = null; engine.onresult = null; engine.abort(); };
        session.stop = () => { setState("processing"); engine.stop(); };
        engine.start();
      } else {
        if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
          finish(() => callbacks.current.notify("此浏览器不支持录音。可以通过添加附件选择已有音频文件。"));
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({audio:true});
        const release = () => stream.getTracks().forEach(track => track.stop());
        if (current.current !== session) { release(); return; }
        session.cancel = release;
        const recorder = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
        recorder.onerror = () => finish(() => callbacks.current.notify("录音中断，原有草稿已保留。"));
        recorder.onstop = () => finish(() => {
          if (!chunks.length) { callbacks.current.notify("没有录到声音，草稿已保留。"); return; }
          const mime = recorder.mimeType.split(";")[0] || chunks[0]?.type || "audio/webm";
          const extension = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
          callbacks.current.attach(new File(chunks, "语音材料-" + Date.now() + "." + extension, {type:mime}));
        });
        session.cancel = () => {
          recorder.onstop = null; recorder.onerror = null; recorder.ondataavailable = null;
          if (recorder.state !== "inactive") recorder.stop();
          release();
        };
        session.stop = () => { if (recorder.state === "recording") {setState("processing"); recorder.stop();} };
        recorder.start();
      }
      if (current.current === session) setState("recording");
    } catch (error) {
      finish(() => callbacks.current.notify(error instanceof DOMException && error.name === "NotAllowedError"
        ? "麦克风未获授权，草稿已保留。"
        : "无法启动语音输入，请检查浏览器与输入设备。"));
    }
  }

  if (state === "processing") return {state, label:"正在处理语音", cancelLabel:"取消语音输入", onCancel:cancel};
  if (state === "recording") return {
    state, label:options.mode === "record" ? "结束录音并附上" : "结束听写",
    cancelLabel:"取消语音输入", onStop:() => current.current?.stop(), onCancel:cancel,
  };
  return {state, label:options.mode === "record" ? "录制语音材料" : "中文听写", onStart:() => void start()};
}
