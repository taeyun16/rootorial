import { useEffect, useState } from "react";
import {
  evaluateMemoryIncident,
  memoryIncidentIds,
  type MemoryIncidentEvaluation,
  type MemoryIncidentId,
  type MemoryIncidentSubmission,
} from "../../features/linux-runtime/memory-and-virtual-addresses";
import { useLocale } from "../../features/localization/localization";
import { ChoiceField } from "../interactive/ChoiceField";
import { InteractiveLab } from "../interactive/InteractiveLab";

type Draft = Record<string, string>;

function numberFrom(value: string | undefined) {
  if (!value) return undefined;
  const input = value.trim().toLowerCase();
  if (!/^(?:0x[0-9a-f]+|[0-9]+)$/.test(input)) return undefined;
  return Number.parseInt(input, input.startsWith("0x") ? 16 : 10);
}

const emptyDrafts: Record<MemoryIncidentId, Draft> = {
  translation: {},
  "tlb-miss": {},
  "cow-isolation": {},
  "maps-residency": {},
};

export function LinuxMemoryDebuggerLab({
  onCompletionChange,
}: {
  onCompletionChange: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [drafts, setDrafts] = useState(emptyDrafts);
  const [evaluations, setEvaluations] = useState<Partial<Record<MemoryIncidentId, MemoryIncidentEvaluation>>>({});
  const [interactiveReady, setInteractiveReady] = useState(false);
  const [engineError, setEngineError] = useState("");

  useEffect(() => setInteractiveReady(true), []);

  const setField = (id: MemoryIncidentId, field: string, value: string) => {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], [field]: value },
    }));
    setEvaluations((current) => ({ ...current, [id]: undefined }));
    onCompletionChange(false);
  };

  const submissionFor = (id: MemoryIncidentId): MemoryIncidentSubmission => {
    const draft = drafts[id];
    if (id === "translation") {
      return {
        vpn: numberFrom(draft.vpn),
        offset: numberFrom(draft.offset),
        physicalAddress: numberFrom(draft.physicalAddress),
      };
    }
    if (id === "tlb-miss") {
      return {
        ptePresent: draft.ptePresent === "present" ? true : draft.ptePresent === "absent" ? false : undefined,
        tlbOutcome: draft.tlbOutcome as MemoryIncidentSubmission["tlbOutcome"],
      };
    }
    if (id === "cow-isolation") {
      return {
        parentFrame: numberFrom(draft.parentFrame),
        childFrame: numberFrom(draft.childFrame),
        parentValue: numberFrom(draft.parentValue),
        childValue: numberFrom(draft.childValue),
      };
    }
    return {
      mappedPages: numberFrom(draft.mappedPages),
      residentPages: numberFrom(draft.residentPages),
      residencyConclusion: draft.residencyConclusion as MemoryIncidentSubmission["residencyConclusion"],
    };
  };

  const audit = (id: MemoryIncidentId) => {
    try {
      const evaluation = evaluateMemoryIncident(id, submissionFor(id));
      const next = { ...evaluations, [id]: evaluation };
      setEvaluations(next);
      setEngineError("");
      onCompletionChange(memoryIncidentIds.every((incidentId) => next[incidentId]?.correct));
    } catch {
      setEngineError(t("메모리 사례 검사기를 실행하지 못했습니다. 모든 사례를 초기화해 다시 시작하세요.", "The memory-incident grader could not run. Reset all incidents and start again."));
      onCompletionChange(false);
    }
  };

  const reset = () => {
    setDrafts(emptyDrafts);
    setEvaluations({});
    setEngineError("");
    onCompletionChange(false);
  };

  const feedbackFor = (id: MemoryIncidentId, evaluation: MemoryIncidentEvaluation) => {
    if (evaluation.correct) {
      if (id === "translation") return t("바로잡았습니다. VPN만 frame으로 바꾸고 offset 0xabc는 그대로 두어 물리 주소 0x9abc가 나왔습니다.", "Fixed. You replaced only the VPN with the frame and kept offset 0xabc, giving physical address 0x9abc.");
      if (id === "tlb-miss") return t("바로잡았습니다. TLB miss 뒤 page table에서 present인 PTE를 찾아 TLB를 채웠습니다. page fault는 일어나지 않았습니다.", "Fixed. After the TLB miss, a page-table walk found the present PTE and filled the TLB. No page fault occurred.");
      if (id === "cow-isolation") return t("바로잡았습니다. 자식만 새 frame에 값 99를 갖고, 부모의 frame 7에는 값 41이 그대로 있습니다.", "Fixed. Only the child gets a new frame with value 99; the parent's frame 7 still holds 41.");
      return t("바로잡았습니다. 가상 page 여섯 개가 mapping돼 있어도 지금 RAM에 있는 것은 세 page뿐임을 구분했습니다.", "Fixed. You told six mapped virtual pages apart from the three that are actually in RAM.");
    }
    const labels: Record<string, string> = {
      vpn: t("VA 0x2abc를 4 KiB로 나눈 VPN은 0x2입니다.", "Splitting VA 0x2abc by 4 KiB gives VPN 0x2."),
      offset: t("page 안의 offset은 아래 12 bit인 0xabc이고, 주소를 바꿀 때 그대로 남습니다.", "The offset within the page is the low 12 bits, 0xabc, and translation leaves it unchanged."),
      "physical-address": t("PTE의 frame 0x9 뒤에 offset 0xabc를 그대로 붙이세요.", "Append the unchanged offset 0xabc to PTE frame 0x9."),
      "pte-present": t("사례에 PTE present=1이라고 적혀 있으므로 page가 없어서 나는 fault가 아닙니다.", "The incident shows PTE present=1, so this is not a missing-page fault."),
      "tlb-outcome": t("TLB는 주소 변환을 저장하는 cache입니다. miss가 나면 먼저 page table에서 찾아보고, present인 PTE를 TLB에 채웁니다.", "The TLB caches address translations. After a miss, the page table is walked first and the present PTE is loaded into the TLB."),
      "parent-frame": t("COW 쓰기는 부모 PTE를 바꾸지 않으므로 부모는 frame 7을 유지합니다.", "A COW write does not change the parent PTE, so the parent keeps frame 7."),
      "child-frame": t("자식의 frame은 부모와 다른, 쓸 수 있는 새 frame이어야 합니다. 번호는 무엇이든 됩니다.", "The child needs a valid new frame different from the parent's; any frame number will do."),
      "parent-value": t("자식이 쓴 뒤에도 부모의 값은 41 그대로여야 합니다.", "The parent's value must still be 41 after the child writes."),
      "child-value": t("자식만의 frame에 값 99가 들어가야 합니다.", "Value 99 must land in the child's own frame."),
      "mapped-pages": t("maps의 세 구간 길이를 4 KiB page로 나누면 2+3+1=6 page입니다.", "Converting the three maps ranges to 4 KiB pages gives 2+3+1=6 pages."),
      "resident-pages": t("mincore 결과에서 RAM에 있다고 표시된 page는 1+1+1=3개입니다.", "mincore reports 1+1+1=3 pages in RAM."),
      "residency-conclusion": t("/proc/<pid>/maps는 VMA를 보여 줄 뿐, 모든 page가 지금 RAM에 있다는 뜻은 아닙니다.", "/proc/<pid>/maps shows VMAs; it does not mean every page is in RAM right now."),
    };
    return evaluation.errors.map((error) => labels[error]).filter(Boolean).join(" ");
  };

  const completed = memoryIncidentIds.filter((id) => evaluations[id]?.correct).length;

  return (
    <InteractiveLab
      kicker={t("별도 활동 · MEMORY INCIDENTS", "SEPARATE ACTIVITY · MEMORY INCIDENTS")}
      title={t("메모리 진단 네 건을 계산해서 바로잡으세요", "Fix four memory diagnoses by working them out")}
      description={t("정해진 답을 고르는 것이 아니라 VPN, offset, frame, RAM에 있는지를 실제 규칙대로 계산해 채점합니다.", "Grading works out the VPN, offset, frame, and residency with the real rules; there is no preset answer to pick.")}
      className="memory-debugger-lab"
      actions={<button type="button" className="button button-secondary" onClick={reset}>{t("모든 사례 초기화", "Reset all incidents")}</button>}
    >
      <span className="sr-only" data-interactive-ready={interactiveReady ? "true" : "false"} />
      {engineError ? <div className="memory-engine-error" role="alert">{engineError}</div> : null}
      <div className="memory-debugger-body">
        <div className="memory-debug-progress" role="status" aria-live="polite">
          <strong>{completed} / {memoryIncidentIds.length}</strong>
          <span>{t("검사를 통과한 사례", "incidents passing their checks")}</span>
        </div>
        <div className="memory-debug-grid">
          <fieldset className={`memory-debug-card ${evaluations.translation?.correct ? "is-correct" : evaluations.translation ? "is-incorrect" : ""}`}>
            <legend>01 · {t("offset을 잃어버린 주소 변환", "Translation that dropped the offset")}</legend>
            <p>page=4 KiB · VA=0x2abc · PTE[0x2]→frame 0x9</p>
            <label><span>VPN</span><input aria-label={t("translation 사례 VPN", "Translation incident VPN")} value={drafts.translation.vpn ?? ""} onChange={(event) => setField("translation", "vpn", event.target.value)} placeholder="0x…" /></label>
            <label><span>offset</span><input aria-label={t("translation 사례 offset", "Translation incident offset")} value={drafts.translation.offset ?? ""} onChange={(event) => setField("translation", "offset", event.target.value)} placeholder="0x…" /></label>
            <label><span>{t("물리 주소", "Physical address")}</span><input aria-label={t("translation 사례 물리 주소", "Translation incident physical address")} value={drafts.translation.physicalAddress ?? ""} onChange={(event) => setField("translation", "physicalAddress", event.target.value)} placeholder="0x…" /></label>
            <button type="button" className="button button-primary" onClick={() => audit("translation")}>{t("계산 실행·진단", "Run calculation and diagnose")}</button>
            {evaluations.translation ? <p className="memory-debug-feedback" role="status" aria-live="polite">{feedbackFor("translation", evaluations.translation)}</p> : null}
          </fieldset>

          <fieldset className={`memory-debug-card ${evaluations["tlb-miss"]?.correct ? "is-correct" : evaluations["tlb-miss"] ? "is-incorrect" : ""}`}>
            <legend>02 · {t("TLB miss를 fault로 본 오진", "TLB miss mistaken for a fault")}</legend>
            <p>TLB=miss · PTE[0x4]: present=1, r=1</p>
            <ChoiceField label="PTE" value={drafts["tlb-miss"].ptePresent ?? ""} onValueChange={(value) => setField("tlb-miss", "ptePresent", value)} options={[{ value: "present", label: "present" }, { value: "absent", label: "not present" }]} />
            <ChoiceField label={t("다음 동작", "Next action")} value={drafts["tlb-miss"].tlbOutcome ?? ""} onValueChange={(value) => setField("tlb-miss", "tlbOutcome", value)} options={[{ value: "page-table-walk", label: "page-table walk + fill" }, { value: "page-fault", label: "page fault" }, { value: "segmentation-fault", label: "SIGSEGV" }]} />
            <button type="button" className="button button-primary" onClick={() => audit("tlb-miss")}>{t("trace 실행·진단", "Run trace and diagnose")}</button>
            {evaluations["tlb-miss"] ? <p className="memory-debug-feedback" role="status" aria-live="polite">{feedbackFor("tlb-miss", evaluations["tlb-miss"])}</p> : null}
          </fieldset>

          <fieldset className={`memory-debug-card ${evaluations["cow-isolation"]?.correct ? "is-correct" : evaluations["cow-isolation"] ? "is-incorrect" : ""}`}>
            <legend>03 · {t("부모 값까지 바뀐 COW", "COW write that changed the parent")}</legend>
            <p>{t("초기: 부모·자식 VA 0x4018 → F7, 값 41 · 자식 write(99)", "Initial: parent and child VA 0x4018 → F7, value 41 · child write(99)")}</p>
            <label><span>{t("부모 frame", "Parent frame")}</span><input type="number" aria-label={t("COW 부모 frame", "COW parent frame")} value={drafts["cow-isolation"].parentFrame ?? ""} onChange={(event) => setField("cow-isolation", "parentFrame", event.target.value)} /></label>
            <label><span>{t("자식 frame", "Child frame")}</span><input type="number" aria-label={t("COW 자식 frame", "COW child frame")} value={drafts["cow-isolation"].childFrame ?? ""} onChange={(event) => setField("cow-isolation", "childFrame", event.target.value)} /></label>
            <label><span>{t("부모 값", "Parent value")}</span><input type="number" aria-label={t("COW 부모 값", "COW parent value")} value={drafts["cow-isolation"].parentValue ?? ""} onChange={(event) => setField("cow-isolation", "parentValue", event.target.value)} /></label>
            <label><span>{t("자식 값", "Child value")}</span><input type="number" aria-label={t("COW 자식 값", "COW child value")} value={drafts["cow-isolation"].childValue ?? ""} onChange={(event) => setField("cow-isolation", "childValue", event.target.value)} /></label>
            <button type="button" className="button button-primary" onClick={() => audit("cow-isolation")}>{t("PTE 수리·검증", "Repair PTEs and verify")}</button>
            {evaluations["cow-isolation"] ? <p className="memory-debug-feedback" role="status" aria-live="polite">{feedbackFor("cow-isolation", evaluations["cow-isolation"])}</p> : null}
          </fieldset>

          <fieldset className={`memory-debug-card ${evaluations["maps-residency"]?.correct ? "is-correct" : evaluations["maps-residency"] ? "is-incorrect" : ""}`}>
            <legend>04 · {t("maps를 RSS로 잘못 읽음", "Reading maps as RSS")}</legend>
            <pre>{`004000-006000 r-xp app\n010000-013000 rw-p [heap]\n07f000-080000 rw-p [stack]\nmincore: 10 | 010 | 1`}</pre>
            <label><span>{t("mapped page 수", "Mapped pages")}</span><input type="number" aria-label={t("maps 사례 mapped page 수", "Maps incident mapped page count")} value={drafts["maps-residency"].mappedPages ?? ""} onChange={(event) => setField("maps-residency", "mappedPages", event.target.value)} /></label>
            <label><span>{t("resident page 수", "Resident pages")}</span><input type="number" aria-label={t("maps 사례 resident page 수", "Maps incident resident page count")} value={drafts["maps-residency"].residentPages ?? ""} onChange={(event) => setField("maps-residency", "residentPages", event.target.value)} /></label>
            <ChoiceField label={t("결론", "Conclusion")} value={drafts["maps-residency"].residencyConclusion ?? ""} onValueChange={(value) => setField("maps-residency", "residencyConclusion", value)} options={[
              { value: "all-mapped-resident", label: t("mapping돼 있으면 모두 RAM에 있음", "Every mapped page is in RAM") },
              { value: "mapped-not-resident", label: t("mapping과 residency는 별도", "Mapping and residency are distinct") },
              { value: "rss-is-virtual", label: t("RSS가 곧 가상 범위", "RSS is the virtual range") },
            ]} />
            <button type="button" className="button button-primary" onClick={() => audit("maps-residency")}>{t("수치 감사·진단", "Audit counts and diagnose")}</button>
            {evaluations["maps-residency"] ? <p className="memory-debug-feedback" role="status" aria-live="polite">{feedbackFor("maps-residency", evaluations["maps-residency"])}</p> : null}
          </fieldset>
        </div>
        {completed === memoryIncidentIds.length ? <p className="memory-debug-mastered" role="status">{t("사례 진단 완료 — 네 가지 오진을 주소 변환, frame, RAM 상주의 실제 규칙대로 바로잡았습니다.", "Incident debugging complete — you fixed all four misdiagnoses using the real translation, frame, and residency rules.")}</p> : null}
      </div>
    </InteractiveLab>
  );
}
