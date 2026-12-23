import { TraceRail } from "../interactive/SignalReadout";
import { useEffect, useState } from "react";
import {
  canMasterStorageLab,
  crashStorageMachine,
  createStorageHardLink,
  createStorageMachine,
  emptyStorageLabEvidence,
  fsyncStoragePath,
  readStoragePath,
  resolveStoragePath,
  setStorageMountActive,
  storageLabEvidenceAfterCrash,
  storageLabEvidenceAfterHardLink,
  storageLabEvidenceAfterResolution,
  storageLabEvidenceAfterUnlink,
  traceStorageOffset,
  unlinkStoragePath,
  writeStoragePath,
  type StorageDeviceId,
  type StorageLabEvidence,
  type StorageMachine,
  type StorageOffsetTrace,
  type StoragePathPrediction,
} from "../../features/linux-runtime/storage-and-filesystems";
import { useLocale } from "../../features/localization/localization";
import { ChoiceField } from "../interactive/ChoiceField";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { StorageStateView } from "./StorageStateView";

type Feedback = { correct: boolean; text: string };

function numericInput(value: string): number | null {
  const normalized = value.trim().toLowerCase();
  if (!/^(?:0x[0-9a-f]+|[0-9]+)$/.test(normalized)) return null;
  const parsed = Number.parseInt(normalized, normalized.startsWith("0x") ? 16 : 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

const initialPrediction = {
  device: "" as StorageDeviceId | "",
  inode: "",
  logicalBlock: "",
  inBlockOffset: "",
  deviceBlock: "",
  deviceByteAddress: "",
};

export function LinuxStoragePathLab({
  onCompletionChange,
}: {
  onCompletionChange: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [machine, setMachine] = useState<StorageMachine>(createStorageMachine);
  const [path, setPath] = useState("/srv/data/report.bin");
  const [offset, setOffset] = useState("0x1340");
  const [prediction, setPrediction] = useState(initialPrediction);
  const [trace, setTrace] = useState<StorageOffsetTrace | null>(null);
  const [submitted, setSubmitted] = useState<{ key: string; label: string; machine: StorageMachine } | null>(null);
  const [evidence, setEvidence] = useState<StorageLabEvidence>(emptyStorageLabEvidence);
  const [writeValue, setWriteValue] = useState("candidate-v2");
  const [crashPrediction, setCrashPrediction] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [interactiveReady, setInteractiveReady] = useState(false);
  const [engineError, setEngineError] = useState("");
  // The unmounted view is a separate path experiment. Keep the mounted
  // machine itself so the restored trace still has the same provenance.
  const [mountedTask, setMountedTask] = useState<{
    machine: StorageMachine;
    path: string;
    offset: string;
    prediction: typeof prediction;
    trace: typeof trace;
    submitted: typeof submitted;
  } | null>(null);
  const labComplete = canMasterStorageLab(mountedTask?.machine ?? machine, evidence);

  useEffect(() => setInteractiveReady(true), []);
  useEffect(() => {
    onCompletionChange(labComplete);
  }, [labComplete, onCompletionChange]);
  useEffect(() => {
    setFeedback(null);
    setEngineError("");
  }, [locale]);

  const updateCompletion = (nextMachine: StorageMachine, nextEvidence: StorageLabEvidence) => {
    onCompletionChange(canMasterStorageLab(nextMachine, nextEvidence));
  };

  const inputKey = JSON.stringify({ path, offset, prediction });
  const inputLabel = `${path} · offset ${offset} · ${prediction.device || "—"}:inode ${prediction.inode || "—"} · LBN ${prediction.logicalBlock || "—"} · in-block ${prediction.inBlockOffset || "—"} · block ${prediction.deviceBlock || "—"} · byte ${prediction.deviceByteAddress || "—"}`;
  const resultCurrent = submitted?.key === inputKey && submitted.machine === machine && !engineError;

  const reset = () => {
    setMountedTask(null);
    setMachine(createStorageMachine());
    setPath("/srv/data/report.bin");
    setOffset("0x1340");
    setPrediction(initialPrediction);
    setTrace(null);
    setSubmitted(null);
    setEvidence(emptyStorageLabEvidence);
    setWriteValue("candidate-v2");
    setCrashPrediction("");
    setFeedback(null);
    setEngineError("");
    onCompletionChange(false);
  };

  const toggleMount = () => {
    setMountedTask(mountedTask ? null : { machine, path, offset, prediction, trace, submitted });
    setMachine(mountedTask?.machine ?? setStorageMountActive(machine, "/srv/data", false));
    setPath(mountedTask?.path ?? "/srv/data/README.local");
    setOffset(mountedTask?.offset ?? "0");
    setPrediction(mountedTask?.prediction ?? initialPrediction);
    setTrace(mountedTask?.trace ?? null);
    setSubmitted(mountedTask?.submitted ?? null);
    setEngineError("");
    setFeedback(null);
  };

  const runPathTrace = () => {
    const byteOffset = numericInput(offset);
    const inode = numericInput(prediction.inode);
    const logicalBlock = numericInput(prediction.logicalBlock);
    const inBlockOffset = numericInput(prediction.inBlockOffset);
    const deviceBlock = numericInput(prediction.deviceBlock);
    const deviceByteAddress = numericInput(prediction.deviceByteAddress);
    if (byteOffset === null || !prediction.device || inode === null || logicalBlock === null || inBlockOffset === null || deviceBlock === null || deviceByteAddress === null) {
      setFeedback({ correct: false, text: t("경로, offset, 예측 값 여섯 개를 모두 채우세요. 0x로 시작하는 16진수도 됩니다.", "Fill in the path, offset, and all six predictions. Hex values starting with 0x are accepted.") });
      return;
    }
    try {
      const submitted: StoragePathPrediction = {
        byteOffset,
        device: prediction.device,
        inode,
        logicalBlock,
        inBlockOffset,
        deviceBlock,
        deviceByteAddress,
      };
      const actualTrace = traceStorageOffset(machine, path, byteOffset);
      const nextEvidence = storageLabEvidenceAfterResolution(machine, path, submitted, evidence);
      const correct = (mountedTask || (path === "/srv/data/report.bin" && byteOffset === 0x1340))
        && actualTrace.found
        && actualTrace.device === submitted.device
        && actualTrace.inode === submitted.inode
        && actualTrace.logicalBlock === submitted.logicalBlock
        && actualTrace.inBlockOffset === submitted.inBlockOffset
        && actualTrace.deviceBlock === submitted.deviceBlock
        && actualTrace.deviceByteAddress === submitted.deviceByteAddress;
      setTrace(actualTrace);
      setSubmitted({ key: inputKey, label: inputLabel, machine });
      setEngineError("");
      if (!mountedTask) {
        setEvidence(nextEvidence);
        updateCompletion(machine, nextEvidence);
      }
      setFeedback({
        correct,
        text: correct && mountedTask
          ? t("비교 예측이 맞았습니다. 마운트를 복원하면 원래 과제를 이어갈 수 있습니다.", "Comparison correct. Remount to continue the original task.")
          : correct
          ? t("예측이 맞았습니다. datafs inode 17의 logical block 1은 device block 44에 있고, block 안 offset 0x340은 그대로이므로 주소는 0x2c340입니다.", "Prediction correct. Logical block 1 of datafs inode 17 maps to device block 44; the in-block offset 0x340 carries over, giving 0x2c340.")
          : actualTrace.found
            ? t(`실제 trace는 ${actualTrace.device}:inode ${actualTrace.inode}, LBN ${actualTrace.logicalBlock}, block 안 0x${actualTrace.inBlockOffset?.toString(16)}, device block ${actualTrace.deviceBlock}, byte 0x${actualTrace.deviceByteAddress?.toString(16)}입니다. inode 번호는 filesystem과 짝을 지어야 뜻이 있으니, 둘을 함께 다시 입력하세요.`, `The trace is ${actualTrace.device}:inode ${actualTrace.inode}, LBN ${actualTrace.logicalBlock}, in-block 0x${actualTrace.inBlockOffset?.toString(16)}, device block ${actualTrace.deviceBlock}, byte 0x${actualTrace.deviceByteAddress?.toString(16)}. An inode number only means something together with its filesystem, so enter both again.`)
            : t("지금 mount 상태에서는 이 경로로 파일과 block을 찾지 못했습니다. mount 상태와 절대 경로를 확인하세요.", "With the current mounts, this path does not reach a file and block. Check the mount state and the absolute path."),
      });
    } catch {
      setEngineError(t("저장 경로 모델을 실행하지 못했습니다. 실습을 초기화해 다시 시작하세요.", "The storage-path model could not run. Reset the lab to start again."));
      if (!mountedTask) onCompletionChange(false);
    }
  };

  const createLink = () => {
    try {
      const result = createStorageHardLink(machine, "/srv/data/report.bin", "/srv/data/report.link");
      const nextEvidence = storageLabEvidenceAfterHardLink(machine, result, "/srv/data/report.bin", "/srv/data/report.link", evidence);
      setMachine(result.machine);
      setEvidence(nextEvidence);
      setEngineError("");
      updateCompletion(result.machine, nextEvidence);
      setFeedback({
        correct: result.ok,
        text: result.ok
          ? t("report.link라는 이름이 하나 더 생겼습니다. 두 이름이 같은 datafs inode 17과 같은 block을 가리키므로 link count는 2입니다.", "report.link was added as a second name. Both names point to datafs inode 17 and the same blocks, so the link count is now 2.")
          : t(`hard link를 만들지 못했습니다: ${result.error}. 먼저 경로 추적을 맞히고, 이름이 이미 있으면 초기화하세요.`, `Could not create the hard link: ${result.error}. Get the path trace right first, or reset if the name already exists.`),
      });
    } catch {
      setEngineError(t("hard link를 만들지 못했습니다. 초기화한 뒤 다시 시작하세요.", "Creating the hard link failed. Reset and start again."));
      onCompletionChange(false);
    }
  };

  const unlinkOriginal = () => {
    try {
      const result = unlinkStoragePath(machine, "/srv/data/report.bin");
      const nextEvidence = storageLabEvidenceAfterUnlink(machine, result, "/srv/data/report.bin", "/srv/data/report.link", evidence);
      setMachine(result.machine);
      setEvidence(nextEvidence);
      setPath("/srv/data/report.link");
      setEngineError("");
      updateCompletion(result.machine, nextEvidence);
      setFeedback({
        correct: result.ok && nextEvidence.unlinkLifetimeVerified,
        text: result.ok
          ? nextEvidence.unlinkLifetimeVerified
            ? t("원래 이름만 사라졌고, report.link는 여전히 inode 17과 그 data를 가리킵니다. link count는 1입니다. 이름 변경은 이미 디스크에 반영됐다고 보고, 이후 crash에서는 파일 내용만 견줍니다.", "Only the original name is gone; report.link still points to inode 17 and its data, with link count 1. The lab treats this name change as already on disk, so later crashes compare file contents only.")
            : t("unlink는 됐지만, 그 전에 hard link로 같은 inode를 가리키는지 확인하지 않았습니다. 초기화하고 순서대로 다시 하세요.", "unlink ran, but you did not first show through a hard link that both names share the inode. Reset and redo the steps in order.")
          : t(`unlink를 실행하지 못했습니다: ${result.error}. report.link를 먼저 만드세요.`, `Could not unlink: ${result.error}. Create report.link first.`),
      });
    } catch {
      setEngineError(t("unlink를 실행하지 못했습니다. 초기화한 뒤 다시 시작하세요.", "The unlink failed. Reset and start again."));
      onCompletionChange(false);
    }
  };

  const writeCache = () => {
    if (!writeValue.trim()) {
      setFeedback({ correct: false, text: t("cache에 쓸 새 문자열을 입력하세요.", "Enter a new string to write into the cache.") });
      return;
    }
    try {
      const result = writeStoragePath(machine, "/srv/data/report.link", writeValue);
      setMachine(result.machine);
      setEngineError("");
      updateCompletion(result.machine, evidence);
      setFeedback({
        correct: result.ok,
        text: result.ok
          ? t(`write가 반환되어 cache에는 “${writeValue}”가 보이지만, disk에는 아직 이전 값이 있습니다. 이제 crash 뒤 결과를 예측하세요.`, `write returned, so cache shows “${writeValue}” while disk still keeps its prior value. Predict the crash result next.`)
          : t(`write를 실행하지 못했습니다: ${result.error}. hard link와 unlink를 먼저 마치세요.`, `Could not write: ${result.error}. Complete the hard-link and unlink steps first.`),
      });
    } catch {
      setEngineError(t("cache에 쓰지 못했습니다. 초기화한 뒤 다시 시작하세요.", "The cache write failed. Reset and start again."));
      onCompletionChange(false);
    }
  };

  const fsyncFile = () => {
    try {
      const target = resolveStoragePath(machine, "/srv/data/report.link");
      if (!evidence.dirtyCrashPredicted || target.inode?.kind !== "file" || !target.inode.dirty) {
        setFeedback({ correct: false, text: t("fsync는 첫 crash 뒤 두 번째 round에서 새 값을 쓴 다음에만 할 수 있습니다.", "Fsync becomes available only in the second round, after the first crash and a new write.") });
        return;
      }
      const result = fsyncStoragePath(machine, "/srv/data/report.link");
      setMachine(result.machine);
      setEngineError("");
      updateCompletion(result.machine, evidence);
      setFeedback({
        correct: result.ok,
        text: result.ok
          ? t("fsync가 끝났습니다. 캐시와 디스크의 값을 비교하고 재시작 후 읽힐 값을 예측하세요.", "fsync finished. Compare the cache and disk values and predict what you will read after restart.")
          : t(`fsync를 실행하지 못했습니다: ${result.error}.`, `Could not fsync: ${result.error}.`),
      });
    } catch {
      setEngineError(t("fsync를 실행하지 못했습니다. 초기화한 뒤 다시 시작하세요.", "The fsync failed. Reset and start again."));
      onCompletionChange(false);
    }
  };

  const injectCrash = () => {
    try {
      if (!crashPrediction.trim()) {
        setFeedback({ correct: false, text: t("crash를 일으키기 전에, 뒤에 남을 version marker를 먼저 예측하세요.", "Before you crash the system, predict which version marker will remain.") });
        return;
      }
      const target = resolveStoragePath(machine, "/srv/data/report.link");
      if (!target.found || target.inode?.kind !== "file") {
        setFeedback({ correct: false, text: t("crash를 볼 report.link가 아직 없습니다. link와 unlink를 순서대로 하세요.", "There is no report.link to crash-test yet. Run link, then unlink.") });
        return;
      }
      const phase = target.inode.dirty ? "dirty" : "synced";
      if (phase === "synced" && !evidence.dirtyCrashPredicted) {
        setFeedback({ correct: false, text: t("먼저 새 값을 쓴 다음 fsync 없이 재시작해 값을 확인하세요.", "First write a new value and check it after a restart without fsync.") });
        return;
      }
      const nextMachine = crashStorageMachine(machine);
      const nextEvidence = storageLabEvidenceAfterCrash(machine, nextMachine, "/srv/data/report.link", crashPrediction, phase, evidence);
      const gainedEvidence = phase === "dirty"
        ? !evidence.dirtyCrashPredicted && nextEvidence.dirtyCrashPredicted
        : !evidence.syncedCrashPredicted && nextEvidence.syncedCrashPredicted;
      const actual = readStoragePath(nextMachine, "/srv/data/report.link");
      const attemptCorrect = actual !== null && crashPrediction === actual;
      setMachine(nextMachine);
      setEvidence(nextEvidence);
      setEngineError("");
      updateCompletion(nextMachine, nextEvidence);
      setFeedback({
        correct: attemptCorrect,
        text: attemptCorrect
          ? gainedEvidence
            ? phase === "dirty"
              ? t(`예측이 맞았습니다. 이 실험은 자동으로 저장되기 전에 전원이 꺼져 디스크 값 “${actual}”로 돌아갔습니다. 실제로는 fsync 없이도 이미 저장된 경우가 있습니다. 이제 다른 값을 write → fsync → crash 순서로 해 보세요.`, `Prediction correct. Power failed before background writeback, so the file reverted to “${actual}”. On a real system the write may have reached disk even without fsync. Now write a different value, fsync it, and crash again.`)
              : t(`예측이 맞았습니다. fsync한 “${actual}”가 crash 뒤에도 남았습니다. 필수 저장 실습을 마쳤습니다.`, `Prediction correct. The fsynced value “${actual}” survived the crash, completing the required storage lab.`)
            : phase === "dirty"
              ? t(`예측대로 디스크에 있던 값 “${actual}”로 돌아갔지만, 두 번째 round에서도 fsync를 빠뜨렸습니다. 새 값을 다시 쓰고 fsync한 뒤 crash하세요.`, `As you predicted, the file reverted to the on-disk value “${actual}”, but you skipped fsync again in the second round. Write a new value, fsync it, then crash.`)
              : t(`예측은 지금 디스크 값 “${actual}”와 맞지만, 두 번째 round에서 새 값을 쓰지 않았습니다. 새 값을 쓰고 fsync한 뒤 다시 예측하고 crash하세요.`, `Your prediction matches the current disk value “${actual}”, but no new value was written in the second round. Write a new value, fsync it, then predict and crash again.`)
          : t(`예측 “${crashPrediction}”과 실제로 디스크에 남은 “${actual}”가 다릅니다. link와 unlink 결과는 그대로이니, 새 값을 쓴 뒤 이번 round에 fsync했는지를 따져 다시 예측하고 crash하세요.`, `Your prediction “${crashPrediction}” differs from what stayed on disk, “${actual}”. The link and unlink results are kept, so write a new value and predict again based on whether this round used fsync.`),
      });
      setCrashPrediction("");
      if (phase === "dirty" && gainedEvidence) {
        setWriteValue("durable-v3");
      }
    } catch {
      setEngineError(t("crash 모델을 실행하지 못했습니다. 초기화한 뒤 다시 시작하세요.", "The crash model could not run. Reset and start again."));
      onCompletionChange(false);
    }
  };

  const activeResolution = resolveStoragePath(machine, path);
  const survivorResolution = resolveStoragePath(machine, "/srv/data/report.link");
  const canFsyncSecondRound = evidence.dirtyCrashPredicted
    && survivorResolution.inode?.kind === "file"
    && survivorResolution.inode.dirty;
  const evidenceRows = [
    [evidence.pathPredictionCorrect, t("mount·inode·block 주소 예측", "Predict mount, inode, and block address")],
    [evidence.hardLinkIdentityVerified, t("hard link가 같은 inode를 가리킴", "Hard link points to the same inode")],
    [evidence.unlinkLifetimeVerified, t("unlink 뒤 남은 이름으로 파일이 유지됨", "File survives unlink under its other name")],
    [evidence.dirtyCrashPredicted, t("1차 · fsync 없이 재시작한 뒤의 값 예측", "Round 1 · Predict the value after restart without fsync")],
    [evidence.syncedCrashPredicted, t("2차 · fsync 후 재시작한 뒤의 값 예측", "Round 2 · Predict the value after restart with fsync")],
  ] as const;

  return (
    <InteractiveLab
      preview={<div><small>/srv/data · mount</small><b>{machine.mounts.find(mount => mount.path === "/srv/data")?.active ? "datafs" : "rootfs"}</b>+ {offset || "—"}</div>}
      kicker={t("필수 실습 · PATH → BLOCK → DURABILITY", "REQUIRED LAB · PATH → BLOCK → DURABILITY")}
      title={t("파일 하나의 이름, inode, block, crash 뒤 운명을 직접 바꿔 보세요", "Change one file's names, inode, blocks, and what survives a crash")}
      description={t("예측 → 경로 추적 → hard link·unlink → fsync 없이 crash → 두 번째 write·fsync·crash를 실제로 차례대로 해야 마칠 수 있습니다. link와 unlink는 이미 디스크에 반영됐다고 보고, 두 번의 crash에서는 파일 내용이 남는지만 봅니다.", "To finish, actually run each step in order: predict → trace the path → hard link and unlink → crash without fsync → write, fsync, and crash again. Link and unlink are treated as already on disk, so the two crashes only compare whether the file contents survive.")}
      className="storage-path-lab"
      resetAction={<button type="button" className="button button-secondary" onClick={reset}>{t("실습 초기화", "Reset lab")}</button>}
    >
      <span className="sr-only" data-interactive-ready={interactiveReady ? "true" : "false"} />
      {engineError ? <div className="storage-engine-error" role="alert">{engineError}</div> : null}
      <div className="storage-lab-body">
        <div className="storage-preset-row" role="group" aria-label={t("mount 상태 고르기", "Mount state")}>
          <div className="mount-view" role="status">
            <strong>/srv/data → {mountedTask ? "rootfs" : "datafs"}</strong>
            <span>{mountedTask
              ? t("비교 중 · README.local이 보입니다. 원래 과제의 입력과 진행은 보존됩니다.", "Comparing · README.local is visible. Your task inputs and progress are preserved.")
              : t("datafs가 rootfs의 디렉터리를 가립니다.", "The datafs mount hides the directory on rootfs.")}</span>
          </div>
          <button type="button" className="button button-ghost" onClick={toggleMount}>{mountedTask
            ? t("다시 mount하고 과제 이어가기", "Remount and resume task")
            : t("unmount해 가려진 쪽 보기", "Unmount to see what was hidden")}</button>
        </div>

        <div className="storage-control-grid">
          <label className="storage-wide-control"><span>{t("절대 경로", "Absolute path")}</span><input aria-label={t("추적할 저장 경로", "Storage path to trace")} value={path} onChange={(event) => setPath(event.target.value)} spellCheck={false} /></label>
          <label><span>{t("파일 offset", "File offset")}</span><input aria-label={t("추적할 파일 offset", "File offset to trace")} value={offset} onChange={(event) => setOffset(event.target.value)} spellCheck={false} /></label>
          <ChoiceField label={t("filesystem 예측", "Predict filesystem")} value={prediction.device} onValueChange={(value) => setPrediction((current) => ({ ...current, device: value }))} options={[{ value: "rootfs", label: "rootfs" }, { value: "datafs", label: "datafs" }]} />
          <label><span>inode</span><input aria-label={t("inode 번호 예측", "Predicted inode number")} value={prediction.inode} onChange={(event) => setPrediction((current) => ({ ...current, inode: event.target.value }))} inputMode="numeric" /></label>
          <label><span>logical block</span><input aria-label={t("logical block 예측", "Predicted logical block")} value={prediction.logicalBlock} onChange={(event) => setPrediction((current) => ({ ...current, logicalBlock: event.target.value }))} inputMode="numeric" /></label>
          <label><span>in-block offset</span><input aria-label={t("block 내부 offset 예측", "Predicted in-block offset")} value={prediction.inBlockOffset} onChange={(event) => setPrediction((current) => ({ ...current, inBlockOffset: event.target.value }))} spellCheck={false} /></label>
          <label><span>device block</span><input aria-label={t("device block 예측", "Predicted device block")} value={prediction.deviceBlock} onChange={(event) => setPrediction((current) => ({ ...current, deviceBlock: event.target.value }))} inputMode="numeric" /></label>
          <label className="storage-wide-control"><span>device byte address</span><input aria-label={t("device byte 주소 예측", "Predicted device byte address")} value={prediction.deviceByteAddress} onChange={(event) => setPrediction((current) => ({ ...current, deviceByteAddress: event.target.value }))} spellCheck={false} /></label>
          <button type="button" className="button button-primary storage-run-action" onClick={runPathTrace}>{t("path·block trace 실행", "Run path and block trace")}</button>
        </div>

        {submitted ? (
          <div className="storage-result-provenance lab-execution-provenance" data-evidence={resultCurrent ? "current" : "stale"} role="status" aria-live="polite">
            <strong>{resultCurrent ? t("지금 입력과 상태로 실행한 추적", "Trace for the current inputs and state") : t("이전에 실행한 추적 — 지금 입력과 상태로는 아직 추적하지 않았습니다", "Previous trace — the current inputs and state have not been traced yet")}</strong>
            <p>{t("실행한 입력", "Submitted inputs")}: {submitted.label}</p>
            {!resultCurrent ? <p>{t("현재 입력", "Current inputs")}: {inputLabel}. {t("아래 추적은 이전에 실행한 결과이고, 피드백은 마지막으로 실행한 동작에 대한 것입니다. 경로 추적을 다시 실행하면 새 결과가 나옵니다. 이미 마친 항목은 그대로 남습니다.", "The trace below is from the previous run, and the feedback describes the last action. Run the path trace again to update it. Items you already completed stay completed.")}</p> : null}
          </div>
        ) : null}

        {feedback ? <p className={`storage-feedback ${feedback.correct ? "is-correct" : "is-incorrect"}`} role="status" aria-live="polite">{feedback.text}</p> : !mountedTask && <p className="storage-feedback" role="status" aria-live="polite">{t("힌트: 0x1340 ÷ 0x1000에서 quotient와 remainder를 먼저 구하세요.", "Hint: start with the quotient and remainder of 0x1340 ÷ 0x1000.")}</p>}

        {trace && resultCurrent && trace.device && trace.deviceByteAddress !== null && <TraceRail title={path + " · " + offset} nodes={[
          { name: trace.device, value: "inode " + trace.inode },
          { name: "LBN", value: trace.logicalBlock },
          { name: t("장치 블록", "Device block"), value: trace.deviceBlock },
          { name: "+ " + trace.inBlockOffset + " B", value: "0x" + trace.deviceByteAddress.toString(16), state: "active" },
        ]} />}
        {trace ? (
          <div className="storage-trace" role="group" aria-label={t("최근 path와 block trace", "Latest path and block trace")}>
            <article><span>namespace</span><strong>{trace.device ?? "—"}</strong></article>
            <article><span>dentry → inode</span><strong>{trace.inode ?? "—"}</strong></article>
            <article><span>logical block</span><strong>{trace.logicalBlock ?? "—"} + 0x{trace.inBlockOffset?.toString(16) ?? "—"}</strong></article>
            <article><span>extent</span><strong>device block {trace.deviceBlock ?? "—"}</strong></article>
            <article><span>device byte</span><strong>{trace.deviceByteAddress === null ? "—" : `0x${trace.deviceByteAddress.toString(16)}`}</strong></article>
          </div>
        ) : activeResolution.steps.length > 0 ? (
          <div className="storage-trace" role="group" aria-label={t("현재 pathname 탐색 단계", "Current pathname lookup steps")}>
            {activeResolution.steps.map((step, index) => <article key={`${step.kind}-${index}`}><span>{step.kind}</span><strong>{step.kind === "mount" ? `${step.mountPoint}: ${step.fromDevice} → ${step.toDevice}` : `${step.device}:dir ${step.directoryInode} / ${step.name} → inode ${step.inode}`}</strong></article>)}
          </div>
        ) : null}

        <StorageStateView machine={machine} locale={locale} />

        {!mountedTask && <div className="storage-control-grid" role="group" aria-label={t("link와 crash 단계", "Link and crash steps")}>
          <button type="button" className="button button-secondary" onClick={createLink} disabled={!evidence.pathPredictionCorrect}>{t("report.link 만들기", "Create report.link")}</button>
          <button type="button" className="button button-secondary" onClick={unlinkOriginal} disabled={!evidence.hardLinkIdentityVerified}>{t("원본 report.bin unlink", "Unlink original report.bin")}</button>
          <label className="storage-wide-control"><span>{t("cache에 쓸 값", "Value to write into cache")}</span><input aria-label={t("cache write 값", "Cache write value")} value={writeValue} onChange={(event) => setWriteValue(event.target.value)} /></label>
          <button type="button" className="button button-secondary" onClick={writeCache} disabled={!evidence.unlinkLifetimeVerified}>{t("이 round에 cache 쓰기", "Write cache this round")}</button>
          <button type="button" className="button button-secondary" onClick={fsyncFile} disabled={!canFsyncSecondRound}>{t("두 번째 round: file fsync", "Second round: fsync file")}</button>
          <label className="storage-wide-control"><span>{t("crash 뒤 version marker 예측", "Predict version marker after crash")}</span><input aria-label={t("crash 뒤 남을 version marker 예측", "Predicted version marker after crash")} value={crashPrediction} onChange={(event) => setCrashPrediction(event.target.value)} /></label>
          <button type="button" className="button button-primary storage-run-action" onClick={injectCrash} disabled={!evidence.unlinkLifetimeVerified}>{t("이 round crash 주입·확인", "Crash this round and evaluate")}</button>
        </div>}

        <div className="storage-evidence" role="status" aria-live="polite">
          {evidenceRows.map(([complete, label]) => <span key={label} className={complete ? "is-complete" : undefined}>{complete ? "✓" : "○"} {label}</span>)}
        </div>
        {labComplete ? <p className="storage-lab-mastered" role="status">{t("필수 실습 완료 — 경로 추적, hard link와 파일 수명, fsync 전후의 crash를 차례대로 확인했습니다.", "Required lab complete — you traced the path, followed the file's lifetime through a hard link, and compared crashes before and after fsync, in order.")}</p> : null}
        <noscript><p>{t("JavaScript 없이도 위의 처음 상태 설명은 읽을 수 있습니다. JavaScript를 켜면 각 단계를 직접 해 볼 수 있습니다.", "The description of the starting state stays readable without JavaScript. Turn it on to run each step yourself.")}</p></noscript>
      </div>
    </InteractiveLab>
  );
}
