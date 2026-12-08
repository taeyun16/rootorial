import { useEffect, useState } from "react";
import {
  evaluateNatIncident,
  natIncidentFixtures,
  type NatIncidentEvaluation,
  type NatIncidentId,
  type NatIncidentRepair,
} from "../../features/infrastructure/egress-nat";
import { useLocale } from "../../features/localization/localization";
import { InfrastructureChoiceRail } from "./InfrastructureInteractionPrimitives";

const incidentIds = Object.keys(natIncidentFixtures) as NatIncidentId[];

export function NatConntrackIncidentLab({
  onCompletionChange,
}: {
  onCompletionChange: (complete: boolean) => void;
}) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [repairs, setRepairs] = useState<Partial<Record<NatIncidentId, NatIncidentRepair>>>({});
  const [results, setResults] = useState<Partial<Record<NatIncidentId, NatIncidentEvaluation>>>({});
  const [completed, setCompleted] = useState<NatIncidentId[]>([]);
  const [interactiveReady, setInteractiveReady] = useState(false);

  useEffect(() => setInteractiveReady(true), []);

  useEffect(() => {
    onCompletionChange(completed.length === incidentIds.length);
  }, [completed, onCompletionChange]);

  const copy: Record<NatIncidentId, { title: string; evidence: string; prompt: string }> = {
    "wrong-nat-hook": {
      title: t("source NAT 규칙을 prerouting에 넣으려 함", "The source-NAT rule was written for prerouting"),
      // Verified on Linux 6.18 with nftables: the kernel refuses snat in a prerouting chain.
      evidence: "router$ nft add rule ip nat prerouting ip saddr 10.20.0.0/24 snat to 203.0.113.10\nError: Could not process rule: Operation not supported\nrouter$ nft list chain ip nat postrouting\ntable ip nat {\n\tchain postrouting {\n\t\ttype nat hook postrouting priority srcnat; policy accept;\n\t}\n}\n# the chain has no rule: nothing rewrites the source",
      prompt: t("route가 고른 출구에서 source가 바뀌도록 hook을 고치세요.", "Fix the hook so the source is rewritten on the egress the route chose."),
    },
    "unowned-snat-address": {
      title: t("SNAT target을 egress가 소유하지 않음", "The egress does not own the SNAT target"),
      evidence: "router$ ip -br addr show wan0 → 203.0.113.10/24\nrule → snat to 203.0.113.99",
      prompt: t("upstream이 reply를 보낼 수 있는, egress에 실제로 있는 주소를 고르세요.", "Choose an address the egress actually owns, so the upstream can reply to it."),
    },
    "asymmetric-return": {
      title: t("reply가 처음 NAT한 router를 거치지 않음", "The reply skips the router that did the NAT"),
      evidence: "request → nat-gw-a · conntrack SYN_SENT [UNREPLIED]\nreply → nat-gw-b · no matching state",
      prompt: t("주소를 되돌릴 때 같은 flow의 state를 찾을 수 있게 하세요.", "Make sure the reverse translation finds the same flow's state."),
    },
    "dynamic-egress-stale-snat": {
      title: t("동적 egress lease가 바뀌었지만 SNAT 주소는 고정", "The dynamic egress lease changed but SNAT stayed fixed"),
      evidence: "wan0 lease → 203.0.113.77\nSNAT rule → 203.0.113.10",
      prompt: t("바뀌는 interface 주소에 NAT 규칙이 따라가게 하세요.", "Make the NAT rule follow the changing interface address."),
    },
  };

  const optionLabel = (repair: NatIncidentRepair) => ({
    "move-rule-to-postrouting": t("source NAT 규칙을 postrouting으로 옮긴다", "move the source-NAT rule to postrouting"),
    "add-dnat-in-prerouting": t("prerouting에 DNAT도 추가", "also add DNAT in prerouting"),
    "use-egress-owned-address": t("SNAT 대상을 egress에 있는 주소로 바꾼다", "change the SNAT target to the address the egress owns"),
    "advertise-private-address-upstream": t("private address를 upstream에 광고", "advertise the private address upstream"),
    "return-through-original-router": t("reply가 처음 NAT한 router를 지나게 함", "route the reply back through the original NAT router"),
    "disable-conntrack": t("conntrack을 비활성화", "disable conntrack"),
    "use-masquerade-for-dynamic-egress": t("동적 egress에는 MASQUERADE 사용", "use masquerade for dynamic egress"),
    "pin-old-egress-address": t("만료된 이전 address를 다시 고정", "pin the expired old address again"),
  } satisfies Record<NatIncidentRepair, string>)[repair];

  function choose(incidentId: NatIncidentId, repair: NatIncidentRepair) {
    setRepairs((current) => ({ ...current, [incidentId]: repair }));
    setResults((current) => {
      const next = { ...current };
      delete next[incidentId];
      return next;
    });
    setCompleted((current) => current.filter((id) => id !== incidentId));
  }

  function run(incidentId: NatIncidentId) {
    const repair = repairs[incidentId];
    if (!repair) return;
    try {
      const result = evaluateNatIncident(incidentId, repair);
      setResults((current) => ({ ...current, [incidentId]: result }));
      setCompleted((current) => result.passed
        ? [...new Set([...current, incidentId])]
        : current.filter((id) => id !== incidentId));
    } catch {
      setResults((current) => ({ ...current, [incidentId]: undefined }));
      setCompleted((current) => current.filter((id) => id !== incidentId));
    }
  }

  function reset() {
    setRepairs({});
    setResults({});
    setCompleted(() => []);
  }

  return (
    <section className="interactive-lab nat-incident-lab" aria-labelledby="nat-incidents-title" data-interactive-ready={interactiveReady ? "true" : "false"}>
      <div className="nat-lab-header">
        <div>
          <p className="concept-check-kicker">REQUIRED ACTIVITY · NAT / CONNTRACK INCIDENTS</p>
          <h3 id="nat-incidents-title">{t("네 개의 egress 사례를 최초 실패 경계에서 수리", "Fix four egress incidents at the first condition that fails")}</h3>
          <p>{t("각 수리는 같은 packet-state 검사기로 다시 실행됩니다.", "Every repair is re-executed through the same packet-state checker.")}</p>
        </div>
        <strong>{completed.length} / {incidentIds.length}</strong>
      </div>
      <div className="nat-lab-toolbar"><button type="button" className="button button-ghost" onClick={reset}>{t("모든 사례 초기화", "Reset all incidents")}</button></div>
      <div className="nat-incident-grid">
        {incidentIds.map((incidentId, index) => {
          const item = copy[incidentId];
          const result = results[incidentId];
          return (
            <article className="nat-incident-card" key={incidentId} data-incident-id={incidentId}>
              <span>{String(index + 1).padStart(2, "0")} · {incidentId}</span>
              <h4>{item.title}</h4>
              <pre>{item.evidence}</pre>
              <p>{item.prompt}</p>
              <InfrastructureChoiceRail compact controlId={`nat-incident-${incidentId}-repair`} label={t("packet 경로에 적용할 최소 수리", "Smallest fix for the packet path")} value={repairs[incidentId] ?? ""} options={natIncidentFixtures[incidentId].repairOptions.map((repair) => ({ value: repair, label: optionLabel(repair) }))} onChange={(repair) => choose(incidentId, repair)} />
              <button type="button" className="button button-primary" disabled={!repairs[incidentId]} onClick={() => run(incidentId)}>{t("packet state 재실행", "Re-run packet state")}</button>
              <div className={`nat-feedback${result?.passed ? " is-success" : result ? " is-error" : ""}`} role="status" aria-live="polite">
                {result ? result.passed ? t("통과 — request와 reply가 동일한 translation 규칙을 만족합니다.", "Passed — request and reply satisfy the same translation requirement.") : t(`실패 — 아직 고쳐지지 않음: ${result.reason}`, `Failed — still broken: ${result.reason}`) : t("증거와 수리를 연결한 뒤 상태를 다시 실행하세요.", "Connect the evidence to a repair, then re-run the state.")}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
