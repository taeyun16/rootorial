import { useEffect, useState } from "react";
import {
  evaluateNetworkIncident,
  networkIncidentIds,
  type NetworkIncidentEvaluation,
  type NetworkIncidentId,
  type NetworkIncidentSubmission,
} from "../../features/linux-runtime/networking-from-a-packet";
import { useLocale } from "../../features/localization/localization";
import { ChoiceField } from "../interactive/ChoiceField";
import { InteractiveLab } from "../interactive/InteractiveLab";

type Drafts = Record<NetworkIncidentId, Record<string, string>>;

const emptyDrafts = (): Drafts => ({
  "longest-prefix": {},
  "next-hop-frame": {},
  "ack-gap": {},
  "listener-delivery": {},
});

function optionalNumber(value: string | undefined) {
  if (value === undefined || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : Number.NaN;
}

function optionalBoolean(value: string | undefined) {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

function submissionFor(id: NetworkIncidentId, draft: Record<string, string>): NetworkIncidentSubmission {
  if (id === "longest-prefix") {
    return { routePrefixLength: optionalNumber(draft.routePrefixLength), routeGateway: draft.routeGateway, routeInterfaceId: draft.routeInterfaceId };
  }
  if (id === "next-hop-frame") {
    return { nextHop: draft.nextHop, ethernetDestination: draft.ethernetDestination, ipDestination: draft.ipDestination, outgoingTtl: optionalNumber(draft.outgoingTtl) };
  }
  if (id === "ack-gap") {
    return { ackAfterGap: optionalNumber(draft.ackAfterGap), retransmitSequence: optionalNumber(draft.retransmitSequence), retransmitBytes: optionalNumber(draft.retransmitBytes), finalAck: optionalNumber(draft.finalAck) };
  }
  return {
    networkDelivered: optionalBoolean(draft.networkDelivered),
    listenerMatched: optionalBoolean(draft.listenerMatched),
    listenerResponse: draft.listenerResponse as NetworkIncidentSubmission["listenerResponse"],
    applicationDelivered: optionalBoolean(draft.applicationDelivered),
  };
}

export function LinuxNetworkIncidentLab({ onCompletionChange }: { onCompletionChange: (complete: boolean) => void }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [drafts, setDrafts] = useState<Drafts>(emptyDrafts);
  const [evaluations, setEvaluations] = useState<Partial<Record<NetworkIncidentId, NetworkIncidentEvaluation>>>({});
  const [engineError, setEngineError] = useState("");
  const [interactiveReady, setInteractiveReady] = useState(false);

  useEffect(() => setInteractiveReady(true), []);
  useEffect(() => setEngineError(""), [locale]);

  const setField = (id: NetworkIncidentId, field: string, value: string) => {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], [field]: value } }));
    setEvaluations((current) => ({ ...current, [id]: undefined }));
    onCompletionChange(false);
  };

  const resetAll = () => {
    setDrafts(emptyDrafts());
    setEvaluations({});
    setEngineError("");
    onCompletionChange(false);
  };

  const resetIncident = (id: NetworkIncidentId) => {
    setDrafts((current) => ({ ...current, [id]: {} }));
    setEvaluations((current) => ({ ...current, [id]: undefined }));
    setEngineError("");
    onCompletionChange(false);
  };

  const audit = (id: NetworkIncidentId) => {
    try {
      const evaluation = evaluateNetworkIncident(id, submissionFor(id, drafts[id]));
      const next = { ...evaluations, [id]: evaluation };
      setEvaluations(next);
      setEngineError("");
      onCompletionChange(networkIncidentIds.every((candidate) => next[candidate]?.correct));
    } catch {
      setEngineError(t("네트워크 사례 검사기를 실행하지 못했습니다. 모든 사례를 초기화해 다시 시도하세요.", "The network incident checker failed. Reset all incidents and try again."));
      onCompletionChange(false);
    }
  };

  const feedbackFor = (id: NetworkIncidentId, evaluation: NetworkIncidentEvaluation) => {
    if (evaluation.correct) {
      const correct: Record<NetworkIncidentId, [string, string]> = {
        "longest-prefix": ["/25 가운데 metric이 100인 route를 골랐습니다. 적힌 순서가 아니라, 가장 긴 prefix를 먼저 보고 그다음 metric을 봅니다.", "You chose the metric-100 route among the /25 matches. The longest prefix decides first, then the metric, not the order in the table."],
        "next-hop-frame": ["frame의 목적지는 gateway MAC이고, router는 IP 목적지는 그대로 둔 채 TTL만 2로 줄여 새 frame에 담았습니다.", "The frame targets the gateway MAC; the router keeps the IP destination, decrements the TTL to 2, and sends a new frame."],
        "ack-gap": ["ACK가 빠진 구간 앞 5601에서 멈췄다가, [5601,6201)을 다시 보내자 미리 받아 둔 뒷부분까지 합쳐 ACK 6501이 되었습니다.", "The ACK stalled at 5601 before the gap; retransmitting [5601,6201) let the cumulative ACK cover the buffered tail and reach 6501."],
        "listener-delivery": ["IP packet은 잘 도착했고, 문제는 port 8443에 listener가 없다는 것입니다. TCP는 RST를 보내고, accept도 application 전달도 일어나지 않습니다.", "The IP packet arrived; the problem is that nothing listens on port 8443. TCP returns RST, and neither accept nor delivery to the application happens."],
      };
      return t(...correct[id]);
    }
    const errors: Record<string, [string, string]> = {
      "route-prefix": ["목적지 203.0.113.20과 일치하는 가장 긴 prefix는 /25입니다.", "The longest prefix matching destination 203.0.113.20 is /25."],
      "route-gateway": ["두 /25 route 가운데 낮은 metric 100이 이기므로 gateway는 10.0.0.252입니다.", "Between the two /25 routes, the lower metric 100 wins, so the gateway is 10.0.0.252."],
      "route-interface": ["고른 route로 나가는 interface는 eth0입니다.", "The selected route sends packets out through eth0."],
      "next-hop": ["원격 subnet으로 나가는 다음 홉은 같은 link의 gateway 192.0.2.1입니다.", "The next hop toward the remote subnet is gateway 192.0.2.1 on the local link."],
      "ethernet-destination": ["첫 frame의 목적지는 neighbor table에 있는 gateway의 MAC 02:00:00:00:00:21입니다.", "The first frame targets the gateway's MAC from the neighbor table, 02:00:00:00:00:21."],
      "ip-destination": ["NAT가 없는 예시이므로 IP 목적지는 최종 host 203.0.113.20 그대로입니다.", "With no NAT in this example, the IP destination stays the end host, 203.0.113.20."],
      "outgoing-ttl": ["router가 TTL 3을 하나 줄이므로 나가는 TTL은 2입니다.", "The router decrements the TTL from 3, so the outgoing TTL is 2."],
      "ack-after-gap": ["[5601,6201)이 비어 있으므로 뒷부분이 먼저 와도 ACK는 5601에 머뭅니다.", "Because [5601,6201) is missing, the ACK stays at 5601 even after the later range arrives."],
      "retransmit-sequence": ["재전송은 첫 빠진 byte 5601에서 시작합니다.", "Retransmission starts at the first missing byte, 5601."],
      "retransmit-bytes": ["빠진 range [5601,6201)의 길이는 600바이트입니다.", "The missing range [5601,6201) is 600 bytes long."],
      "final-ack": ["빠진 구간이 채워지면 미리 받아 둔 [6201,6501)까지 이어지므로 마지막 ACK는 6501입니다.", "Once the gap is filled, the buffered [6201,6501) becomes contiguous, so the final ACK is 6501."],
      "network-delivered": ["이 사례에서는 IP packet이 server까지 도착한 뒤, TCP가 받을 socket을 찾지 못했습니다.", "In this incident, the IP packet reached the server; TCP then found no socket to hand it to."],
      "listener-matched": ["listener는 443에만 있고 SYN의 목적지 port는 8443이므로 맞는 listener가 없습니다.", "The only listener is on 443 and the SYN targets 8443, so no listener matches."],
      "listener-response": ["도달 가능한 host의 닫힌 TCP port는 이 예시에서 RST로 응답합니다.", "In this example, a reachable host responds with RST for a closed TCP port."],
      "application-delivery": ["맞는 listener도, accept한 socket도 없으므로 application에도 전달되지 않습니다(false).", "With no matching listener and no accepted socket, nothing reaches the application (false)."],
    };
    return evaluation.errors.map((error) => t(...(errors[error] ?? [error, error]))).join(" ");
  };

  const completed = networkIncidentIds.filter((id) => evaluations[id]?.correct).length;

  return (
    <InteractiveLab
      kicker={t("별도 활동 · NETWORK INCIDENTS", "SEPARATE ACTIVITY · NETWORK INCIDENTS")}
      title={t("네 사례에서 어디가 실패했는지 찾아 바로잡으세요", "Find and fix what failed in four incidents")}
      description={t("카드마다 route, frame, TCP 바이트 범위, listener 상태를 같은 모델로 다시 계산합니다. 사례마다 따로 초기화할 수 있고, 칸마다 피드백을 줍니다.", "Each card recomputes its route, frame, TCP byte range, or listener state with the same model. Every incident can be reset on its own and gives feedback for each field.")}
      className="network-incident-lab"
      actions={<button type="button" className="button button-secondary" onClick={resetAll}>{t("모든 사례 초기화", "Reset all incidents")}</button>}
    >
      <span className="sr-only" data-interactive-ready={interactiveReady ? "true" : "false"} />
      {engineError ? <div className="network-runtime-fallback" role="alert"><p>{engineError}</p><button type="button" className="button button-secondary" onClick={resetAll}>{t("검사기 다시 시작", "Restart checker")}</button></div> : null}
      <div className="network-incident-progress" role="group" aria-label={t("바로잡은 사례 진행률", "Fixed incidents")}><div><span>{t("바로잡은 단계", "FIXED STAGES")}</span><p>{t("route · frame · byte stream · listener", "route · frame · byte stream · listener")}</p></div><strong>{completed} / {networkIncidentIds.length}</strong></div>
      <div className="network-incident-grid">
        <fieldset className={`network-incident-card ${evaluations["longest-prefix"]?.correct ? "is-correct" : evaluations["longest-prefix"] ? "is-incorrect" : ""}`}>
          <legend>01 · {t("default route가 이긴다고 본 오진", "Assuming the default route wins")}</legend>
          <p>{t("목적지 203.0.113.20 · /0, /24, /25 두 개(metric 200·100)가 함께 있음", "Destination 203.0.113.20 · routes /0, /24, and two /25s (metrics 200 and 100)")}</p>
          <pre aria-label={t("route 사례의 route table", "Route incident: route table")}>{"0.0.0.0/0       via 10.0.0.1   metric 100\n203.0.113.0/24  via 10.0.0.254 metric 50\n203.0.113.0/25  via 10.0.0.253 metric 200\n203.0.113.0/25  via 10.0.0.252 metric 100\nall dev eth0"}</pre>
          <label><span>prefix length</span><input type="number" aria-label={t("route 사례의 prefix 길이", "Route incident: prefix length")} value={drafts["longest-prefix"].routePrefixLength ?? ""} onChange={(event) => setField("longest-prefix", "routePrefixLength", event.target.value)} /></label>
          <ChoiceField label="gateway" value={drafts["longest-prefix"].routeGateway ?? ""} onValueChange={(value) => setField("longest-prefix", "routeGateway", value)} options={[{ value: "", label: "—" }, { value: "10.0.0.1", label: "10.0.0.1" }, { value: "10.0.0.253", label: "10.0.0.253" }, { value: "10.0.0.252", label: "10.0.0.252" }]} />
          <ChoiceField label="interface" value={drafts["longest-prefix"].routeInterfaceId ?? ""} onValueChange={(value) => setField("longest-prefix", "routeInterfaceId", value)} options={[{ value: "", label: "—" }, { value: "eth0", label: "eth0" }, { value: "lo", label: "lo" }]} />
          <div className="network-incident-actions"><button type="button" className="button button-primary" onClick={() => audit("longest-prefix")}>{t("route 계산·진단", "Compute route and diagnose")}</button><button type="button" className="button button-ghost" aria-label={t("route 사례 카드 초기화", "Reset route incident card")} onClick={() => resetIncident("longest-prefix")}>{t("카드 초기화", "Reset card")}</button></div>
          {evaluations["longest-prefix"] ? <p className="network-incident-feedback" role="status" aria-live="polite">{feedbackFor("longest-prefix", evaluations["longest-prefix"])}</p> : null}
        </fieldset>

        <fieldset className={`network-incident-card ${evaluations["next-hop-frame"]?.correct ? "is-correct" : evaluations["next-hop-frame"] ? "is-incorrect" : ""}`}>
          <legend>02 · {t("원격 host의 MAC을 찾으려 한 오진", "Looking up the remote host's MAC")}</legend>
          <p>{t("router input TTL 3 · route 203.0.113.0/24 via 192.0.2.1 on wan0", "router input TTL 3 · route 203.0.113.0/24 via 192.0.2.1 on wan0")}</p>
          <pre aria-label={t("frame 사례의 neighbor table", "Frame incident: neighbor table")}>{"route: 203.0.113.0/24 via 192.0.2.1 dev wan0\nneighbor: 192.0.2.1 → 02:00:00:00:00:21\npacket: 10.0.0.10 → 203.0.113.20 · TTL 3"}</pre>
          <ChoiceField label="next hop" value={drafts["next-hop-frame"].nextHop ?? ""} onValueChange={(value) => setField("next-hop-frame", "nextHop", value)} options={[{ value: "", label: "—" }, { value: "192.0.2.1", label: "192.0.2.1" }, { value: "203.0.113.20", label: "203.0.113.20" }]} />
          <ChoiceField label="Ethernet dst" value={drafts["next-hop-frame"].ethernetDestination ?? ""} onValueChange={(value) => setField("next-hop-frame", "ethernetDestination", value)} options={[{ value: "", label: "—" }, { value: "02:00:00:00:00:21", label: "02:00:00:00:00:21" }, { value: "02:00:00:00:00:20", label: "02:00:00:00:00:20" }]} />
          <ChoiceField label="IPv4 dst" value={drafts["next-hop-frame"].ipDestination ?? ""} onValueChange={(value) => setField("next-hop-frame", "ipDestination", value)} options={[{ value: "", label: "—" }, { value: "203.0.113.20", label: "203.0.113.20" }, { value: "192.0.2.1", label: "192.0.2.1" }]} />
          <label><span>outgoing TTL</span><input type="number" aria-label={t("frame 사례의 나가는 TTL", "Frame incident: outgoing TTL")} value={drafts["next-hop-frame"].outgoingTtl ?? ""} onChange={(event) => setField("next-hop-frame", "outgoingTtl", event.target.value)} /></label>
          <div className="network-incident-actions"><button type="button" className="button button-primary" onClick={() => audit("next-hop-frame")}>{t("frame 전달·진단", "Forward frame and diagnose")}</button><button type="button" className="button button-ghost" aria-label={t("frame 사례 카드 초기화", "Reset frame incident card")} onClick={() => resetIncident("next-hop-frame")}>{t("카드 초기화", "Reset card")}</button></div>
          {evaluations["next-hop-frame"] ? <p className="network-incident-feedback" role="status" aria-live="polite">{feedbackFor("next-hop-frame", evaluations["next-hop-frame"])}</p> : null}
        </fieldset>

        <fieldset className={`network-incident-card ${evaluations["ack-gap"]?.correct ? "is-correct" : evaluations["ack-gap"] ? "is-incorrect" : ""}`}>
          <legend>03 · {t("순서 없이 온 바이트까지 ACK한 오진", "Acknowledging out-of-order bytes")}</legend>
          <p>{t("[5001,5601) 도착 · [5601,6201) 유실 · [6201,6501) 먼저 도착", "[5001,5601) arrives · [5601,6201) lost · [6201,6501) arrives early")}</p>
          <label><span>ACK after gap</span><input type="number" aria-label={t("ACK gap 사례: 빠진 구간 뒤 ACK", "ACK-gap incident: ACK after the gap")} value={drafts["ack-gap"].ackAfterGap ?? ""} onChange={(event) => setField("ack-gap", "ackAfterGap", event.target.value)} /></label>
          <label><span>retransmit seq</span><input type="number" aria-label={t("ACK gap 사례: 재전송 sequence", "ACK-gap incident: retransmitted sequence")} value={drafts["ack-gap"].retransmitSequence ?? ""} onChange={(event) => setField("ack-gap", "retransmitSequence", event.target.value)} /></label>
          <label><span>retransmit bytes</span><input type="number" aria-label={t("ACK gap 사례: 재전송 바이트 수", "ACK-gap incident: retransmitted bytes")} value={drafts["ack-gap"].retransmitBytes ?? ""} onChange={(event) => setField("ack-gap", "retransmitBytes", event.target.value)} /></label>
          <label><span>final ACK</span><input type="number" aria-label={t("ACK gap 사례: 마지막 ACK", "ACK-gap incident: final ACK")} value={drafts["ack-gap"].finalAck ?? ""} onChange={(event) => setField("ack-gap", "finalAck", event.target.value)} /></label>
          <div className="network-incident-actions"><button type="button" className="button button-primary" onClick={() => audit("ack-gap")}>{t("byte stream 계산·진단", "Compute byte stream and diagnose")}</button><button type="button" className="button button-ghost" aria-label={t("ACK gap 사례 카드 초기화", "Reset ACK-gap incident card")} onClick={() => resetIncident("ack-gap")}>{t("카드 초기화", "Reset card")}</button></div>
          {evaluations["ack-gap"] ? <p className="network-incident-feedback" role="status" aria-live="polite">{feedbackFor("ack-gap", evaluations["ack-gap"])}</p> : null}
        </fieldset>

        <fieldset className={`network-incident-card ${evaluations["listener-delivery"]?.correct ? "is-correct" : evaluations["listener-delivery"] ? "is-incorrect" : ""}`}>
          <legend>04 · {t("IP 전달을 service 성공으로 본 오진", "Treating IP delivery as service success")}</legend>
          <p>{t("IP packet은 server에 도착 · SYN의 목적지 port 8443 · listener는 0.0.0.0:443 하나 · recv는 아직 안 함", "IP packet reached the server · SYN to port 8443 · the only listener is 0.0.0.0:443 · recv not called")}</p>
          <ChoiceField label={t("IP packet이 도착했나", "IP packet delivered")} value={drafts["listener-delivery"].networkDelivered ?? ""} onValueChange={(value) => setField("listener-delivery", "networkDelivered", value)} options={[{ value: "", label: "—" }, { value: "true", label: t("예", "Yes") }, { value: "false", label: t("아니요", "No") }]} />
          <ChoiceField label={t("맞는 listener가 있나", "Listener matched")} value={drafts["listener-delivery"].listenerMatched ?? ""} onValueChange={(value) => setField("listener-delivery", "listenerMatched", value)} options={[{ value: "", label: "—" }, { value: "true", label: t("예", "Yes") }, { value: "false", label: t("아니요", "No") }]} />
          <ChoiceField label="TCP response" value={drafts["listener-delivery"].listenerResponse ?? ""} onValueChange={(value) => setField("listener-delivery", "listenerResponse", value)} options={[{ value: "", label: "—" }, { value: "syn-ack", label: "SYN-ACK" }, { value: "rst", label: "RST" }, { value: "none", label: "none" }]} />
          <ChoiceField label={t("application이 바이트를 받았나", "Application received bytes")} value={drafts["listener-delivery"].applicationDelivered ?? ""} onValueChange={(value) => setField("listener-delivery", "applicationDelivered", value)} options={[{ value: "", label: "—" }, { value: "true", label: t("예", "Yes") }, { value: "false", label: t("아니요", "No") }]} />
          <div className="network-incident-actions"><button type="button" className="button button-primary" onClick={() => audit("listener-delivery")}>{t("socket 찾기와 전달 진단", "Diagnose socket lookup and delivery")}</button><button type="button" className="button button-ghost" aria-label={t("listener 사례 카드 초기화", "Reset listener incident card")} onClick={() => resetIncident("listener-delivery")}>{t("카드 초기화", "Reset card")}</button></div>
          {evaluations["listener-delivery"] ? <p className="network-incident-feedback" role="status" aria-live="polite">{feedbackFor("listener-delivery", evaluations["listener-delivery"])}</p> : null}
        </fieldset>
      </div>
      {completed === networkIncidentIds.length ? <p className="network-incidents-mastered">{t("사례 진단 완료 — route, link frame, 빠진 TCP 구간, listener와 application 전달을 하나씩 상태로 바로잡았습니다.", "Incident diagnosis complete — you fixed the route, link frame, TCP gap, and listener-to-application delivery one state at a time.")}</p> : null}
      <noscript><p>{t("JavaScript 없이도 위 사례 자료는 읽을 수 있습니다. JavaScript를 켜면 칸마다 답을 확인할 수 있습니다.", "The incident details stay readable without JavaScript. Turn it on to check each answer.")}</p></noscript>
    </InteractiveLab>
  );
}
