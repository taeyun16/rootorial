import { useEffect, useState } from "react";
import {
  accessVirtualMemory,
  canMasterVirtualMemoryLab,
  createVirtualMemoryMachine,
  heapIsolation,
  memoryLabEvidenceAfterAccess,
  MEMORY_PAGE_SIZE,
  parseVirtualAddress,
  splitVirtualAddress,
  type MemoryAccessResult,
  type MemoryLabEvidence,
  type MemoryOperation,
  type MemoryPrediction,
  type MemoryProcessId,
} from "../../features/linux-runtime/memory-and-virtual-addresses";
import { useLocale } from "../../features/localization/localization";
import { ChoiceField } from "../interactive/ChoiceField";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { VirtualMemoryStateView } from "./VirtualMemoryStateView";
import "./memory-translation.css";

const emptyEvidence: MemoryLabEvidence = {
  sharedReadPredicted: false,
  offsetPreserved: false,
  cowWritePredicted: false,
  isolationVerified: false,
  demandFaultPredicted: false,
};

type ValidationError = "address" | "prediction" | "byte";

type Feedback = {
  correct: boolean;
  text: string;
};

function hexAddress(value: number) {
  return `0x${value.toString(16).padStart(4, "0")}`;
}

function MemoryTranslation({ result }: { result: MemoryAccessResult }) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const { virtualAddress, vpn, offset, frame, physicalAddress, operation, value } = result;
  const translated = physicalAddress !== null && frame !== null;
  const hexOffset = `0x${offset.toString(16).padStart(3, "0")}`;

  return (
    <div className="memory-translation-strip" role="group" aria-label={t("최근 주소 번역 결과", "Latest address translation result")}>
      <div>
        <b>{t("가상 주소", "Virtual address")} (VA) {hexAddress(virtualAddress)}</b>
        <span>{t("페이지 번호", "Page number")} (VPN) {vpn}</span>
        <code>{vpn} × {MEMORY_PAGE_SIZE} + {offset} = {virtualAddress}</code>
      </div>
      <div>
        {translated ? (
          <>
            <b>{t("물리 주소", "Physical address")} (PA) {hexAddress(physicalAddress)}</b>
            <span>{t("물리 메모리의 저장 칸(프레임)", "Physical frame")} F{frame}</span>
            <code>{frame} × {MEMORY_PAGE_SIZE} + {offset} = {physicalAddress}</code>
          </>
        ) : (
          <>
            <b>{t("접근 차단", "Access blocked")}</b>
            <span>{frame === null
              ? t("이 주소에 연결된 물리 프레임이 없습니다.", "No physical frame is mapped to this address.")
              : t(`프레임 F${frame}에 연결되어 있지만 이 동작은 허용되지 않습니다.`, `The page maps to frame F${frame}, but this operation is not allowed.`)}</span>
          </>
        )}
      </div>
      {translated && (
        <p>
          {t(
            `시작점부터의 거리를 오프셋(offset)이라고 합니다. 페이지와 프레임 모두 ${offset}바이트(${hexOffset})로 같습니다.`,
            `Both addresses are ${offset} bytes (${hexOffset}) from the start of their page or frame. This distance is the offset.`,
          )}
          {operation !== "execute" && <b> {operation === "read" ? t("읽은 값", "Byte read") : t("쓴 값", "Byte written")} {value}</b>}
        </p>
      )}
    </div>
  );
}

