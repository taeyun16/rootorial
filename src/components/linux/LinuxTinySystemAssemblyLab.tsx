import { TraceRail } from "../interactive/SignalReadout";
import { useEffect, useId, useRef, useState } from "react";
import {
  canMasterTinyLinuxLab,
  createTinyLinuxMachine,
  inspectTinyLinuxStage,
  runTinyLinux,
  setTinyLinuxConfigField,
  tinyLinuxRequiredInspectionStages,
  type TinyLinuxAttempt,
  type TinyLinuxInspectionStage,
  type TinyLinuxMachine,
  type TinyLinuxPredictionId,
  type TinyLinuxPresetId,
} from "../../features/linux-runtime/assemble-a-tiny-linux";
import { useLocale } from "../../features/localization/localization";
import { ChoiceField } from "../interactive/ChoiceField";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { StepExplorer } from "../interactive/StepExplorer";

type Feedback = { correct: boolean; text: string };

const predictionOptions: ReadonlyArray<{
  id: TinyLinuxPredictionId;
  ko: string;
  en: string;
}> = [
  { id: "kernel-image-missing", ko: "firmware가 kernel image를 찾지 못함", en: "Firmware cannot find the kernel image" },
  { id: "initramfs-missing", ko: "kernel에 initramfs가 연결되지 않음", en: "No initramfs is attached to the kernel" },
  { id: "rootfs-unpack-failed", ko: "initramfs unpack 실패", en: "Initramfs unpack fails" },
  { id: "init-missing", ko: "rootfs에 PID 1 경로가 없음", en: "The PID 1 path is absent from the rootfs" },
  { id: "init-not-executable", ko: "/init 실행 bit가 없음", en: "/init has no execute bit" },
  { id: "init-interpreter-missing", ko: "/init interpreter가 없음", en: "The /init interpreter is missing" },
  { id: "pid1-exited", ko: "PID 1이 자식을 돌보기 전에 종료", en: "PID 1 exits before it can supervise children" },
  { id: "network-interface-missing", ko: "eth0 device가 없음", en: "The eth0 device is missing" },
  { id: "network-link-down", ko: "eth0 link가 down", en: "The eth0 link is down" },
  { id: "network-address-missing", ko: "service address가 없음", en: "The service address is missing" },
  { id: "synack-no-return-route", ko: "SYN-ACK return route가 없음", en: "The SYN-ACK has no return route" },
  { id: "service-exec-denied", ko: "reportd exec 권한 거부", en: "Executing reportd is denied" },
  { id: "listener-not-found", ko: "원격 요청을 받을 listener가 없음", en: "No listener matches the remote target" },
  { id: "report-path-search-denied", ko: "/srv 경로 탐색 권한 거부", en: "Path search under /srv is denied" },
  { id: "report-read-denied", ko: "report 파일의 group 읽기 거부", en: "Group read of the report file is denied" },
  { id: "accepted-fd-missing", ko: "accept한 연결의 fd가 없음", en: "The accepted connection fd is missing" },
  { id: "served", ko: "상대의 recv까지 18바이트 전달", en: "All 18 bytes reach remote recv" },
] as const;

const presetCopy: ReadonlyArray<{
  id: TinyLinuxPresetId;
  ko: string;
  en: string;
  required?: boolean;
}> = [
  { id: "layered-recovery", ko: "필수 · 3단계 복구", en: "Required · fix three layers", required: true },
  { id: "missing-kernel", ko: "연습 · kernel 없음", en: "Practice · missing kernel" },
  { id: "missing-initramfs", ko: "연습 · initramfs 없음", en: "Practice · missing initramfs" },
  { id: "healthy", ko: "관찰 · 정상", en: "Observe · healthy" },
] as const;

function actualBoundaryCopy(
  stopCode: TinyLinuxPredictionId,
  isKo: boolean,
): string {
  const selected = predictionOptions.find(({ id }) => id === stopCode);
  return selected ? (isKo ? selected.ko : selected.en) : stopCode;
}

