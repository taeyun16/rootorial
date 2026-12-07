import { useEffect, useState } from "react";
import {
  crashSafeReplaceSteps,
  evaluateStorageIncident,
  storageIncidentIds,
  type CrashSafeReplaceStep,
  type StorageIncidentEvaluation,
  type StorageIncidentId,
  type StorageIncidentSubmission,
} from "../../features/linux-runtime/storage-and-filesystems";
import { useLocale } from "../../features/localization/localization";
import { ChoiceField } from "../interactive/ChoiceField";
import { InteractiveLab } from "../interactive/InteractiveLab";

type Draft = Record<string, string>;

const emptyDrafts: Record<StorageIncidentId, Draft> = {
  "mount-shadow": {},
  "inode-exhaustion": {},
  "deleted-open": {},
  "crash-safe-replace": {},
};

function numberFrom(value: string | undefined) {
  if (!value || !/^(?:0x[0-9a-f]+|[0-9]+)$/i.test(value.trim())) return undefined;
  const normalized = value.trim().toLowerCase();
  return Number.parseInt(normalized, normalized.startsWith("0x") ? 16 : 10);
}

function booleanFrom(value: string | undefined) {
  return value === "true" ? true : value === "false" ? false : undefined;
}

export function LinuxStorageIncidentLab({
  onCompletionChange,
}: {
  onCompletionChange: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [drafts, setDrafts] = useState(emptyDrafts);
  const [evaluations, setEvaluations] = useState<Partial<Record<StorageIncidentId, StorageIncidentEvaluation>>>({});
  const [interactiveReady, setInteractiveReady] = useState(false);
  const [engineError, setEngineError] = useState("");

  useEffect(() => setInteractiveReady(true), []);
  useEffect(() => setEngineError(""), [locale]);

  const setField = (id: StorageIncidentId, field: string, value: string) => {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], [field]: value } }));
    setEvaluations((current) => ({ ...current, [id]: undefined }));
    onCompletionChange(false);
  };

  const submissionFor = (id: StorageIncidentId): StorageIncidentSubmission => {
    const draft = drafts[id];
    if (id === "mount-shadow") {
      return {
        mountedDevice: draft.mountedDevice as StorageIncidentSubmission["mountedDevice"],
        mountedInode: numberFrom(draft.mountedInode),
        underlayDevice: draft.underlayDevice as StorageIncidentSubmission["underlayDevice"],
        underlayInode: numberFrom(draft.underlayInode),
        mergedView: booleanFrom(draft.mergedView),
      };
    }
    if (id === "inode-exhaustion") {
      return {
        freeBlocks: numberFrom(draft.freeBlocks),
        freeInodes: numberFrom(draft.freeInodes),
        createOutcome: draft.createOutcome as StorageIncidentSubmission["createOutcome"],
        repairedFreeBlocks: numberFrom(draft.repairedFreeBlocks),
        repairedFreeInodes: numberFrom(draft.repairedFreeInodes),
        repairedOutcome: draft.repairedOutcome as StorageIncidentSubmission["repairedOutcome"],
      };
    }
    if (id === "deleted-open") {
      return {
        linkCount: numberFrom(draft.linkCount),
        openRefs: numberFrom(draft.openRefs),
        blocksAllocated: booleanFrom(draft.blocksAllocated),
        afterCloseBlocksAllocated: booleanFrom(draft.afterCloseBlocksAllocated),
      };
    }
    return {
      replaceSteps: [draft.step1, draft.step2, draft.step3, draft.step4]
        .filter((value): value is CrashSafeReplaceStep => crashSafeReplaceSteps.includes(value as CrashSafeReplaceStep)),
      crashGuarantee: draft.crashGuarantee as StorageIncidentSubmission["crashGuarantee"],
    };
  };

  const audit = (id: StorageIncidentId) => {
    try {
      const evaluation = evaluateStorageIncident(id, submissionFor(id));
      const next = { ...evaluations, [id]: evaluation };
      setEvaluations(next);
      setEngineError("");
      onCompletionChange(storageIncidentIds.every((incidentId) => next[incidentId]?.correct));
    } catch {
      setEngineError(t("파일시스템 사례 검사기를 실행하지 못했습니다. 모든 사례를 초기화해 다시 시작하세요.", "The filesystem-incident grader could not run. Reset all incidents and start again."));
      onCompletionChange(false);
    }
  };

  const reset = () => {
    setDrafts(emptyDrafts);
    setEvaluations({});
    setEngineError("");
    onCompletionChange(false);
  };

  const feedbackFor = (id: StorageIncidentId, evaluation: StorageIncidentEvaluation) => {
    if (evaluation.correct) {
      if (id === "mount-shadow") return t("바로잡았습니다. mount돼 있는 동안에는 datafs의 inode 17이 보이고, unmount하면 rootfs의 inode 4가 보입니다. 두 directory는 합쳐지지 않습니다.", "Fixed. While mounted, the path reaches datafs inode 17; after unmounting, rootfs inode 4 shows through. The two directories never merge.");
      if (id === "inode-exhaustion") return t("바로잡았습니다. 남은 block 128개와 남은 inode 0개를 따로 보았고, data block이 없는 빈 파일을 지워 inode 하나를 되찾으니 파일 만들기가 성공했습니다.", "Fixed. You told 128 free blocks apart from zero free inodes, deleted an empty file that had no data blocks, and the create succeeded once its inode was free.");
      if (id === "deleted-open") return t("바로잡았습니다. link count가 0이어도 열린 fd 하나가 block을 붙잡고 있고, 마지막 close 뒤에야 block이 회수됩니다.", "Fixed. With link count zero, one open fd still holds the blocks; they are reclaimed only after the last close.");
      return t("바로잡았습니다. 같은 directory의 임시 파일을 먼저 fsync하고, rename 뒤 그 directory를 fsync했습니다. 이제 crash가 나도 온전한 이전 파일이나 온전한 새 파일 중 하나가 남습니다.", "Fixed. You fsynced the temporary file in the same directory before rename, then fsynced the directory afterward. A crash now leaves either the complete old file or the complete new one.");
    }
    const labels: Record<string, string> = {
      "mounted-device": t("mount돼 있는 동안 /srv/data/report.bin은 datafs에서 찾습니다.", "While the mount is active, /srv/data/report.bin is found on datafs."),
      "mounted-inode": t("datafs의 report.bin directory entry는 inode 17을 가리킵니다.", "The report.bin entry on datafs points to inode 17."),
      "underlay-device": t("unmount 뒤 README.local은 rootfs에 있습니다.", "After unmounting, README.local is on rootfs."),
      "underlay-inode": t("mount에 가려져 있던 rootfs의 README.local은 inode 4입니다.", "README.local, hidden under the mount on rootfs, is inode 4."),
      "merged-view": t("mount한 쪽과 그 밑에 가려진 쪽은 합쳐져 보이지 않습니다.", "The mounted directory does not merge with the one it hides."),
      "free-blocks": t("사례 기록의 free data block은 128입니다.", "The incident record has 128 free data blocks."),
      "free-inodes": t("새 파일이 실패한 원인은 free inode가 0이기 때문입니다.", "Creation fails because there are no free inodes."),
      "create-outcome": t("free inode가 0이면 내용이 빈 파일도 ENOSPC로 실패합니다.", "With zero free inodes, even an empty file fails with ENOSPC."),
      "repaired-free-blocks": t("지울 empty.tmp는 data block이 없는 빈 파일이라, inode를 되찾아도 남은 block은 그대로 128입니다.", "empty.tmp has no data blocks, so deleting it frees an inode while free blocks stay at 128."),
      "repaired-free-inodes": t("기존 빈 파일 empty.tmp를 삭제하면 free inode가 1이 됩니다.", "Deleting the empty file empty.tmp frees one inode."),
      "repaired-outcome": t("free inode 1과 free block 128이면 create가 성공합니다.", "With one free inode and 128 free blocks, creation succeeds."),
      "link-count": t("마지막 pathname까지 unlink했으므로 link count는 0입니다.", "After the last pathname is unlinked, the link count is zero."),
      "open-refs": t("이 사례에는 아직 열린 fd가 하나 있으므로 open refs는 1입니다.", "One fd is still open, so open refs is 1."),
      "blocks-allocated": t("link count가 0이어도 열린 fd가 하나 있으면 block은 남아 있습니다.", "Even at link count zero, one open fd keeps the blocks allocated."),
      "after-close-reclaim": t("마지막 fd를 close하면 link와 open ref가 모두 0이 되어 block이 회수됩니다.", "Closing the last fd leaves no links and no open references, so the blocks are reclaimed."),
      "temp-write": t("먼저 최종 파일과 같은 directory에 임시 파일을 만들고, 새 내용을 끝까지 씁니다.", "First create the temporary file in the destination's directory and write all of the new contents."),
      "temp-fsync-before-rename": t("rename하기 전에 그 임시 파일을 fsync해야 합니다.", "Fsync the temporary file before the rename."),
      rename: t("같은 directory 안에서 임시 파일을 최종 이름으로 rename해 한 번에 바꿔 끼우세요.", "Rename the temporary file to the final name within the same directory."),
      "parent-directory-fsync": t("rename 뒤 그 directory를 fsync해야 새 이름이 디스크에 남습니다.", "After the rename, fsync the directory so the new entry reaches disk."),
      "crash-guarantee": t("이 순서를 다 지키면 crash 뒤에도 온전한 이전 파일이나 온전한 새 파일 중 하나가 남습니다.", "With the full sequence, a crash leaves either the complete old file or the complete new one."),
    };
    return evaluation.errors.map((error) => labels[error]).filter(Boolean).join(" ");
  };

  const completed = storageIncidentIds.filter((id) => evaluations[id]?.correct).length;
  const stepOptions = (index: number) => [
    { value: "", label: `${index}. —` },
    { value: "write-temp", label: `${index}. ${t("같은 부모에 temp 쓰기", "write temp in the same directory")}` },
    { value: "fsync-temp", label: `${index}. ${t("temp fsync", "fsync temp")}` },
    { value: "rename", label: `${index}. ${t("최종 이름으로 rename", "rename to final name")}` },
    { value: "fsync-directory", label: `${index}. ${t("그 parent directory fsync", "fsync the directory")}` },
  ];

  return (
    <InteractiveLab
      kicker={t("별도 활동 · FILESYSTEM INCIDENTS", "SEPARATE ACTIVITY · FILESYSTEM INCIDENTS")}
      title={t("저장 장치 사례 네 개를 상태를 계산해 바로잡으세요", "Fix four storage incidents by working out the state")}
      description={t("정해진 답을 고르는 것이 아니라, mount에서 경로 찾기, 남은 용량, link와 열린 fd 수, 실제 단계 순서를 계산해 채점합니다.", "Grading works out the mount lookup, remaining capacity, link and open-fd counts, and the actual order of steps; there is no preset answer to pick.")}
      className="storage-incident-lab"
      actions={<button type="button" className="button button-secondary" onClick={reset}>{t("모든 사례 초기화", "Reset all incidents")}</button>}
    >
      <span className="sr-only" data-interactive-ready={interactiveReady ? "true" : "false"} />
      {engineError ? <div className="storage-engine-error" role="alert">{engineError}</div> : null}
      <div className="storage-incident-body">
        <div className="storage-incident-progress" role="status" aria-live="polite"><strong>{completed} / {storageIncidentIds.length}</strong><span>{t("검사를 통과한 사례", "incidents passing their checks")}</span></div>
        <div className="storage-incident-grid">
          <fieldset className={`storage-incident-card ${evaluations["mount-shadow"]?.correct ? "is-correct" : evaluations["mount-shadow"] ? "is-incorrect" : ""}`}>
            <legend>01 · {t("합쳐져 보인다고 착각한 mount", "A mount mistaken for a merge")}</legend>
            <pre>{`mounted: /srv/data/report.bin
unmounted: /srv/data/README.local`}</pre>
            <ChoiceField label={t("mounted filesystem", "Mounted filesystem")} value={drafts["mount-shadow"].mountedDevice ?? ""} onValueChange={(value) => setField("mount-shadow", "mountedDevice", value)} options={[{ value: "", label: "—" }, { value: "rootfs", label: "rootfs" }, { value: "datafs", label: "datafs" }]} />
            <label><span>{t("mounted inode", "Mounted inode")}</span><input type="number" aria-label={t("mount 사례 mounted inode", "Mount incident mounted inode")} value={drafts["mount-shadow"].mountedInode ?? ""} onChange={(event) => setField("mount-shadow", "mountedInode", event.target.value)} /></label>
            <ChoiceField label={t("unmounted filesystem", "Unmounted filesystem")} value={drafts["mount-shadow"].underlayDevice ?? ""} onValueChange={(value) => setField("mount-shadow", "underlayDevice", value)} options={[{ value: "", label: "—" }, { value: "rootfs", label: "rootfs" }, { value: "datafs", label: "datafs" }]} />
            <label><span>{t("underlay inode", "Underlay inode")}</span><input type="number" aria-label={t("mount 사례 underlay inode", "Mount incident underlay inode")} value={drafts["mount-shadow"].underlayInode ?? ""} onChange={(event) => setField("mount-shadow", "underlayInode", event.target.value)} /></label>
            <ChoiceField label={t("두 view가 병합되는가", "Are the views merged?")} value={drafts["mount-shadow"].mergedView ?? ""} onValueChange={(value) => setField("mount-shadow", "mergedView", value)} options={[{ value: "", label: "—" }, { value: "true", label: t("예", "Yes") }, { value: "false", label: t("아니요", "No") }]} />
            <button type="button" className="button button-primary" onClick={() => audit("mount-shadow")}>{t("namespace 실행·진단", "Run namespace diagnosis")}</button>
            {evaluations["mount-shadow"] ? <p className="storage-incident-feedback" role="status" aria-live="polite">{feedbackFor("mount-shadow", evaluations["mount-shadow"])}</p> : null}
          </fieldset>

          <fieldset className={`storage-incident-card ${evaluations["inode-exhaustion"]?.correct ? "is-correct" : evaluations["inode-exhaustion"] ? "is-incorrect" : ""}`}>
            <legend>02 · {t("block만 보고 진단한 ENOSPC", "ENOSPC diagnosed from blocks alone")}</legend>
            <p>{t("df -h: Avail 512K(4 KiB block 128개) · df -i: IFree 0 · touch 새 빈 파일 실패 · 수리: data block이 없는 기존 empty.tmp 삭제", "df -h: Avail 512K (128 free 4 KiB blocks) · df -i: IFree 0 · touch of a new empty file fails · repair: delete existing empty.tmp, which has no data blocks")}</p>
            <label><span>free blocks</span><input type="number" aria-label={t("고갈 사례 free blocks", "Exhaustion incident free blocks")} value={drafts["inode-exhaustion"].freeBlocks ?? ""} onChange={(event) => setField("inode-exhaustion", "freeBlocks", event.target.value)} /></label>
            <label><span>free inodes</span><input type="number" aria-label={t("고갈 사례 free inodes", "Exhaustion incident free inodes")} value={drafts["inode-exhaustion"].freeInodes ?? ""} onChange={(event) => setField("inode-exhaustion", "freeInodes", event.target.value)} /></label>
            <ChoiceField label="touch outcome" value={drafts["inode-exhaustion"].createOutcome ?? ""} onValueChange={(value) => setField("inode-exhaustion", "createOutcome", value)} options={[{ value: "", label: "—" }, { value: "succeeds", label: t("성공", "Succeeds") }, { value: "enospc", label: "ENOSPC" }]} />
            <label><span>{t("기존 empty.tmp 삭제 뒤 blocks", "Blocks after deleting existing empty.tmp")}</span><input type="number" aria-label={t("수리 뒤 free blocks", "Free blocks after repair")} value={drafts["inode-exhaustion"].repairedFreeBlocks ?? ""} onChange={(event) => setField("inode-exhaustion", "repairedFreeBlocks", event.target.value)} /></label>
            <label><span>{t("기존 empty.tmp 삭제 뒤 inodes", "Inodes after deleting existing empty.tmp")}</span><input type="number" aria-label={t("수리 뒤 free inodes", "Free inodes after repair")} value={drafts["inode-exhaustion"].repairedFreeInodes ?? ""} onChange={(event) => setField("inode-exhaustion", "repairedFreeInodes", event.target.value)} /></label>
            <ChoiceField label={t("수리 뒤 touch", "touch after repair")} value={drafts["inode-exhaustion"].repairedOutcome ?? ""} onValueChange={(value) => setField("inode-exhaustion", "repairedOutcome", value)} options={[{ value: "", label: "—" }, { value: "succeeds", label: t("성공", "Succeeds") }, { value: "enospc", label: "ENOSPC" }]} />
            <button type="button" className="button button-primary" onClick={() => audit("inode-exhaustion")}>{t("용량 계산·진단", "Compute capacity and diagnose")}</button>
            {evaluations["inode-exhaustion"] ? <p className="storage-incident-feedback" role="status" aria-live="polite">{feedbackFor("inode-exhaustion", evaluations["inode-exhaustion"])}</p> : null}
          </fieldset>

          <fieldset className={`storage-incident-card ${evaluations["deleted-open"]?.correct ? "is-correct" : evaluations["deleted-open"] ? "is-incorrect" : ""}`}>
            <legend>03 · {t("지웠는데 사라지지 않은 열린 파일", "A deleted file that is still open")}</legend>
            <p>{t("마지막 pathname unlink · fd 3은 아직 open · 그 뒤 close(fd 3)", "Last pathname unlinked · fd 3 remains open · then close(fd 3)")}</p>
            <label><span>link count</span><input type="number" aria-label={t("deleted-open link count", "Deleted-open link count")} value={drafts["deleted-open"].linkCount ?? ""} onChange={(event) => setField("deleted-open", "linkCount", event.target.value)} /></label>
            <label><span>open refs</span><input type="number" aria-label={t("deleted-open open refs", "Deleted-open open refs")} value={drafts["deleted-open"].openRefs ?? ""} onChange={(event) => setField("deleted-open", "openRefs", event.target.value)} /></label>
            <ChoiceField label={t("close 전 block 유지", "Blocks retained before close")} value={drafts["deleted-open"].blocksAllocated ?? ""} onValueChange={(value) => setField("deleted-open", "blocksAllocated", value)} options={[{ value: "", label: "—" }, { value: "true", label: t("예", "Yes") }, { value: "false", label: t("아니요", "No") }]} />
            <ChoiceField label={t("close 뒤 block 유지", "Blocks retained after close")} value={drafts["deleted-open"].afterCloseBlocksAllocated ?? ""} onValueChange={(value) => setField("deleted-open", "afterCloseBlocksAllocated", value)} options={[{ value: "", label: "—" }, { value: "true", label: t("예", "Yes") }, { value: "false", label: t("아니요", "No") }]} />
            <button type="button" className="button button-primary" onClick={() => audit("deleted-open")}>{t("수명 계산·진단", "Compute lifetime and diagnose")}</button>
            {evaluations["deleted-open"] ? <p className="storage-incident-feedback" role="status" aria-live="polite">{feedbackFor("deleted-open", evaluations["deleted-open"])}</p> : null}
          </fieldset>

          <fieldset className={`storage-incident-card ${evaluations["crash-safe-replace"]?.correct ? "is-correct" : evaluations["crash-safe-replace"] ? "is-incorrect" : ""}`}>
            <legend>04 · {t("rename만 믿은 config 교체", "Replacing config with rename alone")}</legend>
            <p>{t("임시 파일은 config와 같은 directory에 둡니다. 네 단계를 순서대로 놓고, crash 뒤에 남을 수 있는 결과를 고르세요.", "The temporary file lives in the same directory as config. Put the four steps in order, then choose what a crash can leave behind.")}</p>
            {([1, 2, 3, 4] as const).map((index) => <ChoiceField key={index} label={t(`${index}번째 단계`, `Step ${index}`)} value={drafts["crash-safe-replace"][`step${index}`] ?? ""} onValueChange={(value) => setField("crash-safe-replace", `step${index}`, value)} options={stepOptions(index)} />)}
            <ChoiceField label={t("crash 뒤 보장", "Post-crash guarantee")} value={drafts["crash-safe-replace"].crashGuarantee ?? ""} onValueChange={(value) => setField("crash-safe-replace", "crashGuarantee", value)} options={[{ value: "", label: "—" }, { value: "old-or-new", label: t("완성된 이전본 또는 새 본", "Complete old or complete new") }, { value: "new-only", label: t("새 본만", "New only") }, { value: "unspecified", label: t("보장 없음", "Unspecified") }]} />
            <button type="button" className="button button-primary" onClick={() => audit("crash-safe-replace")}>{t("순서 실행·crash 진단", "Run sequence and diagnose crash")}</button>
            {evaluations["crash-safe-replace"] ? <p className="storage-incident-feedback" role="status" aria-live="polite">{feedbackFor("crash-safe-replace", evaluations["crash-safe-replace"])}</p> : null}
          </fieldset>
        </div>
        {completed === storageIncidentIds.length ? <p className="storage-incidents-mastered" role="status">{t("사례 진단 완료 — mount, 용량, 파일 수명, crash 뒤 보존이라는 네 가지 오진을 상태를 계산해 바로잡았습니다.", "Incident diagnosis complete — you fixed all four misdiagnoses (mount, capacity, file lifetime, and crash durability) by working out the state.")}</p> : null}
      </div>
    </InteractiveLab>
  );
}