export function LinuxVirtualMemoryLab({
  onCompletionChange,
}: {
  onCompletionChange: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [machine, setMachine] = useState(createVirtualMemoryMachine);
  const [processId, setProcessId] = useState<MemoryProcessId>("child");
  const [operation, setOperation] = useState<MemoryOperation>("read");
  const [address, setAddress] = useState("0x4018");
  const [writeValue, setWriteValue] = useState("99");
  const [prediction, setPrediction] = useState<MemoryPrediction | "">("");
  const [result, setResult] = useState<MemoryAccessResult | null>(null);
  const [submitted, setSubmitted] = useState<{ key: string; label: string; prediction: MemoryPrediction; previousFrame: number | null; before: ReturnType<typeof heapIsolation> } | null>(null);
  const [evidence, setEvidence] = useState(emptyEvidence);
  const [validationError, setValidationError] = useState<ValidationError | null>(null);
  const [interactiveReady, setInteractiveReady] = useState(false);
  const [engineError, setEngineError] = useState(false);

  useEffect(() => setInteractiveReady(true), []);

  const parsedAddress = parseVirtualAddress(address);
  const parts = parsedAddress === null ? null : splitVirtualAddress(parsedAddress);
  const inputKey = JSON.stringify({ processId, operation, address, writeValue, prediction });
  const inputLabel = `${processId} · ${operation} · VA ${address}${operation === "write" ? ` · byte ${writeValue}` : ""} · prediction ${prediction || "—"}`;
  const resultCurrent = submitted?.key === inputKey && !engineError;

  const reset = () => {
    setMachine(createVirtualMemoryMachine());
    setProcessId("child");
    setOperation("read");
    setAddress("0x4018");
    setWriteValue("99");
    setPrediction("");
    setResult(null);
    setSubmitted(null);
    setEvidence(emptyEvidence);
    setValidationError(null);
    setEngineError(false);
    onCompletionChange(false);
  };

  const setPreset = (preset: "shared" | "cow" | "demand" | "protection") => {
    if (preset === "shared") {
      setProcessId("child");
      setAddress("0x4018");
      setOperation("read");
    } else if (preset === "cow") {
      setProcessId("child");
      setAddress("0x4018");
      setOperation("write");
      setWriteValue("99");
    } else if (preset === "demand") {
      setProcessId("parent");
      setAddress("0x5018");
      setOperation("write");
      setWriteValue("5");
    } else {
      setProcessId("child");
      setAddress("0x4018");
      setOperation("execute");
    }
    setPrediction("");
    setResult(null);
    setSubmitted(null);
    setValidationError(null);
  };

  const runAccess = () => {
    const parsedWriteValue = Number(writeValue);
    if (parsedAddress === null) {
      setValidationError("address");
      return;
    }
    if (!prediction) {
      setValidationError("prediction");
      return;
    }
    if (operation === "write" && (!writeValue.trim() || !Number.isInteger(parsedWriteValue) || parsedWriteValue < 0 || parsedWriteValue > 255)) {
      setValidationError("byte");
      return;
    }

    let access: MemoryAccessResult;
    try {
      access = accessVirtualMemory(machine, processId, parsedAddress, operation, parsedWriteValue);
      setEngineError(false);
    } catch {
      setEngineError(true);
      onCompletionChange(false);
      return;
    }
    const predictionCorrect = prediction === access.prediction;
    const nextEvidence = memoryLabEvidenceAfterAccess(
      machine,
      access,
      predictionCorrect,
      evidence,
    );
    setMachine(access.machine);
    setResult(access);
    setSubmitted({ key: inputKey, label: inputLabel, prediction, previousFrame: frame, before: heapIsolation(machine) });
    setEvidence(nextEvidence);
    const mastered = canMasterVirtualMemoryLab(access.machine, nextEvidence);
    onCompletionChange(mastered);

    setValidationError(null);
  };

  const getFeedback = (): Feedback | null => {
    if (validationError === "address") {
      return { correct: false, text: t("주소는 0x0000부터 0xffff까지의 16진수 또는 10진수로 입력하세요.", "Enter a hexadecimal or decimal address from 0x0000 through 0xffff.") };
    }
    if (validationError === "prediction") {
      return { correct: false, text: t("먼저 CPU 접근의 결과를 예측하세요.", "Predict the CPU access result first.") };
    }
    if (validationError === "byte") {
      return { correct: false, text: t("쓸 값은 0부터 255 사이의 정수여야 합니다.", "The written value must be an integer from 0 through 255.") };
    }
    if (!result || !submitted) return null;
    const access = result;
    const { prediction } = submitted;
    const predictionCorrect = prediction === access.prediction;
    const outcome = access.prediction === "mapped"
      ? t("페이지 표의 항목(PTE)이 이 동작을 허용합니다. 아래 두 식에서 마지막에 더한 수를 비교하세요.", "The page table entry (PTE) allows this operation. Compare the number added in each equation below.")
      : access.prediction === "cow-copy"
        ? t(
          `쓰기 요청을 받은 커널이 페이지를 복사했습니다. ${access.processId === "child" ? "자식" : "부모"} 전용 프레임 F${access.frame}에 값을 썼습니다.`,
          `The kernel copied the page on write. The new value went into private ${access.processId} frame F${access.frame}.`,
        )
        : access.prediction === "demand-zero"
          ? access.operation === "read"
            ? t("아직 물리 프레임이 연결되지 않아 읽기가 멈췄습니다. 커널이 0으로 채운 공용 페이지를 연결한 뒤 다시 읽어 0을 얻었습니다.", "The read paused because no frame was mapped yet. The kernel mapped a shared, read-only page of zeros. The retried read returned 0.")
            : t("아직 물리 프레임이 연결되지 않아 쓰기가 멈췄습니다. 커널이 0으로 채운 새 전용 페이지를 할당한 뒤 쓰기 명령을 다시 실행해 값을 저장했습니다.", "The write paused because no frame was mapped yet. The kernel allocated a private page of zeros. The retried write stored the value.")
          : access.prediction === "protection-fault"
            ? t("이 메모리 영역에는 요청한 동작을 할 권한이 없어 명령이 멈췄습니다.", "This memory region does not allow the requested operation, so the instruction stopped.")
            : t("이 프로세스에 할당되지 않은 주소입니다. 이 모델에서는 잘못된 메모리 접근을 알리는 신호(SIGSEGV)가 발생합니다.", "This address is outside the process's mapped regions. The model signals an invalid memory access (SIGSEGV).");
    return {
      correct: predictionCorrect,
      text: predictionCorrect
        ? `${t("예측이 맞았습니다.", "Prediction correct.")} ${outcome}`
        : `${t(`예측은 ${prediction}였지만 실제 결과는 ${access.prediction}입니다.`, `You predicted ${prediction}, but the actual result is ${access.prediction}.`)} ${outcome}${access.prediction === "cow-copy" || access.prediction === "demand-zero" ? ` ${t("page 상태가 바뀌었으므로 같은 시나리오를 다시 예측하려면 실습을 초기화하세요.", "Page state changed; reset the lab before retrying that scenario.")}` : ""}`,
    };
  };

  const feedback = getFeedback();
  const isolation = heapIsolation(machine);
  const before = submitted?.before;
  const process = machine.processes[processId];
  const page = process.pages.find((entry) => entry.vpn === parts?.vpn);
  const frame = page?.present ? page.frame : null;
  const current = resultCurrent ? result : null;
  const preset = processId === "child" && parsedAddress === 0x4018
    ? operation === "read" ? "shared" : operation === "execute" ? "protection" : writeValue === "99" ? "cow" : null
    : processId === "parent" && parsedAddress === 0x5018 && operation === "write" && writeValue === "5" ? "demand" : null;
  const showWriteQuestion = parsedAddress === 0x4018 && operation === "write" && isolation.sharedCow;
  const evidenceRows = [
    [evidence.sharedReadPredicted, t("공유 COW page 읽기 예측", "Predict shared COW-page read")],
    [evidence.offsetPreserved, t("page offset 보존 확인", "Verify preserved page offset")],
    [evidence.cowWritePredicted, t("COW 쓰기 fault 예측", "Predict COW write fault")],
    [evidence.isolationVerified, t("부모·자식 값 격리 확인", "Verify parent-child value isolation")],
    [evidence.demandFaultPredicted, t("demand-zero fault 예측", "Predict demand-zero fault")],
  ] as const;

  return (
    <InteractiveLab
      preview={<>
        <svg aria-hidden="true" viewBox="0 0 100 72">
          {[0,1].map(i => <g key={i} transform={`translate(0 ${i*36})`}>
            <rect y="2" width="64" height="30" rx="6" fill={(i ? "child" : "parent") === processId ? "currentColor" : "#36685c"}/>
            <text x="32" y="22" fontSize="14" textAnchor="middle" fill={(i ? "child" : "parent") === processId ? "#103d37" : "white"}>{i ? "421" : "420"}</text>
          </g>)}
          <path d={processId === "child" ? "M64 53H76V36H96" : "M64 17H76V36H96"} stroke="currentColor" strokeWidth="3" fill="none"/>
          <path d="M88 29L98 36L88 43Z" fill="currentColor"/>
        </svg>
        <div><small>PID · {operation}</small><b>{address || "—"}</b></div>
      </>}
      kicker={t("필수 실습 · PAGE TABLE + COW", "REQUIRED LAB · PAGE TABLE + COW")}
      title={t("가상 주소 하나를 번역하고 fault를 처리하세요", "Translate one virtual address and handle its fault")}
      description={t(
        "가상 주소(VA)를 페이지 번호와 그 안의 위치로 나누세요. 최근 변환 기록(TLB)에 없어도 페이지 표의 항목(PTE)에서 찾을 수 있습니다. 부모와 자식이 같은 페이지를 공유하다가 한쪽이 쓰면 어떻게 될까요?",
        "Split the virtual address (VA) into a page number and an offset. Even if the recent translation cache (TLB) misses, a page table entry (PTE) can supply the mapping. What happens when one process writes to a page shared by parent and child?",
      )}
      className="virtual-memory-lab"
      resetAction={<button type="button" className="button button-secondary" disabled={!interactiveReady} onClick={reset}>{t("실습 초기화", "Reset lab")}</button>}
    >
      <div className="memory-ready" role="status" data-interactive-ready={interactiveReady}>
        {interactiveReady
          ? t("실습 준비 완료 · 예시를 고르세요", "Ready · Choose an example")
          : t("실습 준비 중 · 잠시 기다려 주세요", "Loading lab · Please wait")}
      </div>
      {engineError ? <div className="memory-engine-error" role="alert">{t("가상 메모리 모델을 실행하지 못했습니다. 실습을 초기화해 다시 시작하세요.", "The virtual-memory model could not run. Reset the lab to start again.")}</div> : null}
      <fieldset className="virtual-memory-lab-body" disabled={!interactiveReady} aria-busy={!interactiveReady} aria-label={t("가상 메모리 실습", "Virtual memory lab")}>
        <div className="memory-preset-row" role="group" aria-label={t("학습 예시 고르기", "Learning examples")}>
          <button type="button" className="button button-ghost" aria-pressed={preset === "shared"} onClick={() => setPreset("shared")}>{t("1. 공유 읽기", "1. Shared read")}</button>
          <button type="button" className="button button-ghost" aria-pressed={preset === "cow"} onClick={() => setPreset("cow")}>{t("2. COW 쓰기", "2. COW write")}</button>
          <button type="button" className="button button-ghost" aria-pressed={preset === "demand"} onClick={() => setPreset("demand")}>{t("3. demand page", "3. Demand page")}</button>
          <button type="button" className="button button-ghost" aria-pressed={preset === "protection"} onClick={() => setPreset("protection")}>{t("보호 fault 비교", "Compare protection fault")}</button>
        </div>

        <div className="memory-control-grid">
          <h4 className="bench-heading"><b>01</b>{t("CPU 요청 구성", "Set the CPU request")}</h4>
          <ChoiceField label={t("프로세스", "Process")} value={processId} onValueChange={setProcessId} options={[{ value: "parent", label: t("부모 PID 420", "Parent PID 420") }, { value: "child", label: t("자식 PID 421", "Child PID 421") }]} />
          <label>
            <span>{t("가상 주소", "Virtual address")}</span>
            <input aria-label={t("가상 주소 입력", "Virtual address input")} value={address} onChange={(event) => setAddress(event.target.value)} inputMode="text" spellCheck={false} />
          </label>
          <ChoiceField label={t("동작", "Operation")} value={operation} onValueChange={setOperation} options={[{ value: "read", label: "read" }, { value: "write", label: "write" }, { value: "execute", label: "execute" }]} />
          <label>
            <span>{t("쓸 값", "Write value")}</span>
            <input aria-label={t("쓸 byte 값", "Byte value to write")} type="number" min="0" max="255" value={writeValue} onChange={(event) => setWriteValue(event.target.value)} disabled={operation !== "write"} />
          </label>
          <div className="translation-route" aria-live="polite" data-outcome={current?.prediction}>
            <div><small>PID {process.pid} · {operation}</small>
              <strong>{parsedAddress !== null ? hexAddress(parsedAddress) : "—"}</strong>
              <span>VPN {parts?.vpn ?? "—"} · <mark>offset {parts?.offset ?? "—"}</mark></span>
            </div>
            <div><small>{processId} · PTE</small>
              <strong>{page?.present ? [page.readable ? "r" : "-", page.writable ? "w" : "-", page.executable ? "x" : "-"].join("") : page ? t("미적재", "Absent") : "—"}</strong>
              <span>{page ? page.region : t("매핑 없음", "No mapping")}{page?.cow && " · COW"}</span>
            </div>
            <div><small>{t("물리 프레임", "Physical frame")}</small>
              <strong>{current && submitted && submitted.previousFrame !== null && submitted.previousFrame !== frame && <span className="prior-frame">F{submitted.previousFrame} → </span>}{frame !== null ? "F" + frame : "—"}</strong>
              <span>{current?.physicalAddress === null ? t("접근 차단", "Blocked") : frame !== null && parts ? <>{frame} × {MEMORY_PAGE_SIZE} + <mark>{parts.offset}</mark></> : page ? t("할당 전", "Unallocated") : "—"}</span>
            </div>
            <div><small>{current ? current.prediction : t("접근 결과", "Access result")}</small>
              <strong>{current ? current.physicalAddress === null ? "Fault" : hexAddress(current.physicalAddress) : "?"}</strong>
              <span>{current ? current.value === null ? t("데이터 없음", "No data") : "byte = " + current.value : t("실행 대기", "Pending")}</span>
            </div>
          </div>
          <h4 className="bench-heading"><b>02</b>{t("어떤 접근이 일어날까요?", "Predict the access")}</h4>
          {showWriteQuestion && (
            <p className="memory-write-question lab-term-help">
              {t(
                `지금 부모와 자식은 같은 저장 칸(프레임 F${isolation.parentFrame})을 읽습니다. 현재 값은 ${isolation.parentValue}입니다. ${processId === "child" ? "자식" : "부모"} 쪽의 새 값은 ${writeValue || "?"}입니다. 쓰기 후 다른 쪽은 무엇을 읽을까요? 실행 뒤 두 프레임 번호와 값을 비교하세요.`,
                `Both processes read ${isolation.parentValue} from the same frame, F${isolation.parentFrame}. If the ${processId} writes ${writeValue || "a new value"}, what will the other process read? Compare both frame numbers and values after the run.`,
              )}
            </p>
          )}
          <ChoiceField className="memory-prediction-control" label={t("결과 예측", "Predict result")} value={prediction} onValueChange={setPrediction} options={[
            { value: "mapped", label: "mapped" },
            { value: "cow-copy", label: "COW copy + resume" },
            { value: "demand-zero", label: "demand-zero + resume" },
            { value: "protection-fault", label: "protection fault" },
            { value: "segmentation-fault", label: "unmapped → SIGSEGV" },
          ]} />
          <button type="button" className="button button-primary memory-run-access" onClick={runAccess}>{t("CPU 접근 실행·확인", "Run and evaluate CPU access")}</button>
        </div>

        <p className="memory-address-parts" aria-live="polite">
          {parts && parsedAddress !== null ? t(
            `0x는 16진수 표시입니다. ${hexAddress(parsedAddress)}를 10진수로 풀면 ${parsedAddress} = ${parts.vpn} × ${MEMORY_PAGE_SIZE} + ${parts.offset}입니다. 한 페이지의 크기로 나눈 몫이 페이지 번호(${parts.vpn}), 나머지가 페이지 안의 위치(${parts.offset}바이트)입니다.`,
            `The 0x prefix marks hexadecimal. In decimal, ${hexAddress(parsedAddress)} is ${parsedAddress} = ${parts.vpn} × ${MEMORY_PAGE_SIZE} + ${parts.offset}. Divide by the page size. The quotient is the page number (${parts.vpn}) and the remainder is the byte offset (${parts.offset}).`,
          ) : t(
            "0부터 65535까지의 주소를 입력하세요. 16진수는 0x4018처럼 0x로 시작합니다.",
            "Enter an address from 0 to 65535. Start hexadecimal addresses with 0x, as in 0x4018.",
          )}
        </p>

        {submitted ? (
          <div className="memory-result-provenance lab-execution-provenance" data-evidence={resultCurrent ? "current" : "stale"} role="status" aria-live="polite">
            <strong>{resultCurrent ? t("현재 입력의 실행 결과", "Executed result for the current inputs") : t("이전 실행 결과 — 현재 입력은 아직 실행하지 않았습니다", "Previous execution — current inputs have not been run")}</strong>
            <p>{t("실행한 입력", "Submitted inputs")}: {submitted.label}</p>
            {!resultCurrent ? <p>{t("현재 입력", "Current inputs")}: {inputLabel}. {t("아래 결과와 상태는 이전에 실행한 것입니다. CPU 접근을 다시 실행하면 새 결과가 나옵니다. 이미 마친 항목은 그대로 남습니다.", "The result and machine state below are from the previous run. Run the CPU access again to update them. Items you already completed stay completed.")}</p> : null}
          </div>
        ) : null}

        {feedback ? (
          <div className={`memory-live-feedback ${feedback.correct ? "is-correct" : "is-incorrect"}`} role="status" aria-live="polite" tabIndex={-1}>
            {feedback.text}
          </div>
        ) : (
          <p className="memory-live-feedback" role="status" aria-live="polite">{t("예시 1부터 차례로 예측하면 필요한 항목을 모두 채울 수 있습니다.", "Predict examples 1 through 3 in order to complete every item.")}</p>
        )}

        {result && <MemoryTranslation result={result} />}

        <div className="memory-isolation-proof" role="group" aria-label={t("COW 격리 증거", "COW isolation check")}>
          <b>0x4018 · {t("프레임과 값", "Frame and value")} {before && t("· 직전 실행 전 → 후", "· before → after last run")}</b>
          <span data-traced={processId === "parent"}>{t("부모", "Parent")}　{before && `F${before.parentFrame} · ${before.parentValue} → `}F{isolation.parentFrame} · {isolation.parentValue}</span>
          <span data-traced={processId === "child"}>{t("자식", "Child")}　{before && `F${before.childFrame} · ${before.childValue} → `}F{isolation.childFrame} · {isolation.childValue}</span>
          <strong>{isolation.isolated
            ? t("격리 증명", "ISOLATION PROVED")
            : isolation.separated
              ? isolation.parentValue !== 41
                ? t("부모 값이 바뀌었습니다. 초기화 후 자식만 써 보세요.", "Parent value changed. Reset and write only in the child.")
                : t("저장 칸이 나뉘었습니다. 자식에 다른 값을 써 보세요.", "Separate frames. Write a different value in the child.")
              : t("아직 공유 중", "STILL SHARED")}</strong>
        </div>

        <VirtualMemoryStateView selected={parts ? { processId, vpn: parts.vpn, frame } : undefined} machine={machine} locale={locale} />

        <div className="memory-evidence" role="status" aria-live="polite">
          {evidenceRows.map(([complete, label]) => (
            <span key={label} className={complete ? "is-complete" : undefined}>{complete ? "✓" : "○"} {label}</span>
          ))}
        </div>
        {canMasterVirtualMemoryLab(machine, evidence) ? <p className="memory-lab-mastered" role="status">{t("필수 실습 완료 — 주소 번역, COW 격리와 demand paging을 모두 증명했습니다.", "Required lab complete — you checked address translation, COW isolation, and demand paging.")}</p> : null}
        <noscript><p>{t("상호작용을 실행할 수 없어도 위의 초기 page table을 읽을 수 있습니다. JavaScript를 켜면 상태 전이를 직접 검증할 수 있습니다.", "The starting page table stays readable without JavaScript. Turn it on to run each step yourself.")}</p></noscript>
      </fieldset>
    </InteractiveLab>
  );
}
