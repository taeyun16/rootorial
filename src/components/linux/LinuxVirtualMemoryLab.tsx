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

const emptyEvidence: MemoryLabEvidence = {
  sharedReadPredicted: false,
  offsetPreserved: false,
  cowWritePredicted: false,
  isolationVerified: false,
  demandFaultPredicted: false,
};

type Feedback = {
  correct: boolean;
  text: string;
};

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
  const [submitted, setSubmitted] = useState<{ key: string; label: string; before: ReturnType<typeof heapIsolation> } | null>(null);
  const [evidence, setEvidence] = useState(emptyEvidence);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [interactiveReady, setInteractiveReady] = useState(false);
  const [engineError, setEngineError] = useState("");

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
    setFeedback(null);
    setEngineError("");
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
    setFeedback(null);
  };

  const runAccess = () => {
    const parsedWriteValue = Number(writeValue);
    if (parsedAddress === null) {
      setFeedback({
        correct: false,
        text: t("주소는 0x0000부터 0xffff까지의 16진수 또는 10진수로 입력하세요.", "Enter a hexadecimal or decimal address from 0x0000 through 0xffff."),
      });
      return;
    }
    if (!prediction) {
      setFeedback({
        correct: false,
        text: t("먼저 CPU 접근의 결과를 예측하세요.", "Predict the CPU access result first."),
      });
      return;
    }
    if (operation === "write" && (!Number.isInteger(parsedWriteValue) || parsedWriteValue < 0 || parsedWriteValue > 255)) {
      setFeedback({
        correct: false,
        text: t("쓸 값은 0부터 255 사이의 정수여야 합니다.", "The written value must be an integer from 0 through 255."),
      });
      return;
    }

    let access: MemoryAccessResult;
    try {
      access = accessVirtualMemory(machine, processId, parsedAddress, operation, parsedWriteValue);
      setEngineError("");
    } catch {
      setEngineError(t("가상 메모리 모델을 실행하지 못했습니다. 실습을 초기화해 다시 시작하세요.", "The virtual-memory model could not run. Reset the lab to start again."));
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
    setSubmitted({ key: inputKey, label: inputLabel, before: heapIsolation(machine) });
    setEvidence(nextEvidence);
    const mastered = canMasterVirtualMemoryLab(access.machine, nextEvidence);
    onCompletionChange(mastered);

    const outcome = access.prediction === "mapped"
      ? t("PTE의 권한으로 접근했고 같은 page offset을 유지해 물리 주소를 만들었습니다.", "The PTE allowed access, and translation kept the same page offset in the physical address.")
      : access.prediction === "cow-copy"
        ? t(
          `쓰기 요청을 받은 커널이 페이지를 복사했습니다. ${access.processId === "child" ? "자식" : "부모"} 전용 프레임 F${access.frame}에 값을 썼습니다.`,
          `The kernel copied the page on write. The new value went into private ${access.processId} frame F${access.frame}.`,
        )
        : access.prediction === "demand-zero"
          ? access.operation === "read"
            ? t("page가 없어 난 read fault를 kernel이 공용 읽기 전용 zero page를 mapping해 처리하고, 명령을 다시 실행했습니다.", "The kernel handled the not-present read fault by mapping a shared read-only zero page, then resumed the instruction.")
            : t("page가 없어 난 write fault를 kernel이 0으로 채운 새 private page를 할당해 처리하고, 값을 쓴 뒤 명령을 다시 실행했습니다.", "The kernel handled the not-present write fault by allocating a private zero-filled page, writing the value, then resuming the instruction.")
          : access.prediction === "protection-fault"
            ? t("페이지는 있지만 요청한 동작의 PTE 권한이 없어 명령을 재개하지 못했습니다.", "The page exists, but its PTE does not permit this operation, so the instruction did not resume.")
            : t("해당 VPN의 유효한 mapping이 없어 이 모델에서는 SIGSEGV로 끝납니다.", "No valid mapping covers that VPN, so this model ends with SIGSEGV.");
    setFeedback({
      correct: predictionCorrect,
      text: predictionCorrect
        ? `${t("예측이 맞았습니다.", "Prediction correct.")} ${outcome}`
        : `${t(`예측은 ${prediction}였지만 실제 결과는 ${access.prediction}입니다.`, `You predicted ${prediction}, but the actual result is ${access.prediction}.`)} ${outcome}${access.prediction === "cow-copy" || access.prediction === "demand-zero" ? ` ${t("page 상태가 바뀌었으므로 같은 시나리오를 다시 예측하려면 실습을 초기화하세요.", "Page state changed; reset the lab before retrying that scenario.")}` : ""}`,
    });
  };

  const isolation = heapIsolation(machine);
  const before = submitted?.before;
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
      kicker={t("필수 실습 · PAGE TABLE + COW", "REQUIRED LAB · PAGE TABLE + COW")}
      title={t("가상 주소 하나를 번역하고 fault를 처리하세요", "Translate one virtual address and handle its fault")}
      description={t(
        "가상 주소(VA)를 페이지 번호와 그 안의 위치로 나누세요. 최근 변환 기록(TLB)에 없어도 페이지 표의 항목(PTE)에서 찾을 수 있습니다. 부모와 자식이 같은 페이지를 공유하다가 한쪽이 쓰면 어떻게 될까요?",
        "Split the virtual address (VA) into a page number and an offset. Even if the recent translation cache (TLB) misses, a page table entry (PTE) can supply the mapping. What happens when one process writes to a page shared by parent and child?",
      )}
      className="virtual-memory-lab"
      actions={<button type="button" className="button button-secondary" onClick={reset}>{t("실습 초기화", "Reset lab")}</button>}
    >
      <span className="sr-only" data-interactive-ready={interactiveReady ? "true" : "false"} />
      {engineError ? <div className="memory-engine-error" role="alert">{engineError}</div> : null}
      <div className="virtual-memory-lab-body">
        <div className="memory-preset-row" role="group" aria-label={t("학습 예시 고르기", "Learning examples")}>
          <button type="button" className="button button-ghost" onClick={() => setPreset("shared")}>{t("1. 공유 읽기", "1. Shared read")}</button>
          <button type="button" className="button button-ghost" onClick={() => setPreset("cow")}>{t("2. COW 쓰기", "2. COW write")}</button>
          <button type="button" className="button button-ghost" onClick={() => setPreset("demand")}>{t("3. demand page", "3. Demand page")}</button>
          <button type="button" className="button button-ghost" onClick={() => setPreset("protection")}>{t("보호 fault 비교", "Compare protection fault")}</button>
        </div>

        <div className="memory-control-grid">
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
          {parts ? t(
            `10진수로 보면 ${parsedAddress} = ${parts.vpn} × ${MEMORY_PAGE_SIZE} + ${parts.offset}입니다. 한 페이지의 크기로 나눈 몫이 페이지 번호(${parts.vpn}), 나머지가 페이지 안의 위치(${parts.offset}바이트)입니다.`,
            `In decimal, ${parsedAddress} = ${parts.vpn} × ${MEMORY_PAGE_SIZE} + ${parts.offset}. Divide by the page size. The quotient is the page number (${parts.vpn}) and the remainder is the byte offset (${parts.offset}).`,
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

        {result ? (
          <div className="memory-translation-strip" role="group" aria-label={t("최근 주소 번역 결과", "Latest address translation result")}>
            <span>VA <strong>0x{result.virtualAddress.toString(16).padStart(4, "0")}</strong></span>
            <span>VPN <strong>0x{result.vpn.toString(16)}</strong></span>
            <span>offset <strong>0x{result.offset.toString(16).padStart(3, "0")}</strong></span>
            <span>frame <strong>{result.frame === null ? "—" : `F${result.frame}`}</strong></span>
            <span>PA <strong>{result.physicalAddress === null ? "—" : `0x${result.physicalAddress.toString(16)}`}</strong></span>
          </div>
        ) : null}

        <div className="memory-isolation-proof" role="group" aria-label={t("COW 격리 증거", "COW isolation check")}>
          <b>0x4018 · {t("프레임과 값", "Frame and value")} {before && t("· 직전 실행 전 → 후", "· before → after last run")}</b>
          <span>{t("부모", "Parent")}　{before && `F${before.parentFrame} · ${before.parentValue} → `}F{isolation.parentFrame} · {isolation.parentValue}</span>
          <span>{t("자식", "Child")}　{before && `F${before.childFrame} · ${before.childValue} → `}F{isolation.childFrame} · {isolation.childValue}</span>
          <strong>{isolation.isolated
            ? t("격리 증명", "ISOLATION PROVED")
            : isolation.separated
              ? isolation.parentValue !== 41
                ? t("부모 값이 바뀌었습니다. 초기화 후 자식만 써 보세요.", "Parent value changed. Reset and write only in the child.")
                : t("저장 칸이 나뉘었습니다. 자식에 다른 값을 써 보세요.", "Separate frames. Write a different value in the child.")
              : t("아직 공유 중", "STILL SHARED")}</strong>
        </div>

        <VirtualMemoryStateView machine={machine} locale={locale} />

        <div className="memory-evidence" role="status" aria-live="polite">
          {evidenceRows.map(([complete, label]) => (
            <span key={label} className={complete ? "is-complete" : undefined}>{complete ? "✓" : "○"} {label}</span>
          ))}
        </div>
        {canMasterVirtualMemoryLab(machine, evidence) ? <p className="memory-lab-mastered" role="status">{t("필수 실습 완료 — 주소 번역, COW 격리와 demand paging을 모두 증명했습니다.", "Required lab complete — you checked address translation, COW isolation, and demand paging.")}</p> : null}
        <noscript><p>{t("상호작용을 실행할 수 없어도 위의 초기 page table을 읽을 수 있습니다. JavaScript를 켜면 상태 전이를 직접 검증할 수 있습니다.", "The starting page table stays readable without JavaScript. Turn it on to run each step yourself.")}</p></noscript>
      </div>
    </InteractiveLab>
  );
}
