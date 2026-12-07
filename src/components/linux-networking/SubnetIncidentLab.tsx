import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { useLocale } from "../../features/localization/localization";
import {
  canCompleteSubnetIncidents,
  evaluateSubnetIncidentRepair,
  subnetIncidentIds,
  type SubnetIncidentId,
  type SubnetRepairId,
} from "../../features/linux-networking/subnets-neighbors-and-gateways";

// Shown in an order that does not mirror the incident tabs, so position does not give the answer away.
const repairs: SubnetRepairId[] = ["restore-default-route", "restore-prefix-24", "restore-on-link-gateway", "refresh-peer-neighbor"];

export function SubnetIncidentLab({ onCompletionChange }: { onCompletionChange?: (complete: boolean) => void }) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const [active, setActive] = useState<SubnetIncidentId>("prefix-too-wide");
  const [solved, setSolved] = useState<Partial<Record<SubnetIncidentId, SubnetRepairId>>>({});
  const [feedback, setFeedback] = useState<string>("");
  const tabId = useId();
  const panelId = useId();
  const complete = canCompleteSubnetIncidents(solved);
  useEffect(() => onCompletionChange?.(complete), [complete, onCompletionChange]);

  const incidentCopy: Record<SubnetIncidentId, [string, string, string, string]> = {
    "prefix-too-wide": ["프리픽스가 /16으로 넓어짐", "Prefix widened to /16", "203.0.113.20은 아니지만 10.20.44.9까지 같은 링크라고 오판합니다.", "The host now misclassifies 10.20.44.9 as on-link."],
    "wrong-peer-mac": ["이웃 MAC이 오래된 값", "Neighbor MAC is stale", "10.20.0.44의 프레임이 이전 장치로 향합니다.", "Frames for 10.20.0.44 target an old device."],
    "default-route-missing": ["기본 경로가 사라짐", "Default route is missing", "같은 링크는 되지만 203.0.113.20은 경로 선택에서 막힙니다.", "On-link delivery works, but the remote destination is blocked at route selection."],
    "gateway-off-link": ["게이트웨이가 링크 밖에 있음", "Gateway is off-link", "10.21.0.1의 MAC을 현재 /24에서 해석할 수 없습니다.", "The host cannot resolve 10.21.0.1 on the current /24."],
  };
  const incidentWhy: Record<SubnetIncidentId, [string, string]> = {
    "prefix-too-wide": ["/16은 앞 16비트만 비교하므로 10.20.44.9도 같은 링크로 보고 직접 ARP합니다. 그 주소는 실제로는 다른 링크에 있어 답이 오지 않습니다. /24로 되돌리면 게이트웨이를 거치는 판정이 돌아옵니다.", "A /16 compares only the first 16 bits, so the host treats 10.20.44.9 as on-link and sends ARP for it directly. That address is really on another link, so no answer comes. Restoring /24 brings back the decision to go through the gateway."],
    "wrong-peer-mac": ["경로 판정은 맞았고 틀린 것은 IP→MAC 항목뿐입니다. 이웃 항목을 지우면 다음 패킷이 ARP를 다시 보내 현재 장치의 MAC을 받습니다.", "The route decision was right; only the IP-to-MAC entry was wrong. Removing the neighbor entry makes the next packet send ARP again and learn the current device's MAC."],
    "default-route-missing": ["같은 링크 통신이 된다는 것은 주소와 프리픽스가 정상이라는 뜻입니다. 링크 밖 목적지에 일치하는 경로가 없을 뿐이므로 기본 경로만 되돌립니다.", "Working on-link delivery shows the address and prefix are fine. Only a route matching off-link destinations is missing, so restore just the default route."],
    "gateway-off-link": ["다음 홉은 같은 링크에서 ARP로 닿을 수 있어야 합니다. 10.21.0.1은 10.20.0.0/24 밖이므로 호스트는 그 MAC을 알아낼 방법이 없습니다. 게이트웨이를 같은 /24 안의 10.20.0.1로 되돌립니다.", "A next hop must be reachable by ARP on the local link. 10.21.0.1 lies outside 10.20.0.0/24, so the host has no way to learn its MAC. Restore the gateway to 10.20.0.1 inside the same /24."],
  };
  const repairCopy: Record<SubnetRepairId, [string, string]> = {
    "restore-prefix-24": ["10.20.0.2/24로 복구", "Restore 10.20.0.2/24"],
    "refresh-peer-neighbor": ["이웃 항목을 다시 해석", "Refresh the neighbor entry"],
    "restore-default-route": ["default via 10.20.0.1 복구", "Restore default via 10.20.0.1"],
    "restore-on-link-gateway": ["게이트웨이를 10.20.0.1로 복구", "Restore gateway 10.20.0.1"],
  };

  function activateIncident(id: SubnetIncidentId) {
    setActive(id);
    setFeedback("");
  }

  function navigateIncident(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown": next = (index + 1) % subnetIncidentIds.length; break;
      case "ArrowLeft":
      case "ArrowUp": next = (index - 1 + subnetIncidentIds.length) % subnetIncidentIds.length; break;
      case "Home": next = 0; break;
      case "End": next = subnetIncidentIds.length - 1; break;
      default: return;
    }
    event.preventDefault();
    activateIncident(subnetIncidentIds[next]);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]').item(next)?.focus();
  }

  function repair(id: SubnetRepairId) {
    const result = evaluateSubnetIncidentRepair(active, id);
    setFeedback(result.correct ? `${t("정확한 경계만 복구했습니다.", "You repaired exactly the broken boundary.")} ${incidentWhy[active][locale === "ko" ? 0 : 1]}` : t("이 조치는 현재 증거와 맞지 않습니다.", "That change does not match the current evidence."));
    if (result.correct) setSolved((current) => ({ ...current, [active]: id }));
  }

  return (
    <div className="subnet-incident-lab">
      <div className="subnet-incident-tabs" role="tablist" aria-label={t("장애 사건", "Network incidents")}>
        {subnetIncidentIds.map((id, index) => <button key={id} type="button" role="tab" id={`${tabId}-${id}`} aria-controls={panelId} tabIndex={active === id ? 0 : -1} aria-selected={active === id} className={active === id ? "is-active" : solved[id] ? "is-solved" : undefined} onClick={() => activateIncident(id)} onKeyDown={(event) => navigateIncident(event, index)}><span>{solved[id] ? "✓" : String(index + 1).padStart(2, "0")}</span>{incidentCopy[id][locale === "ko" ? 0 : 1]}</button>)}
      </div>
      <div className="subnet-incident-scene" id={panelId} role="tabpanel" aria-labelledby={`${tabId}-${active}`}>
        <p className="section-index">FAULT EVIDENCE</p>
        <h3>{incidentCopy[active][locale === "ko" ? 0 : 1]}</h3>
        <p>{incidentCopy[active][locale === "ko" ? 2 : 3]}</p>
        <div className="subnet-repair-actions">
          {repairs.map((id) => <button key={id} type="button" onClick={() => repair(id)}>{repairCopy[id][locale === "ko" ? 0 : 1]}</button>)}
        </div>
        <div className="subnet-repair-feedback" role="status" aria-live="polite">{feedback || t("관찰과 일치하는 최소 복구를 실행하세요.", "Execute the smallest repair supported by the evidence.")}</div>
      </div>
    </div>
  );
}
