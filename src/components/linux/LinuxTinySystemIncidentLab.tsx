import { useEffect, useRef, useState } from "react";
import {
  canCompleteTinyLinuxIncidents,
  evaluateTinyLinuxIncident,
  tinyLinuxIncidentIds,
  type TinyLinuxIncidentEvaluation,
  type TinyLinuxIncidentId,
  type TinyLinuxIncidentSubmission,
} from "../../features/linux-runtime/assemble-a-tiny-linux";
import { useLocale } from "../../features/localization/localization";
import { ChoiceField } from "../interactive/ChoiceField";
import { InteractiveLab } from "../interactive/InteractiveLab";

type IncidentAnswers = Partial<Record<TinyLinuxIncidentId, TinyLinuxIncidentSubmission>>;
type IncidentResults = Partial<Record<TinyLinuxIncidentId, TinyLinuxIncidentEvaluation>>;
type BooleanIncidentKey = "preserveKernel" | "preserveInitramfs" | "pid1Remains";

const incidentCopy = {
  "init-handoff": {
    title: { ko: "사례 1 · rootfs는 열렸지만 PID 1이 없다", en: "Incident 1 · Rootfs opened, but PID 1 is missing" },
    log: "[kernel] initramfs unpacked at /\nRun /sbin/init as init process\nFailed to execute /sbin/init (error -2)",
    clue: {
      ko: "kernel과 initramfs는 그대로 두고, archive 안에 실제로 있는 첫 userspace 프로그램 경로를 골라야 합니다.",
      en: "Keep the same kernel and initramfs, and pick the init path that actually exists in the archive.",
    },
  },
  "pid1-supervision": {
    title: { ko: "사례 2 · reportd가 zombie로 남았다", en: "Incident 2 · reportd remains a zombie" },
    log: "PID  PPID  S  COMMAND\n1    0     S  /init\n7    1     Z  [reportd] <defunct>",
    clue: {
      ko: "이미 종료한 zombie에는 signal을 보내도 되살아나지 않습니다. 부모 PID 1이 상태를 회수한 뒤 새 child를 시작해야 합니다.",
      en: "A signal cannot revive an exited zombie. Parent PID 1 must collect its status and then start a new child.",
    },
  },
  "report-access": {
    title: { ko: "사례 3 · non-root reportd가 EACCES를 받는다", en: "Incident 3 · Non-root reportd receives EACCES" },
    log: "reportd[7]: open('/srv/report.txt', O_RDONLY) = -1 EACCES\n/srv       root:report 0750\nreport.txt root:root   0600",
    clue: {
      ko: "root로 실행하거나 world 쓰기를 열지 않고, service에는 경로 탐색과 읽기만 허용하고 guest에는 둘 다 막아야 합니다.",
      en: "Without running as root or granting world write, allow only path search and read to the service while denying both to guests.",
    },
  },
  "remote-listener": {
    title: { ko: "사례 4 · localhost에서는 되지만 원격 SYN은 RST", en: "Incident 4 · Localhost works, but remote SYN receives RST" },
    log: "LISTEN 0 16 127.0.0.1:8080 0.0.0.0:* users:((\"reportd\",pid=7,fd=3))\nremote probe 10.0.0.20:8080 -> RST",
    clue: {
      ko: "listener fd는 그대로 두고, 원격에서 오는 주소로도 받을 수 있게 한 뒤, accept로 받은 별도의 fd로만 데이터를 보내야 합니다.",
      en: "Keep the listener fd, make it reachable from the remote address, and send data only through the separate accepted fd.",
    },
  },
} as const;

function numberValue(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : undefined;
}

