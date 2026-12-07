import { BoundarySequence } from "../../interactive/evidence/BoundarySequence";
import type { AdvancedNetworkEvidenceProps } from "./evidence-types";

export function TcpBoundaryEvidence({ config, locale, phaseId, visited }: AdvancedNetworkEvidenceProps) {
  const text = (ko: string, en: string) => locale === "ko" ? ko : en;
  return (
    <BoundarySequence
      actors={["CLIENT APP", "CLIENT KERNEL", "SERVER KERNEL", "SERVER APP"]}
      ariaLabel={text("TCP 경계 시퀀스 다이어그램", "TCP boundary sequence diagram")}
      kicker="LINKED VIEW · PROCESS / KERNEL SEQUENCE"
      steps={config.figure.phases.map((phase, index) => ({
        id: phase.id,
        index: String(index + 1).padStart(2, "0"),
        label: phase.label[locale],
        detail: visited.has(phase.id) ? phase.facts.map((fact) => fact.value).join(" · ") : text("아직 실행하지 않음", "Not executed yet"),
        state: phase.id === phaseId ? "current" : visited.has(phase.id) ? "visited" : "pending",
      }))}
      title={text("ACK가 보여 주는 것과 application의 read가 보여 주는 것을 나눕니다", "Separate what an ACK shows from what an application read shows")}
      visualizationKey="tcp-boundary-sequence"
    />
  );
}
