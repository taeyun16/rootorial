import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Locale } from "../../data/curriculum";

const MAX_TERMINAL_CHARACTERS = 60_000;
const BOOT_TIMEOUT_MS = 60_000;
const GUEST_MEMORY_MIB = 256;
const SHELL_PROMPT = "base ~ # ";

// The slice of the unkernel SDK this component uses. The SDK's own types cover displays, disks
// and networks this lab never attaches.
type GuestKernel = {
  onOutput: (listener: (bytes: Uint8Array) => void) => unknown;
  write: (data: string) => unknown;
  stop: () => unknown;
  exited: Promise<unknown>;
};

type KernelSdk = {
  checkSupport: () => Promise<{ ok: boolean; problems: string[] }>;
  createKernel: (options: { kernel: Uint8Array; memoryMiB: number }) => Promise<GuestKernel>;
};

type EmulatorStatus = "idle" | "loading" | "booting" | "ready" | "stopping" | "stopped" | "error";

type DownloadProgress = {
  fileName: string;
  loaded: number;
  total: number;
};

const copy = {
  ko: {
    title: "실제 Linux 커널 부팅",
    summary: "WebAssembly로 컴파일한 Linux 커널(unkernel)을 이 브라우저 탭에서 그대로 부팅합니다. PC를 흉내 내지 않으므로 펌웨어 단계 없이 커널 초기화부터 시작합니다.",
    idle: "시작 전",
    loading: "런타임 내려받는 중",
    booting: "커널 부팅 중",
    ready: "셸 준비 완료",
    stopping: "중지 중",
    stopped: "중지됨",
    error: "시작 실패",
    start: "Linux 부팅 시작",
    startAgain: "Linux 다시 시작",
    restart: "다시 부팅",
    stop: "중지",
    cancel: "부팅 취소",
    commandLabel: "실제 Linux 명령",
    commandPlaceholder: "uname -a",
    run: "실행",
    tryCommands: "부팅 후 확인할 명령",
    bootHint: "처음 실행할 때 이 사이트에서 커널 파일 약 5MB(압축 전 12MB)를 내려받습니다. 내려받은 뒤 부팅은 보통 1초 안에 끝납니다.",
    networkHint: "이 게스트에는 바깥으로 나가는 네트워크를 연결하지 않았습니다. 대신 커널 안에서는 network namespace, veth, bridge를 실제로 만들고 서로 통신시킬 수 있습니다.",
    errorHint: "커널을 내려받거나 시작하지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도하세요.",
    timeoutError: "60초 안에 Linux 셸이 준비되지 않아 부팅을 중단했습니다.",
    elapsed: "부팅 시간",
    downloaded: "다운로드",
    terminal: "Linux 콘솔 출력",
    source: "unkernel 소스 (커널은 GPL-2.0)",
    licenses: "라이선스 고지",
    unsupported: "이 브라우저에는 실제 커널 실험에 필요한 WebAssembly 기능(JSPI)이 없습니다. Chrome·Edge 137, Firefox 153, Safari 27(iOS 27) 이상에서 열어 주세요.",
    fallback: "네트워크가 필요 없는 결정론적 대체 활동으로 돌아가기",
  },
  en: {
    title: "Boot a real Linux kernel",
    summary: "A Linux kernel compiled to WebAssembly (unkernel) boots directly in this browser tab. No PC is emulated, so there is no firmware stage: the run starts at kernel initialization.",
    idle: "Not started",
    loading: "Downloading runtime",
    booting: "Booting kernel",
    ready: "Shell ready",
    stopping: "Stopping",
    stopped: "Stopped",
    error: "Boot failed",
    start: "Start Linux boot",
    startAgain: "Start Linux again",
    restart: "Reboot",
    stop: "Stop",
    cancel: "Cancel boot",
    commandLabel: "Real Linux command",
    commandPlaceholder: "uname -a",
    run: "Run",
    tryCommands: "Commands to try after boot",
    bootHint: "The first run downloads the kernel from this site: about 5 MB over the wire, 12 MB unpacked. After the download, boot usually finishes within a second.",
    networkHint: "No outside network is attached to this guest. Inside the kernel you can still create real network namespaces, veth pairs and bridges and make them talk to each other.",
    errorHint: "The kernel could not be downloaded or started. Check the network and try again.",
    timeoutError: "Linux did not reach the shell within 60 seconds, so the boot was stopped.",
    elapsed: "Boot time",
    downloaded: "Downloaded",
    terminal: "Linux console output",
    source: "unkernel source (kernel is GPL-2.0)",
    licenses: "License notices",
    unsupported: "This browser lacks the WebAssembly feature (JSPI) the real-kernel experiment needs. Open it in Chrome or Edge 137, Firefox 153, or Safari 27 (iOS 27) or later.",
    fallback: "Return to the deterministic, network-free fallback activity",
  },
} as const;