export function LinuxTinySystemIncidentLab({
  onCompletionChange,
}: {
  onCompletionChange: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const firstControlRef = useRef<HTMLDivElement>(null);
  const [answers, setAnswers] = useState<IncidentAnswers>({});
  const [results, setResults] = useState<IncidentResults>({});
  const [engineError, setEngineError] = useState("");
  const [interactiveReady, setInteractiveReady] = useState(false);

  useEffect(() => setInteractiveReady(true), []);
  useEffect(() => {
    setResults({});
    setEngineError("");
    onCompletionChange(false);
  }, [locale, onCompletionChange]);

  const completedCount = tinyLinuxIncidentIds.filter((id) => results[id]?.correct).length;

  function updateAnswer<Key extends keyof TinyLinuxIncidentSubmission>(
    id: TinyLinuxIncidentId,
    key: Key,
    value: TinyLinuxIncidentSubmission[Key],
  ) {
    const nextAnswers = {
      ...answers,
      [id]: { ...answers[id], [key]: value },
    };
    setAnswers(nextAnswers);
    if (results[id]) {
      const nextResults = { ...results };
      delete nextResults[id];
      setResults(nextResults);
      onCompletionChange(false);
    }
  }

  function checkIncident(id: TinyLinuxIncidentId) {
    try {
      const submission = answers[id] ?? {};
      const result = evaluateTinyLinuxIncident(id, submission);
      const nextResults = { ...results, [id]: result };
      setResults(nextResults);
      setEngineError("");
      onCompletionChange(
        result.correct
          && canCompleteTinyLinuxIncidents(answers)
          && tinyLinuxIncidentIds.every((incidentId) => nextResults[incidentId]?.correct),
      );
    } catch {
      setEngineError(t(
        "사례 검사기를 실행하지 못했습니다. 같은 예시로 다시 시작할 수 있습니다.",
        "The incident checker could not run. You can restart the same example.",
      ));
      onCompletionChange(false);
    }
  }

  function resetIncidents() {
    setAnswers({});
    setResults({});
    setEngineError("");
    onCompletionChange(false);
    requestAnimationFrame(() => firstControlRef.current?.focus());
  }

  function feedback(id: TinyLinuxIncidentId, result: TinyLinuxIncidentEvaluation) {
    if (result.correct) {
      const copy = {
        "init-handoff": t("같은 kernel·initramfs에서 /init을 PID 1로 실행했습니다.", "The same kernel and initramfs now execute /init as PID 1."),
        "pid1-supervision": t("PID 1이 wait로 zombie를 회수하고 PID 8 child를 다시 시작했습니다.", "PID 1 collected the zombie with wait and restarted child PID 8."),
        "report-access": t("reportd에는 group 읽기만 주고, 덧붙여 쓰기와 guest 접근은 막은 최소 권한입니다.", "The service gets group read only; append and guest access stay denied."),
        "remote-listener": t("listener fd 3은 LISTEN 상태로 남고, accept한 fd 4로만 데이터를 보냅니다.", "Listener fd 3 stays in LISTEN, and only the accepted fd 4 sends data."),
      } as const;
      return copy[id];
    }
    const first = result.errors[0] ?? "incomplete";
    const messages: Record<string, { ko: string; en: string }> = {
      "init-path": { ko: "initramfs manifest에는 /init만 있습니다. kernel이나 archive를 바꾸지 말고 그 경로를 선택하세요.", en: "The initramfs manifest contains only /init. Select that path without replacing the kernel or archive." },
      "artifact-preservation": { ko: "이미 통과한 kernel과 initramfs artifact는 보존해야 합니다.", en: "Preserve the kernel and initramfs artifacts that already passed." },
      "reap-action": { ko: "zombie의 부모 PID 1이 wait 계열 호출로 종료 상태를 회수해야 합니다.", en: "PID 1, the zombie's parent, must collect its exit status with a wait-family call." },
      "restart-parent": { ko: "새 reportd는 PID 1의 child여야 합니다. PID 8, PPID 1을 다시 확인하세요.", en: "The new reportd must be a child of PID 1. Recheck PID 8 and PPID 1." },
      "service-identity": { ko: "root로 우회하지 말고 reportd를 UID 1100, GID 4000으로 두세요.", en: "Keep reportd at UID 1100 and GID 4000; do not work around the rule with root." },
      "directory-contract": { ko: "/srv가 root:report 0750이어야 service의 group만 그 경로를 지나갈 수 있습니다.", en: "/srv must be root:report 0750 so only the service group can traverse it." },
      "report-contract": { ko: "report.txt를 root:report 0640으로 만들어 group read만 허용하세요.", en: "Set report.txt to root:report 0640 to grant group read only." },
      "least-privilege": { ko: "service의 읽기는 허용하고, 덧붙여 쓰기와 guest의 읽기는 모두 막아야 합니다.", en: "Allow the service to read, but deny both append and guest read." },
      "listener-address": { ko: "127.0.0.1로 listen하면 원격에서 온 연결을 받지 못합니다. 0.0.0.0:8080으로 listen하는지 확인하세요.", en: "A listener on 127.0.0.1 does not accept remote connections. Check that it listens on 0.0.0.0:8080." },
      "descriptor-boundary": { ko: "listener fd 3, accept한 fd 4, 파일 fd 5를 구분하고, send에는 fd 4만 쓰세요.", en: "Keep listener fd 3, accepted fd 4, and file fd 5 apart; send only on fd 4." },
      incomplete: { ko: "모든 값을 채운 뒤, 가장 작은 수리로 조건을 모두 만족하는지 다시 계산하세요.", en: "Fill in every value, then recheck whether the smallest fix meets every condition." },
    };
    return (messages[first] ?? messages.incomplete)[locale];
  }

  const selectBoolean = (
    id: TinyLinuxIncidentId,
    key: BooleanIncidentKey,
    label: string,
    inputRef?: typeof firstControlRef,
  ) => (
    <ChoiceField
      label={label}
      rootRef={inputRef}
      value={String(answers[id]?.[key] ?? "")}
      onValueChange={(value) => updateAnswer(id, key, value ? value === "true" : undefined)}
      options={[
        { value: "", label: "—" },
        { value: "true", label: "true" },
        { value: "false", label: "false" },
      ]}
    />
  );

  return (
    <InteractiveLab
      kicker={t("별도 활동 · CROSS-LAYER INCIDENTS", "SEPARATE ACTIVITY · CROSS-LAYER INCIDENTS")}
      title={t("마지막으로 정상이던 표식 바로 뒤의 규칙 하나만 고치세요", "Fix the one rule right after the last good marker")}
      description={t(
        "제출하면 그 예시에 적용해 전체 상태를 다시 계산합니다. root나 chmod 777 같은 넓은 우회, fd를 헷갈린 답은 일부 값이 맞아도 통과하지 않습니다.",
        "Every submission is applied to its example and the full state is recomputed. Bypassing with root or chmod 777, or confusing one fd with another, fails even when some values happen to match.",
      )}
      actions={<button type="button" className="button button-secondary" onClick={resetIncidents}>{t("사례 초기화", "Reset incidents")}</button>}
      className="tiny-system-incident-lab"
    >
      <span data-interactive-ready={interactiveReady ? "true" : "false"} hidden />
      {engineError ? (
        <div className="tiny-system-runtime-fallback" role="alert">
          <strong>{t("runtime fallback", "Runtime fallback")}</strong>
          <p>{engineError}</p>
          <button type="button" className="button button-secondary" onClick={resetIncidents}>{t("사례 다시 시작", "Restart incidents")}</button>
        </div>
      ) : null}
      <div className="tiny-system-incident-progress" role="status" aria-live="polite">
        <strong>{completedCount} / {tinyLinuxIncidentIds.length}</strong>
        <span>{completedCount === tinyLinuxIncidentIds.length ? t("네 사례를 모두 가장 작은 수리로 바로잡았습니다.", "You fixed all four incidents with minimal repairs.") : t("해결한 가동 점검 사례", "Start-up incidents solved")}</span>
      </div>
      <div className="tiny-system-incident-grid">
        {tinyLinuxIncidentIds.map((id, index) => {
          const result = results[id];
          const copy = incidentCopy[id];
          const feedbackId = `tiny-system-${id}-feedback`;
          return (
            <fieldset
              className={`tiny-system-incident-card${result ? result.correct ? " is-correct" : " is-incorrect" : ""}`}
              aria-describedby={result ? feedbackId : undefined}
              key={id}
            >
              <legend>{copy.title[locale]}</legend>
              <pre aria-label={t(`${copy.title.ko} 로그`, `${copy.title.en} log`)}>{copy.log}</pre>
              <p>{copy.clue[locale]}</p>

              {id === "init-handoff" ? (
                <div className="tiny-system-incident-controls">
                  <ChoiceField label={t("PID 1 경로", "PID 1 path")} rootRef={index === 0 ? firstControlRef : undefined} value={answers[id]?.initPath ?? ""} onValueChange={(value) => updateAnswer(id, "initPath", value)} options={[{ value: "", label: "—" }, { value: "/sbin/init", label: "/sbin/init" }, { value: "/init", label: "/init" }]} />
                  {selectBoolean(id, "preserveKernel", t("기존 kernel 보존", "Preserve existing kernel"))}
                  {selectBoolean(id, "preserveInitramfs", t("기존 initramfs 보존", "Preserve existing initramfs"))}
                </div>
              ) : null}

              {id === "pid1-supervision" ? (
                <div className="tiny-system-incident-controls">
                  <ChoiceField label={t("zombie 처리", "Zombie action")} value={answers[id]?.reapAction ?? ""} onValueChange={(value) => updateAnswer(id, "reapAction", value)} options={[{ value: "", label: "—" }, { value: "wait-child", label: "wait(child)" }, { value: "signal-zombie", label: "signal(zombie)" }, { value: "replace-pid1", label: "replace PID 1" }]} />
                  <ChoiceField label={t("서비스 재시작", "Service restart")} value={answers[id]?.restartAction ?? ""} onValueChange={(value) => updateAnswer(id, "restartAction", value)} options={[{ value: "", label: "—" }, { value: "spawn-child", label: "spawn child" }, { value: "replace-pid1", label: "replace PID 1" }, { value: "none", label: "none" }]} />
                  <label><span>{t("새 PID", "New PID")}</span><input aria-label={t("PID 1 사례 새 PID", "PID 1 incident new PID")} type="number" inputMode="numeric" value={answers[id]?.restartedPid ?? ""} onChange={(event) => updateAnswer(id, "restartedPid", numberValue(event.target.value))} /></label>
                  <label><span>{t("새 PPID", "New PPID")}</span><input aria-label={t("PID 1 사례 새 PPID", "PID 1 incident new PPID")} type="number" inputMode="numeric" value={answers[id]?.restartedPpid ?? ""} onChange={(event) => updateAnswer(id, "restartedPpid", numberValue(event.target.value))} /></label>
                  {selectBoolean(id, "pid1Remains", t("PID 1 유지", "PID 1 remains"))}
                </div>
              ) : null}

              {id === "report-access" ? (
                <div className="tiny-system-incident-controls">
                  <ChoiceField label="reportd UID" value={String(answers[id]?.serviceUid ?? "")} onValueChange={(value) => updateAnswer(id, "serviceUid", numberValue(value))} options={[{ value: "", label: "—" }, { value: "0", label: "0 · root" }, { value: "1100", label: "1100 · report" }]} />
                  <ChoiceField label="reportd GID" value={String(answers[id]?.serviceGid ?? "")} onValueChange={(value) => updateAnswer(id, "serviceGid", numberValue(value))} options={[{ value: "", label: "—" }, { value: "0", label: "0 · root" }, { value: "4000", label: "4000 · report" }]} />
                  <ChoiceField label="/srv mode" value={answers[id]?.directoryMode ?? ""} onValueChange={(value) => updateAnswer(id, "directoryMode", value)} options={[{ value: "", label: "—" }, { value: "0750", label: "0750" }, { value: "0777", label: "0777" }]} />
                  <ChoiceField label="report group" value={String(answers[id]?.reportGroupGid ?? "")} onValueChange={(value) => updateAnswer(id, "reportGroupGid", numberValue(value))} options={[{ value: "", label: "—" }, { value: "0", label: "0 · root" }, { value: "4000", label: "4000 · report" }]} />
                  <ChoiceField label="report mode" value={answers[id]?.reportMode ?? ""} onValueChange={(value) => updateAnswer(id, "reportMode", value)} options={[{ value: "", label: "—" }, { value: "0600", label: "0600" }, { value: "0640", label: "0640" }, { value: "0666", label: "0666" }]} />
                </div>
              ) : null}

              {id === "remote-listener" ? (
                <div className="tiny-system-incident-controls">
                  <ChoiceField label={t("listen 주소", "Listen address")} value={answers[id]?.listenAddress ?? ""} onValueChange={(value) => updateAnswer(id, "listenAddress", value)} options={[{ value: "", label: "—" }, { value: "127.0.0.1", label: "127.0.0.1" }, { value: "0.0.0.0", label: "0.0.0.0" }]} />
                  <ChoiceField label={t("listen port", "Listen port")} value={String(answers[id]?.listenPort ?? "")} onValueChange={(value) => updateAnswer(id, "listenPort", numberValue(value))} options={[{ value: "", label: "—" }, { value: "8080", label: "8080" }, { value: "8081", label: "8081" }]} />
                  {(["listenerFd", "acceptedFd", "fileFd", "sendFd"] as const).map((key) => <label key={key}><span>{key}</span><input aria-label={t(`listener 사례 ${key}`, `Listener incident ${key}`)} type="number" inputMode="numeric" value={answers[id]?.[key] ?? ""} onChange={(event) => updateAnswer(id, key, numberValue(event.target.value))} /></label>)}
                </div>
              ) : null}

              <button type="button" className="button button-secondary" onClick={() => checkIncident(id)}>{t("상태 재계산·진단", "Recompute state and diagnose")}</button>
              {result ? <div className="tiny-system-incident-feedback" id={feedbackId} role="status" aria-live="polite"><strong>{result.correct ? t("수리 규칙 통과", "Repair rule passed") : t("규칙을 다시 추적하세요", "Trace the rule again")}</strong><p>{feedback(id, result)}</p></div> : null}
            </fieldset>
          );
        })}
      </div>
    </InteractiveLab>
  );
}