function stageReceipt(
  attempt: TinyLinuxAttempt,
  stage: TinyLinuxInspectionStage,
  isKo: boolean,
): { title: string; claim: string; probe: string; value: string } {
  const { runtime } = attempt;
  if (stage === "rootfs") {
    return {
      title: isKo ? "artifact → rootfs" : "Artifact → rootfs",
      claim: isKo ? "kernel이 같은 initramfs를 /에 풀고 /init을 찾았습니다." : "The kernel unpacked the same initramfs at / and found /init.",
      probe: "boot log · ls -l /init",
      value: `${runtime.rootfs.archive} · ${runtime.rootfs.initPath} · ${runtime.rootfs.unpacked ? "unpacked" : "blocked"}`,
    };
  }
  if (stage === "pid1") {
    return {
      title: "rootfs → PID 1",
      claim: isKo ? "PID 1이 살아 있고, mount와 자식 프로세스 관리를 맡고 있습니다." : "PID 1 is alive and in charge of mounts and child processes.",
      probe: "ps · cat /proc/1/status · mount",
      value: `pid=${runtime.pid1.pid ?? "—"} · ${runtime.pid1.path} · supervising=${String(runtime.pid1.supervising)}`,
    };
  }
  if (stage === "listener") {
    return {
      title: "network → listener",
      claim: isKo ? "eth0에 service address가 있고, 원격에서 오는 요청을 받을 listener가 있습니다. 응답이 돌아갈 route는 따로 보는 값이라 아직 없을 수 있습니다." : "eth0 has the service address, and a listener accepts requests from the remote address. The return route is checked separately and may still be missing.",
      probe: "ip address · ip route get · ss -lntp",
      value: `${runtime.network.address ?? "no-address"} · via ${runtime.network.defaultGateway ?? "no-route"} · fd=${runtime.descriptors.listenerFd ?? "—"}`,
    };
  }
  if (stage === "report") {
    return {
      title: "credentials → report fd",
      claim: isKo ? "root가 아닌 reportd가 group 읽기 권한만으로 report 바이트를 읽었습니다." : "Non-root reportd read the report bytes using group read only.",
      probe: "id · namei -l · open/read trace",
      value: `uid=${runtime.service.uid} gid=${runtime.service.gid} · mode=${runtime.report.mode} · fd=${runtime.descriptors.reportFd ?? "—"}`,
    };
  }
  return {
    title: "accepted fd → remote recv",
    claim: isKo ? "listener와 accept한 fd를 구분하고, accept한 fd로 보낸 바이트가 상대의 recv에 빠짐없이 도착합니다." : "The listener and accepted fd stay separate, and every byte sent on the accepted fd arrives at the remote recv.",
    probe: "accept/send trace · peer recv",
    value: `listen=${runtime.descriptors.listenerFd ?? "—"} · accepted=${runtime.descriptors.acceptedFd ?? "—"} · send=${runtime.descriptors.sendFd ?? "—"} · ${runtime.delivery.sentBytes}/${runtime.delivery.receivedBytes} B`,
  };
}