const suggestedCommands = [
  "uname -a",
  "cat /proc/cpuinfo | head",
  "mount",
  "ps",
  "ls -la --color=never /",
  "ip link add br0 type bridge && ip -o link",
  "unshare -n ip -o link",
] as const;

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function stripAnsi(value: string) {
  return value.replace(/\u001B\[[0-?]*[ -/]*[@-~]/g, "");
}

async function fetchBootAsset(
  url: string,
  signal: AbortSignal,
  onProgress: (progress: DownloadProgress) => void,
) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);

  const fileName = url.split("/").pop() ?? url;
  const total = Number(response.headers.get("content-length")) || 0;
  if (!response.body) {
    const buffer = await response.arrayBuffer();
    onProgress({ fileName, loaded: buffer.byteLength, total });
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onProgress({ fileName, loaded, total });
  }

  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes.buffer;
}

export function RealLinuxTerminal({
  locale,
  fallbackHref = "#shell-lab",
}: {
  locale: Locale;
  fallbackHref?: string;
}) {
  const c = copy[locale];
  const kernelRef = useRef<GuestKernel | null>(null);
  const outputRef = useRef("");
  const frameRef = useRef<number | null>(null);
  const bootStartedAtRef = useRef(0);
  const bootGenerationRef = useRef(0);
  const downloadControllerRef = useRef<AbortController | null>(null);
  const bootWatchdogRef = useRef<number | null>(null);
  const readyDetectedRef = useRef(false);
  const terminalRef = useRef<HTMLPreElement>(null);
  const [status, setStatus] = useState<EmulatorStatus>("idle");
  const [output, setOutput] = useState("");
  const [command, setCommand] = useState("");
  const [download, setDownload] = useState<DownloadProgress | null>(null);
  const [bootElapsedMs, setBootElapsedMs] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [wasmSupported, setWasmSupported] = useState<boolean | null>(null);

  useEffect(() => {
    // unkernel switches tasks with JSPI. Without it the kernel cannot start, so say so before any download.
    setWasmSupported(typeof WebAssembly !== "undefined" && "Suspending" in WebAssembly);
  }, []);

  const flushOutput = useCallback(() => {
    frameRef.current = null;
    setOutput(outputRef.current);
  }, []);

  const appendOutput = useCallback((chunk: string) => {
    outputRef.current = `${outputRef.current}${chunk}`.slice(-MAX_TERMINAL_CHARACTERS);
    if (frameRef.current === null) frameRef.current = requestAnimationFrame(flushOutput);
  }, [flushOutput]);

  useEffect(() => {
    terminalRef.current?.scrollTo({ top: terminalRef.current.scrollHeight });
  }, [output]);

  const stopKernel = useCallback((kernel: GuestKernel | null) => {
    if (!kernel) return;
    try {
      void Promise.resolve(kernel.stop()).catch(() => undefined);
    } catch {
      // A kernel that already exited has nothing left to stop.
    }
  }, []);

  useEffect(() => () => {
    bootGenerationRef.current += 1;
    if (bootWatchdogRef.current !== null) window.clearTimeout(bootWatchdogRef.current);
    bootWatchdogRef.current = null;
    downloadControllerRef.current?.abort();
    downloadControllerRef.current = null;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    const kernel = kernelRef.current;
    kernelRef.current = null;
    stopKernel(kernel);
  }, [stopKernel]);

  const clearBootWatchdog = useCallback(() => {
    if (bootWatchdogRef.current !== null) window.clearTimeout(bootWatchdogRef.current);
    bootWatchdogRef.current = null;
  }, []);

  const boot = useCallback(async () => {
    const bootGeneration = bootGenerationRef.current + 1;
    bootGenerationRef.current = bootGeneration;
    downloadControllerRef.current?.abort();
    const downloadController = new AbortController();
    downloadControllerRef.current = downloadController;
    clearBootWatchdog();
    bootWatchdogRef.current = window.setTimeout(() => {
      if (bootGenerationRef.current !== bootGeneration) return;
      bootGenerationRef.current += 1;
      downloadController.abort();
      if (downloadControllerRef.current === downloadController) downloadControllerRef.current = null;
      const kernel = kernelRef.current;
      kernelRef.current = null;
      stopKernel(kernel);
      setDownload(null);
      setErrorMessage(c.timeoutError);
      setStatus("error");
      bootWatchdogRef.current = null;
    }, BOOT_TIMEOUT_MS);
    setStatus("loading");
    readyDetectedRef.current = false;
    const previous = kernelRef.current;
    kernelRef.current = null;
    stopKernel(previous);

    outputRef.current = "[rootorial] loading the Linux kernel (unkernel)…\n";
    setOutput(outputRef.current);
    setDownload(null);
    setBootElapsedMs(null);
    setErrorMessage("");

    try {
      // Booting only happens in a browser. The guard lets the server build drop the SDK instead of
      // carrying half a megabyte of it in the Worker bundle.
      if (import.meta.env.SSR) return;
      const sdkPromise = import("unkernel/web") as unknown as Promise<KernelSdk>;
      const { default: kernelUrl } = await import("unkernel/unkernel.wasm?url");
      const kernelBytes = await fetchBootAsset(kernelUrl, downloadController.signal, (progress) => {
        if (bootGenerationRef.current === bootGeneration) setDownload({ ...progress, fileName: "unkernel.wasm" });
      });
      const sdk = await sdkPromise;
      if (bootGenerationRef.current !== bootGeneration) return;
      const support = await sdk.checkSupport();
      if (!support.ok) throw new Error(support.problems.join(" "));
      if (bootGenerationRef.current !== bootGeneration) return;
      if (downloadControllerRef.current === downloadController) downloadControllerRef.current = null;
      setDownload(null);
      setStatus("booting");
      bootStartedAtRef.current = performance.now();

      const kernel = await sdk.createKernel({ kernel: new Uint8Array(kernelBytes), memoryMiB: GUEST_MEMORY_MIB });
      if (bootGenerationRef.current !== bootGeneration) {
        stopKernel(kernel);
        return;
      }
      kernelRef.current = kernel;
      const isCurrentKernel = () => (
        bootGenerationRef.current === bootGeneration && kernelRef.current === kernel
      );
      const decoder = new TextDecoder();
      kernel.onOutput((bytes) => {
        if (!isCurrentKernel()) return;
        appendOutput(decoder.decode(bytes, { stream: true }).replaceAll("\r", ""));
        if (!readyDetectedRef.current && stripAnsi(outputRef.current).endsWith(SHELL_PROMPT)) {
          readyDetectedRef.current = true;
          clearBootWatchdog();
          setBootElapsedMs(performance.now() - bootStartedAtRef.current);
          setStatus("ready");
        }
      });
      void kernel.exited.then(() => {
        // `poweroff` in the guest ends the kernel: show that instead of a prompt that no longer answers.
        if (!isCurrentKernel()) return;
        kernelRef.current = null;
        clearBootWatchdog();
        setStatus("stopped");
      }, () => undefined);
    } catch (error) {
      if (bootGenerationRef.current !== bootGeneration) return;
      clearBootWatchdog();
      downloadController.abort();
      if (downloadControllerRef.current === downloadController) downloadControllerRef.current = null;
      setErrorMessage(error instanceof Error ? error.message : String(error));
      setStatus("error");
    }
  }, [appendOutput, c.timeoutError, clearBootWatchdog, stopKernel]);

  const sendCommand = useCallback((source: string) => {
    const line = source.trim();
    const kernel = kernelRef.current;
    if (!line || !kernel || status !== "ready") return;
    kernel.write(`${line}\n`);
    setCommand("");
  }, [status]);

  const submitCommand = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendCommand(command);
  };

  const restart = useCallback(() => {
    // A fresh kernel is cheaper than a reboot and guarantees a clean state.
    void boot();
  }, [boot]);

  const cancelBoot = useCallback(() => {
    if (status !== "loading" && status !== "booting") return;
    bootGenerationRef.current += 1;
    clearBootWatchdog();
    downloadControllerRef.current?.abort();
    downloadControllerRef.current = null;
    const kernel = kernelRef.current;
    kernelRef.current = null;
    stopKernel(kernel);
    outputRef.current = "[rootorial] boot cancelled.\n";
    setOutput(outputRef.current);
    setDownload(null);
    setErrorMessage("");
    setStatus("stopped");
  }, [clearBootWatchdog, status, stopKernel]);

  const stop = useCallback(() => {
    const kernel = kernelRef.current;
    if (!kernel) return;
    clearBootWatchdog();
    bootGenerationRef.current += 1;
    kernelRef.current = null;
    stopKernel(kernel);
    setStatus("stopped");
  }, [clearBootWatchdog, stopKernel]);

  const statusLabel = c[status];
  const progressLabel = useMemo(() => {
    if (!download) return null;
    const loaded = formatBytes(download.loaded);
    return download.total > 0
      ? `${download.fileName} · ${loaded} / ${formatBytes(download.total)}`
      : `${download.fileName} · ${loaded}`;
  }, [download]);
  const visibleOutput = useMemo(() => stripAnsi(output), [output]);
  const canStart = wasmSupported !== false && (status === "idle" || status === "stopped" || status === "error");

  return (
    <section className="linux-runtime-card linux-runtime-card-kernel" aria-labelledby="kernel-linux-title">
      <div className="linux-runtime-heading">
        <div>
          <p className="section-index">UNKERNEL · LINUX → WASM</p>
          <h2 id="kernel-linux-title">{c.title}</h2>
          <p>{c.summary}</p>
        </div>
        <span className={`linux-runtime-state is-${status}`} role="status">
          <span aria-hidden="true" /> {statusLabel}
        </span>
      </div>

      {visibleOutput ? (
        <pre className="kernel-terminal-output" ref={terminalRef} aria-label={c.terminal}>{visibleOutput}</pre>
      ) : (
        <div className="kernel-terminal-placeholder">
          <span aria-hidden="true">$</span>
          <p>{c.bootHint}</p>
        </div>
      )}

      {progressLabel ? (
        <div className="kernel-download" aria-hidden="true">
          <span>{c.downloaded}</span>
          <strong>{progressLabel}</strong>
          {download && download.total > 0 ? (
            <progress value={download.loaded} max={download.total}>{progressLabel}</progress>
          ) : null}
        </div>
      ) : null}

      {status === "error" ? (
        <div className="linux-runtime-error" role="alert">
          <strong>{c.errorHint}</strong>
          {errorMessage ? <code>{errorMessage}</code> : null}
        </div>
      ) : null}

      {wasmSupported === false ? (
        <div className="linux-runtime-error linux-runtime-fallback" role="alert">
          <strong>{c.unsupported}</strong>
          <a href={fallbackHref}>{c.fallback} →</a>
        </div>
      ) : null}

      <div className="kernel-controls">
        {status === "loading" || status === "booting" ? (
          <button className="button linux-button-quiet" type="button" onClick={cancelBoot}>{c.cancel}</button>
        ) : kernelRef.current && status === "ready" ? (
          <>
            <button className="button linux-button-secondary" type="button" onClick={restart}>{c.restart}</button>
            <button className="button linux-button-quiet" type="button" onClick={() => void stop()}>{c.stop}</button>
          </>
        ) : (
          <button className="button button-primary" type="button" onClick={() => void boot()} disabled={!canStart}>
            {status === "idle" ? c.start : c.startAgain} <span aria-hidden="true">→</span>
          </button>
        )}
        {bootElapsedMs !== null ? <span className="kernel-boot-time">{c.elapsed}: {(bootElapsedMs / 1000).toFixed(1)}s</span> : null}
      </div>

      <form className="kernel-command-form" onSubmit={submitCommand}>
        <label htmlFor="kernel-command">{c.commandLabel}</label>
        <div>
          <span aria-hidden="true">#</span>
          <input
            id="kernel-command"
            value={command}
            onChange={(event) => setCommand(event.target.value)}
            placeholder={c.commandPlaceholder}
            disabled={status !== "ready"}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" disabled={status !== "ready" || !command.trim()}>{c.run}</button>
        </div>
      </form>

      <div className="kernel-suggestions">
        <span>{c.tryCommands}</span>
        <div>
          {suggestedCommands.map((suggestion) => (
            <button type="button" key={suggestion} onClick={() => sendCommand(suggestion)} disabled={status !== "ready"}>
              {suggestion}
            </button>
          ))}
        </div>
      </div>

      <div className="linux-runtime-notes">
        <p>{c.networkHint}</p>
        <a href="https://github.com/pithings/unkernel" target="_blank" rel="noreferrer">{c.source} ↗</a>
        <a href="/licenses/unkernel/THIRD-PARTY.md" target="_blank" rel="noreferrer">{c.licenses} ↗</a>
      </div>
    </section>
  );
}
