import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

type Sandbox = { storage: "memory" | "session"; controlsHost: RefObject<HTMLDivElement | null> };
const SandboxContext = createContext<Sandbox | undefined>(undefined);

export function GallerySandbox({ children, storage, controlsHost }: Sandbox & { children: ReactNode }) {
  return <SandboxContext.Provider value={{ storage, controlsHost }}>{children}</SandboxContext.Provider>;
}

export function SandboxControls({ children }: { children: ReactNode }) {
  const sandbox = useContext(SandboxContext);
  const controlsHost = sandbox?.controlsHost;
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    setHost(controlsHost?.current ?? null);
  }, [controlsHost]);

  if (!sandbox) return children;
  if (!host) return null;
  return createPortal(
    <div data-role="sandbox-control" className="flex min-w-0 flex-wrap items-center gap-(--ole-inline-gap)">{children}</div>,
    host,
  );
}

export function useSessionStorageEnabled() {
  return useContext(SandboxContext)?.storage === "session";
}

export function useNextFrame() {
  const frame = useRef<number | undefined>(undefined);
  useLayoutEffect(() => () => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
  }, []);

  return useCallback((callback: () => void) => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined;
      callback();
    });
  }, []);
}

export function useFixtureDelay() {
  const pending = useRef(new Set<() => void>());
  useLayoutEffect(() => () => {
    pending.current.forEach((cancel) => cancel());
  }, []);

  return useCallback((duration: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
    function cancelled() {
      return new DOMException("请求已取消", "AbortError");
    }
    if (signal?.aborted) {
      reject(cancelled());
      return;
    }
    function cancel() {
      window.clearTimeout(timer);
      removeRequest();
      reject(cancelled());
    }
    function removeRequest() {
      pending.current.delete(cancel);
      signal?.removeEventListener("abort", cancel);
    }
    const timer = window.setTimeout(() => {
      removeRequest();
      resolve();
    }, duration);
    pending.current.add(cancel);
    signal?.addEventListener("abort", cancel, { once: true });
  }), []);
}