export function LinuxTinySystemAssemblyLab({
  onCompletionChange,
}: {
  onCompletionChange: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const panelId = useId();
  const firstControlRef = useRef<HTMLButtonElement>(null);
  const [machine, setMachine] = useState<TinyLinuxMachine>(() => createTinyLinuxMachine());
  const [prediction, setPrediction] = useState<TinyLinuxPredictionId | "">("");
  const [activeStage, setActiveStage] = useState<TinyLinuxInspectionStage>("rootfs");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [engineError, setEngineError] = useState("");
  const [interactiveReady, setInteractiveReady] = useState(false);

  useEffect(() => setInteractiveReady(true), []);
  useEffect(() => setFeedback(null), [locale]);

  const latestAttempt = machine.attempts.at(-1);
  const mastered = canMasterTinyLinuxLab(machine);

  function acceptMachine(next: TinyLinuxMachine) {
    setMachine(next);
    onCompletionChange(canMasterTinyLinuxLab(next));
  }

  function choosePreset(preset: TinyLinuxPresetId) {
    const next = createTinyLinuxMachine(preset);
    setMachine(next);
    setPrediction("");
    setActiveStage("rootfs");
    setFeedback({
      correct: preset === "layered-recovery",
      text: preset === "layered-recovery"
        ? t("필수 예시로 되돌렸습니다. 상태를 바꾸기 전에 처음 멈출 곳을 예측하고 실행하세요.", "Back to the required example. Before changing anything, predict the first failure and run.")
        : t("연습 예시는 한 단계를 살펴보는 용도이고 완료에는 세지 않습니다. 필수 예시로 돌아오면 기록을 새로 시작합니다.", "Practice examples show one stage each and do not count toward completion. Returning to the required example starts a fresh journal."),
    });
    setEngineError("");
    onCompletionChange(false);
  }

  function changeConfig(
    field: "initMode" | "defaultGateway" | "reportMode",
    value: string,
  ) {
    try {
      const transition = setTinyLinuxConfigField(machine, field, value);
      if (!transition.ok) {
        setFeedback({ correct: false, text: t("허용된 값만 선택하세요.", "Choose one of the allowed values.") });
        return;
      }
      acceptMachine(transition.machine);
      setEngineError("");
      const repairCopy = {
        initMode: t("/init의 mode를 바꿨습니다. 같은 이미지에서 이제 처음 멈출 곳을 다시 예측하세요.", "Changed the /init mode. Predict where the same image now stops first."),
        defaultGateway: t("응답 route를 바꿨습니다. listener 다음에 요청이 어디까지 가는지 다시 예측하세요.", "Changed the return route. Predict how far a request now gets past the listener."),
        reportMode: t("report의 mode를 바꿨습니다. root 권한을 넓히지 않고 끝까지 가는지 예측하세요.", "Changed the report mode. Predict whether the request now goes all the way without extra root access."),
      } as const;
      setFeedback({ correct: true, text: repairCopy[field] });
    } catch {
      failEngine();
    }
  }

  function runAssembly() {
    if (!prediction) {
      setFeedback({
        correct: false,
        text: t("실행하기 전에 처음 멈출 곳을 예측하세요.", "Predict where it will stop first before you run it."),
      });
      return;
    }
    try {
      const transition = runTinyLinux(machine, prediction);
      if (!transition.ok) {
        setFeedback({ correct: false, text: t("예측을 채점하지 못했습니다. 예시를 다시 시작하세요.", "The prediction could not be graded. Restart the example.") });
        return;
      }
      const attempt = transition.machine.attempts.at(-1);
      acceptMachine(transition.machine);
      setEngineError("");
      setPrediction("");
      if (!attempt) return;
      setFeedback({
        correct: attempt.predictionCorrect,
        text: attempt.predictionCorrect
          ? attempt.stopCode === "served"
            ? t("예측이 맞았습니다. 이제 다섯 probe를 직접 열어 단계마다 확인한 것을 기록하세요.", "Prediction correct. Now open all five probes and record what each one shows.")
            : t(`예측이 맞았습니다: ${actualBoundaryCopy(attempt.stopCode, true)}. 이미 맞는 설정은 그대로 두고, 이 단계의 값 하나만 고치세요.`, `Prediction correct: ${actualBoundaryCopy(attempt.stopCode, false)}. Leave what already works alone and fix one value at this stage.`)
          : t(`예측은 ${actualBoundaryCopy(prediction, true)}였지만 실제 최초 중단은 ${actualBoundaryCopy(attempt.stopCode, true)}입니다. 상태는 바뀌지 않았으니 다시 예측할 수 있습니다.`, `You predicted ${actualBoundaryCopy(prediction, false)}, but the first actual stop is ${actualBoundaryCopy(attempt.stopCode, false)}. Nothing changed, so you can predict again.`),
      });
    } catch {
      failEngine();
    }
  }

  function inspectStage(stage: TinyLinuxInspectionStage) {
    try {
      const transition = inspectTinyLinuxStage(machine, stage);
      if (!transition.ok) {
        const text = transition.error === "stage-not-reached"
          ? t("마지막 실행이 아직 이 단계까지 오지 않았습니다. 앞 단계부터 고치세요.", "The latest run has not reached this stage. Fix the earlier one first.")
          : transition.error === "stage-already-inspected"
            ? t("이 probe는 이번 실행 기록에 이미 들어 있습니다.", "This probe is already recorded for this run.")
            : t("먼저 예시를 실행해 상태를 만드세요.", "Run the example first to see its state.");
        setFeedback({ correct: false, text });
        return;
      }
      acceptMachine(transition.machine);
      setEngineError("");
      setFeedback({
        correct: true,
        text: t("이 probe로 확인한 단계만 기록에 남겼습니다.", "Recorded only the stage this probe confirms."),
      });
    } catch {
      failEngine();
    }
  }

  function failEngine() {
    setEngineError(t(
      "시스템 조립 모델을 실행하지 못했습니다. 같은 필수 예시로 다시 시작할 수 있습니다.",
      "The system assembly model could not run. You can restart the same required example.",
    ));
    onCompletionChange(false);
  }

  function resetRequired() {
    choosePreset("layered-recovery");
    requestAnimationFrame(() => firstControlRef.current?.focus());
  }

  const stages = tinyLinuxRequiredInspectionStages.map((id, index) => ({
    id,
    index: String(index + 1).padStart(2, "0"),
    label: {
      rootfs: t("rootfs", "rootfs"),
      pid1: "PID 1",
      listener: t("listener", "listener"),
      report: t("report read", "report read"),
      response: t("remote recv", "remote recv"),
    }[id],
  }));
  const nextStage = stages.find(({ id }) =>
    latestAttempt?.stagesReached.includes(id) && !latestAttempt.inspections.includes(id),
  );
  const selectedReceipt = latestAttempt?.stagesReached.includes(activeStage)
    ? stageReceipt(latestAttempt, activeStage, isKo)
    : null;
  const evidenceRows = tinyLinuxRequiredInspectionStages.map((stage) => ({
    stage,
    complete: latestAttempt?.inspections.includes(stage) ?? false,
  }));

  return (
    <InteractiveLab
      preview={<div className="lab-strip">
        {tinyLinuxRequiredInspectionStages.map(id => <i key={id} data-current={activeStage === id}>{id}</i>)}
      </div>}
      kicker={t("필수 실습 · ASSEMBLE → PREDICT → PROBE", "REQUIRED LAB · ASSEMBLE → PREDICT → PROBE")}
      title={t("같은 이미지에서 처음 멈추는 곳만 세 번 고치세요", "Fix only the first failure, three times, in the same image")}
      description={t(
        "현재 설정에서 가장 먼저 멈출 곳을 찾으세요. 실행 기록에서 마지막으로 성공한 단계와 그다음 단서를 비교하세요. 실행할 때마다 먼저 예측하고, 한 번에 값 하나만 고치고, 마지막에 probe 다섯 개를 기록해야 마칠 수 있습니다. 모든 단계는 기록에서 다시 볼 수 있습니다.",
        "Where will the system stop first? Compare the last successful step with the next clue in the journal. To complete it, predict before each run, repair one value at a time, and record five final probes. Every step can be replayed from the journal.",
      )}
      resetAction={<button ref={firstControlRef} type="button" className="button button-secondary" onClick={resetRequired}>{t("필수 실습 초기화", "Reset required lab")}</button>}
      className="tiny-system-assembly-lab"
    >
      <span className="sr-only" data-interactive-ready={interactiveReady ? "true" : "false"} />
      {engineError ? (
        <div className="tiny-system-runtime-fallback" role="alert">
          <strong>{t("runtime fallback", "Runtime fallback")}</strong>
          <p>{engineError}</p>
          <button type="button" className="button button-secondary" onClick={resetRequired}>{t("예시 다시 시작", "Restart example")}</button>
        </div>
      ) : null}

      <div className="tiny-system-preset-row" role="group" aria-label={t("작은 Linux 예시 고르기", "Tiny Linux examples") }>
        {presetCopy.map((preset) => (
          <button
            type="button"
            className={`button button-ghost${machine.preset === preset.id ? " is-active" : ""}`}
            aria-pressed={machine.preset === preset.id}
            onClick={() => choosePreset(preset.id)}
            key={preset.id}
          >
            {isKo ? preset.ko : preset.en}{preset.required ? <span className="sr-only"> ({t("완료 경로", "completion path")})</span> : null}
          </button>
        ))}
      </div>

      <div className="tiny-system-config-grid">
        <article>
          <span>ARTIFACT</span>
          <strong>bzImage + initramfs.cpio</strong>
          <small>{machine.config.kernelImagePresent ? "kernel ✓" : "kernel ✕"} · {machine.config.initramfsAttached ? "rootfs ✓" : "rootfs ✕"}</small>
        </article>
        <ChoiceField
          label="/init mode"
          value={machine.config.initMode}
          onValueChange={(value) => changeConfig("initMode", value)}
          options={[
            { value: "0644", label: "0644 · rw-r--r--" },
            { value: "0755", label: "0755 · rwxr-xr-x" },
          ]}
        />
        <ChoiceField
          label={t("default return route", "Default return route")}
          value={machine.config.defaultGateway}
          onValueChange={(value) => changeConfig("defaultGateway", value)}
          options={[
            { value: "", label: t("없음", "None") },
            { value: "10.0.0.1", label: "default via 10.0.0.1" },
          ]}
        />
        <ChoiceField
          label="/srv/report.txt mode"
          value={machine.config.reportMode}
          onValueChange={(value) => changeConfig("reportMode", value)}
          options={[
            { value: "0600", label: "0600 · root only" },
            { value: "0640", label: "0640 · group read" },
            { value: "0666", label: "0666 · world write" },
          ]}
        />
      </div>

      <fieldset className="tiny-system-run-controls">
        <legend>{t("실행 전 최초 실패 예측", "Predict the first failure before running")}</legend>
        <ChoiceField
          label={t("다음 stop code", "Next stop code")}
          value={prediction}
          onValueChange={setPrediction}
          options={[
            ...predictionOptions.map((option) => ({ value: option.id, label: isKo ? option.ko : option.en })),
          ]}
        />
        <button type="button" className="button button-primary" onClick={runAssembly}>{t("부팅·요청 실행하고 확인", "Run boot and request, then grade")}</button>
      </fieldset>

      <div className={`tiny-system-live-feedback${feedback ? feedback.correct ? " is-correct" : " is-incorrect" : ""}`} role="status" aria-live="polite">
        <strong>{feedback ? feedback.correct ? t("상태 변화 확인", "State change verified") : t("예측을 다시 좁히세요", "Narrow the prediction") : t("지금 할 일", "Current task")}</strong>
        <p>{feedback?.text ?? t("상태를 바꾸기 전에 0644인 /init이 어디에서 멈출지 예측하세요.", "Before changing anything, predict where the system stops with /init at mode 0644.")}</p>
      </div>

      <TraceRail title={latestAttempt ? latestAttempt.id + " · " + latestAttempt.stopCode : t("검사 순서", "Probe order")}
        nodes={stages.map(({ id, label }) => {
          const reached = latestAttempt?.stagesReached.includes(id);
          const recorded = latestAttempt?.inspections.includes(id);
          return { name: label, value: recorded ? t("기록함", "Recorded") : reached ? t("검사 가능", "Probe") : "—",
            state: recorded ? "done" : reached ? "active" : undefined };
        })} />
      {latestAttempt ? (
        <div className="tiny-system-attempt" aria-label={t("최근 실행 결과", "Latest run result") }>
          <header>
            <div><span>{latestAttempt.id}</span><strong>{latestAttempt.stopCode}</strong></div>
            <span className={latestAttempt.predictionCorrect ? "is-correct" : "is-incorrect"}>{latestAttempt.predictionCorrect ? t("예측 일치", "Prediction matched") : t("예측 불일치", "Prediction differed")}</span>
          </header>
          <ol>
            {latestAttempt.events.map((event, index) => <li key={`${event}-${index}`}><span>{String(index + 1).padStart(2, "0")}</span><code>{event}</code></li>)}
          </ol>
        </div>
      ) : null}

      <div className="tiny-system-inspection-workspace">
        <header>
          <span>{t("최종 실행 증거", "Final-run evidence")}</span>
          <p>{t(
            "먼저 파일 시스템과 첫 프로세스(PID 1)로 부팅을 확인하세요. 다음은 서비스가 연결을 기다리는지, 마지막은 파일을 읽고 상대가 응답을 받았는지 확인합니다. 각 탭에서 직접 결과를 기록하세요.",
            "Check boot with the filesystem and first process (PID 1). Then check whether the service is listening. Finally, verify that it read the file and the peer received the response. Record each result in its tab.",
          )}</p>
          {latestAttempt && <p aria-live="polite">
            {t("이번 실행에서 기록한 단계", "Stages recorded this run")} {latestAttempt.inspections.length}/{stages.length}
            {nextStage && t(` · 다음 확인 항목은 ${nextStage.label}입니다.`, ` · Next check: ${nextStage.label}.`)}
          </p>}
        </header>
        <StepExplorer
          stages={stages}
          activeStage={activeStage}
          onStageChange={setActiveStage}
          ariaLabel={t("작은 Linux readiness probe 단계", "Tiny Linux readiness probe stages")}
          panelId={panelId}
        />
        <section className="tiny-system-inspection-panel" id={panelId} aria-live="polite">
          {selectedReceipt ? (
            <>
              <span>{selectedReceipt.title}</span>
              <h4>{selectedReceipt.claim}</h4>
              <dl><div><dt>PROBE</dt><dd><code>{selectedReceipt.probe}</code></dd></div><div><dt>OBSERVED</dt><dd><code>{selectedReceipt.value}</code></dd></div></dl>
              <button
                type="button"
                className="button button-secondary"
                disabled={latestAttempt?.inspections.includes(activeStage)}
                onClick={() => inspectStage(activeStage)}
              >
                {latestAttempt?.inspections.includes(activeStage) ? t("이 실행에 기록됨", "Recorded for this run") : t("probe 실행·증거 기록", "Run probe and record evidence")}
              </button>
            </>
          ) : <p>{latestAttempt
            ? t(`마지막 실행은 ${activeStage} 단계까지 오지 않았습니다. 여기서 준비됐다고 기록하지 말고, 앞에서 처음 멈춘 곳을 고치세요.`, `The latest run did not reach the ${activeStage} stage. Do not record it as ready; fix the earlier failure first.`)
            : t("예시를 먼저 실행하면 단계마다 실제 상태가 나타납니다.", "Run the example first to see the actual state at each stage.")}</p>}
        </section>
      </div>

      <div className="tiny-system-assembly-evidence" role="status" aria-live="polite">
        {evidenceRows.map(({ stage, complete }) => <span className={complete ? "is-complete" : undefined} key={stage}>{complete ? "✓" : "○"} {stage}</span>)}
      </div>
      {mastered ? <p className="tiny-system-lab-mastered" role="status">{t("필수 조립 완료 — 처음 멈추는 곳 세 군데를 차례로 고치고, 다섯 단계가 준비됐음을 각각의 probe로 확인했습니다.", "Required assembly complete — you fixed three failures in order and confirmed all five stages with their own probes.")}</p> : null}
      <noscript><p>{t("JavaScript가 없어도 위 설명은 읽을 수 있습니다. JavaScript를 켜면 브라우저 안의 모델로 실습을 마칠 수 있습니다.", "The explanation above stays readable without JavaScript. Turn it on to complete the lab with the in-browser model.")}</p></noscript>
    </InteractiveLab>
  );
}
