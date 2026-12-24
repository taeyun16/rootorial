import { useEffect, useRef, useState } from "react";
import {
  NETWORK_GATEWAY_ADDRESS,
  NETWORK_GATEWAY_MAC,
  NETWORK_CLIENT_SOCKET_FD,
  NETWORK_LAB_PAYLOAD_BYTES,
  NETWORK_REMOTE_ADDRESS,
  NETWORK_REMOTE_HOSTNAME,
  NETWORK_REMOTE_PORT,
  NETWORK_SERVER_ACCEPTED_FD,
  NETWORK_SERVER_LISTENER_FD,
  acceptTcpConnection,
  canReceiveNetworkApplication,
  canMasterNetworkLab,
  connectTcpSocket,
  createNetworkingMachine,
  createTcpSocket,
  emptyNetworkLabEvidence,
  evaluateNetworkLabPrediction,
  fireTcpRetransmissionTimeout,
  mergeNetworkLabEvidence,
  receiveTcpApplication,
  resolveNetworkHost,
  sendTcpPayload,
  transmitTcpSegment,
  type NetworkLabEvidence,
  type NetworkLabPrediction,
  type NetworkMachine,
} from "../../features/linux-runtime/networking-from-a-packet";
import { useLocale } from "../../features/localization/localization";
import { ChoiceField } from "../interactive/ChoiceField";
import { InteractiveLab } from "../interactive/InteractiveLab";
import { usePlayback } from "../../features/learning/usePlayback";
import { revealFigure } from "../../features/learning/revealFigure";
import { PacketJourneyFigure } from "./PacketJourneyFigure";
import "../interactive/figure-first.css";

type Feedback = { correct: boolean; text: string; /** Set when the prediction itself was checked, so the real answer is drawn. */ checked?: boolean };
type Layer = "socket" | "tcp" | "ip" | "ethernet";

const allPredicted: NetworkLabEvidence = { socketBoundaryPredicted: true, routeNeighborPredicted: true, segmentationPredicted: true, lossRecoveryPredicted: true };
const initialAnswers = {
  boundaryPath: "",
  localRoute: "",
  remoteRoute: "",
  segmentation: "",
  lossRecovery: "",
};

function predictionFrom(answers: typeof initialAnswers): NetworkLabPrediction {
  const boundaryCorrect = answers.boundaryPath === "fd-handshake-queue";
  const remoteCorrect = answers.remoteRoute === "default-gateway-preserve-ip";
  const segmentationCorrect = answers.segmentation === "mss-1460-syn-consumes-one";
  const recoveryCorrect = answers.lossRecovery === "gap-rto-cumulative";
  return {
    socketBoundary: boundaryCorrect ? "process-fd" : "packet-id",
    connectBoundary: boundaryCorrect ? "handshake-before-success" : "dns-means-connected",
    sendBoundary: boundaryCorrect ? "queued-not-delivered" : "peer-has-bytes",
    resolvedAddress: NETWORK_REMOTE_ADDRESS,
    routePrefixLength: remoteCorrect ? 0 : 24,
    nextHop: remoteCorrect ? NETWORK_GATEWAY_ADDRESS : NETWORK_REMOTE_ADDRESS,
    arpTarget: remoteCorrect ? NETWORK_GATEWAY_ADDRESS : NETWORK_REMOTE_ADDRESS,
    ethernetDestination: remoteCorrect ? NETWORK_GATEWAY_MAC : "02:00:00:00:00:20",
    ipDestination: remoteCorrect ? NETWORK_REMOTE_ADDRESS : NETWORK_GATEWAY_ADDRESS,
    mss: segmentationCorrect ? 1460 : 1486,
    segmentPayloads: segmentationCorrect ? [1460, 1460, 80] : [1500, 1500],
    segmentSequences: segmentationCorrect ? [1001, 2461, 3921] : [1000, 2460, 3920],
    ackAfterFirst: 2461,
    ackAfterGap: recoveryCorrect ? 2461 : 4001,
    retransmissionTrigger: recoveryCorrect ? "timeout" : "new-sequence",
    retransmitSequence: recoveryCorrect ? 2461 : 4001,
    finalAck: recoveryCorrect ? 4001 : 3921,
  };
}

export function LinuxPacketJourneyLab({ onCompletionChange }: { onCompletionChange: (complete: boolean) => void }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const [machine, setMachine] = useState<NetworkMachine>(createNetworkingMachine);
  const [answers, setAnswers] = useState(initialAnswers);
  const [evidence, setEvidence] = useState<NetworkLabEvidence>(emptyNetworkLabEvidence);
  const [localRouteCorrect, setLocalRouteCorrect] = useState(false);
  const [inspectedLayers, setInspectedLayers] = useState<Layer[]>([]);
  const inspectedLayersRef = useRef<Layer[]>([]);
  const [selectedLayer, setSelectedLayer] = useState<Layer>("socket");
  const [segmentDisposition, setSegmentDisposition] = useState<"" | "deliver" | "drop">("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [engineError, setEngineError] = useState("");
  const [interactiveReady, setInteractiveReady] = useState(false);
  /** Steps opened without a prediction. They run, but the lab does not count as complete. */
  const [exploring, setExploring] = useState(false);
  const [motion, setMotion] = useState<"deliver" | "drop" | null>(null);
  const { progress, play } = usePlayback(1400);
  const stageRef = useRef<HTMLDivElement>(null);
  const firstStepRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setInteractiveReady(true), []);
  useEffect(() => {
    setFeedback(null);
    setEngineError("");
  }, [locale]);

  const publishCompletion = (
    nextMachine = machine,
    nextEvidence = evidence,
    nextLocal = localRouteCorrect,
    nextLayers = inspectedLayers,
  ) => {
    onCompletionChange(
      canMasterNetworkLab(nextMachine, nextEvidence)
      && nextLocal
      && nextLayers.length >= 2,
    );
  };

  const reset = () => {
    setMachine(createNetworkingMachine());
    setAnswers(initialAnswers);
    setEvidence(emptyNetworkLabEvidence);
    setLocalRouteCorrect(false);
    setInspectedLayers([]);
    inspectedLayersRef.current = [];
    setSelectedLayer("socket");
    setSegmentDisposition("");
    setFeedback(null);
    setEngineError("");
    setExploring(false);
    setMotion(null);
    onCompletionChange(false);
  };

  const hadPrediction = useRef(false);
  useEffect(() => {
    const ready = Object.values(evidence).every(Boolean) && localRouteCorrect;
    // The check button leaves the page once the prediction is right; keyboard focus moves on to step 1.
    if (ready && !hadPrediction.current && document.activeElement === document.body) firstStepRef.current?.focus({ preventScroll: true });
    hadPrediction.current = ready;
  }, [evidence, localRouteCorrect]);

  const updateAnswer = (key: keyof typeof answers, value: string) => {
    setAnswers((current) => ({ ...current, [key]: value }));
    setFeedback(null);
    setEvidence(emptyNetworkLabEvidence);
    setLocalRouteCorrect(false);
    setMachine(createNetworkingMachine());
    setInspectedLayers([]);
    inspectedLayersRef.current = [];
    setSegmentDisposition("");
    setExploring(false);
    setMotion(null);
    onCompletionChange(false);
  };

  const showSteps = () => {
    setExploring(true);
    setFeedback(null);
    play();
    revealFigure(stageRef.current);
  };

  /** Runs after every step: move the packet if one was sent, and bring the figure back into view. */
  const showStep = (moved: "deliver" | "drop" | null) => {
    setMotion(moved);
    if (moved) play();
    revealFigure(stageRef.current);
  };

  const checkPrediction = () => {
    try {
      const evaluation = evaluateNetworkLabPrediction(machine, predictionFrom(answers));
      const localCorrect = answers.localRoute === "direct-24-peer";
      const nextEvidence = mergeNetworkLabEvidence(emptyNetworkLabEvidence, evaluation);
      setEvidence(nextEvidence);
      setLocalRouteCorrect(localCorrect);
      setEngineError("");
    publishCompletion(machine, nextEvidence, localCorrect, []);
      const correct = evaluation.correct && localCorrect;
      const groups = [
        evaluation.errors.some((error) => ["socket-boundary", "connect-boundary", "send-boundary"].includes(error))
          ? t("fd는 이 프로세스 안에서만 쓰는 번호이고, connect는 handshake가 끝나면, send는 내 쪽 queue에 넣으면 돌아옵니다.", "An fd is local to the process; connect returns after the handshake, and send returns once the bytes are in the local queue.")
          : "",
        !localCorrect || evaluation.errors.some((error) => ["route-prefix", "next-hop", "arp-target", "ethernet-destination", "ip-destination"].includes(error))
          ? t("같은 link의 host는 /24 route로 바로 가고, 원격 host는 /0 route의 gateway MAC을 쓰되 IP 목적지는 그대로입니다.", "The on-link host is reached directly through the /24 route; the remote host uses the gateway MAC from the /0 route while keeping its own IP as the destination.")
          : "",
        evaluation.errors.some((error) => ["mss", "segment-payloads", "segment-sequences"].includes(error))
          ? t("1500−IPv4 20−TCP 20=1460이고, SYN이 sequence 번호 하나를 쓰므로 데이터는 1001부터 시작합니다.", "1500 minus 20-byte IPv4 and 20-byte TCP headers gives 1460; SYN consumes one sequence number, so data begins at 1001.")
          : "",
        evaluation.errors.some((error) => ["ack-after-first", "ack-after-gap", "retransmission-trigger", "retransmit-sequence", "final-ack"].includes(error))
          ? t("빠진 구간에서 ACK가 2461에 멈추고, RTO가 지나 seq 2461을 다시 보내면 누적 ACK가 4001로 올라갑니다.", "The gap stalls ACK at 2461; RTO retransmits seq 2461 before the cumulative ACK advances to 4001.")
          : "",
      ].filter(Boolean);
      setFeedback({
        checked: true,
        correct,
        text: correct
          ? t("예측이 맞았습니다. 같은 link의 host에는 /24 route와 상대의 MAC을, 원격 host에는 /0 route의 gateway와 그 MAC을 쓰고, IP 목적지는 그대로입니다. 이제 단계를 직접 실행하세요.", "Prediction correct. The on-link host uses the /24 route and the peer's MAC; the remote host uses the /0 gateway and its MAC, and the IP destination stays the same. Now run the steps yourself.")
          : groups.join(" "),
      });
      play();
      revealFigure(stageRef.current);
    } catch {
      setEngineError(t("네트워크 예측 모델을 실행하지 못했습니다. 실습을 초기화해 다시 시작하세요.", "The network prediction model could not run. Reset the lab to start again."));
      onCompletionChange(false);
    }
  };

  const stepEvidence = exploring ? allPredicted : evidence;

  const applyTransition = (label: string, action: (current: NetworkMachine) => { machine: NetworkMachine; ok: boolean; reason: string }, moved: "deliver" | null = null) => {
    try {
      const transition = action(machine);
      setMachine(transition.machine);
      setEngineError("");
      publishCompletion(transition.machine);
      setFeedback({
        correct: transition.ok,
        text: transition.ok
          ? t(`${label}: 실행했습니다.`, `${label}: done.`)
          : t(`${label}을 실행할 수 없습니다: ${transition.reason}. 앞선 event와 현재 socket 상태를 확인하세요.`, `${label} cannot run: ${transition.reason}. Inspect the preceding event and current socket state.`),
      });
      showStep(transition.ok ? moved : null);
    } catch {
      setEngineError(t("packet 모델이 실패했습니다. 초기화하면 같은 예시로 다시 시작합니다.", "The packet model failed. Reset to start the same example again."));
      onCompletionChange(false);
    }
  };

  const resolveHost = () => applyTransition(t("hostname 해석", "Hostname resolution"), (current) => resolveNetworkHost(current, NETWORK_REMOTE_HOSTNAME));
  const createSocket = () => applyTransition(t("socket 생성", "Socket creation"), createTcpSocket);
  const connect = () => applyTransition(t("route·ARP·handshake", "Route, ARP, and handshake"), (current) => connectTcpSocket(current, NETWORK_CLIENT_SOCKET_FD, NETWORK_REMOTE_ADDRESS, NETWORK_REMOTE_PORT), "deliver");
  const accept = () => applyTransition(t("listener accept", "Listener accept"), (current) => acceptTcpConnection(current, NETWORK_SERVER_LISTENER_FD));
  const send = () => applyTransition(t("send queue 적재", "Send-queue enqueue"), (current) => sendTcpPayload(current, NETWORK_CLIENT_SOCKET_FD, NETWORK_LAB_PAYLOAD_BYTES));
  const transmitNext = () => {
    const segment = machine.segments.find((candidate) => candidate.transmissions === 0);
    if (!segment || !segmentDisposition) {
      setFeedback({ correct: false, text: t("다음 segment의 wire 결과를 전달 또는 유실로 먼저 예측하세요.", "Predict whether the next segment is delivered or dropped before transmitting it.") });
      return;
    }
    try {
      const transition = transmitTcpSegment(machine, NETWORK_CLIENT_SOCKET_FD, segment.index, segmentDisposition);
      const expected = segment.index === 1 ? "drop" : "deliver";
      const choiceCorrect = segmentDisposition === expected;
      setMachine(transition.machine);
      setSegmentDisposition("");
      setEngineError("");
      publishCompletion(transition.machine);
      showStep(transition.ok ? segmentDisposition : null);
      setFeedback({
        correct: transition.ok && choiceCorrect,
        text: !transition.ok
          ? t(`segment 전이를 실행할 수 없습니다: ${transition.reason}.`, `The segment transition cannot run: ${transition.reason}.`)
          : choiceCorrect
            ? segment.index === 1
              ? t("두 번째 segment가 유실되어 ACK는 2461에 머뭅니다. 세 번째 segment를 보내 gap 뒤의 누적 ACK를 관찰하세요.", "The second segment was dropped, so ACK remains at 2461. Send the third segment and observe the cumulative ACK behind the gap.")
              : t(`segment ${segment.index + 1}을 전달했습니다. 받는 쪽이 다음에 기다리는 바이트와 ACK가 어떻게 바뀌었는지 보세요.`, `Segment ${segment.index + 1} was delivered. Inspect how the receiver's next expected byte and ACK changed.`)
            : t("이 선택으로도 실제 모델 상태는 바뀌었지만 필수 loss 예시와 다릅니다. event trace를 읽고 실습을 초기화해 첫째·셋째는 전달, 둘째는 유실로 인과를 다시 만드세요.", "The model recorded this choice, but it differs from the required loss example. Read the event trace, reset, and run it again with the first and third segments delivered and the second dropped."),
      });
    } catch {
      setEngineError(t("segment 전송 모델이 실패했습니다. 실습을 초기화해 다시 시작하세요.", "The segment transmission model failed. Reset the lab and start again."));
      onCompletionChange(false);
    }
  };
  const fireRto = () => applyTransition("RTO", (current) => fireTcpRetransmissionTimeout(current, NETWORK_CLIENT_SOCKET_FD), "deliver");

  const inspectLayer = (layer: Layer) => {
    const currentLayers = inspectedLayersRef.current;
    const nextLayers = currentLayers.includes(layer) ? currentLayers : [...currentLayers, layer];
    inspectedLayersRef.current = nextLayers;
    setSelectedLayer(layer);
    setInspectedLayers(nextLayers);
    publishCompletion(machine, evidence, localRouteCorrect, nextLayers);
    setFeedback({ correct: true, text: t(`${layer} 층의 주소와 상태를 열었습니다. 색이 아니라 아래 field 이름과 숫자로 경계를 확인하세요.`, `Opened the ${layer} layer. Use the field names and numbers below, not color alone, to inspect it.`) });
  };

  const receiveApplication = () => {
    if (!canReceiveNetworkApplication(machine, stepEvidence)) {
      setFeedback({ correct: false, text: t("먼저 빠진 구간을 다시 보내 ACK 4001까지 받으세요. TCP의 ACK가 온 뒤에야 상대 쪽 recv를 실행할 수 있습니다.", "First recover the lost range until the ACK reaches 4001. The remote recv step becomes available only after the TCP acknowledgement.") });
      return;
    }
    try {
      const transition = receiveTcpApplication(machine, NETWORK_SERVER_ACCEPTED_FD, NETWORK_LAB_PAYLOAD_BYTES);
      setMachine(transition.machine);
      setEngineError("");
      publishCompletion(transition.machine);
      showStep(null);
      setFeedback({ correct: transition.ok, text: transition.ok ? t("상대 PID 91이 accept한 fd 5로 receive queue에서 3,000바이트를 꺼냈습니다. send의 반환, TCP의 ACK, application의 recv가 서로 다른 단계라는 것을 모델의 상태로 확인했습니다.", "Remote PID 91 read 3,000 bytes from the receive queue through accepted fd 5. The model state shows that send returning, the TCP acknowledgement, and the application's recv are separate steps.") : t(`상대 쪽 recv를 실행할 수 없습니다: ${transition.reason}.`, `Remote recv cannot run: ${transition.reason}.`) });
    } catch {
      setEngineError(t("application recv 전이를 실행하지 못했습니다. 초기화 후 다시 시작하세요.", "The application recv transition failed. Reset and start again."));
      onCompletionChange(false);
    }
  };

  const socket = machine.sockets.find((candidate) => candidate.fd === NETWORK_CLIENT_SOCKET_FD);
  const pending = machine.pendingTcpConnections.find((candidate) => candidate.listenerFd === NETWORK_SERVER_LISTENER_FD);
  const accepted = machine.acceptedSockets.find((candidate) => candidate.fd === NETWORK_SERVER_ACCEPTED_FD);
  const lastFrame = machine.frames.at(-1);
  const predictionReady = Object.values(evidence).every(Boolean) && localRouteCorrect;
  const transportReadyForRecv = canReceiveNetworkApplication(machine, stepEvidence);
  const labMastered = canMasterNetworkLab(machine, evidence);
  const eventNames: Record<string, [string, string]> = {
    resolved: ["hostname 해석", "hostname resolved"],
    "socket-created": ["socket fd 생성", "socket fd created"],
    "route-selected": ["route 선택", "route selected"],
    "arp-request": ["ARP 요청", "ARP request"],
    "arp-reply": ["ARP 응답", "ARP reply"],
    "syn-sent": ["SYN 전송", "SYN sent"],
    "syn-ack-received": ["SYN-ACK 수신", "SYN-ACK received"],
    "handshake-ack-sent": ["handshake ACK", "handshake ACK"],
    "socket-established": ["socket 연결", "socket established"],
    "connection-queued-for-accept": ["accept queue 대기", "queued for accept"],
    "accepted-socket-created": ["accepted socket 생성", "accepted socket created"],
    "send-enqueued": ["send queue 적재", "send enqueued"],
    "segment-sent": ["segment 전송", "segment sent"],
    "segment-dropped": ["segment 유실", "segment dropped"],
    "ack-received": ["누적 ACK", "cumulative ACK"],
    "retransmission-timeout": ["재전송 timeout", "retransmission timeout"],
    "segment-retransmitted": ["segment 재전송", "segment retransmitted"],
    "application-received": ["application recv", "application recv"],
  };
  const unlocked = predictionReady || exploring;
  const canResolve = unlocked && !machine.events.some((event) => event.kind === "resolved");
  const canCreateSocket = machine.events.some((event) => event.kind === "resolved") && machine.sockets.length === 0;
  const canConnect = machine.sockets.length > 0 && socket?.state === "closed";
  const canAccept = socket?.state === "established" && Boolean(pending) && !accepted;
  const canSend = socket?.state === "established" && accepted?.state === "established" && machine.segments.length === 0;
  const canTransmitNext = machine.segments.length === 3 && machine.segments.some((segment) => segment.transmissions === 0);
  const canFireRto = machine.segments.length === 3
    && machine.segments.every((segment) => segment.transmissions > 0)
    && !machine.events.some((event) => event.kind === "retransmission-timeout");
  const nextStep = canResolve ? 1 : canCreateSocket ? 2 : canConnect ? 3 : canAccept ? 4 : canSend ? 5 : canTransmitNext ? 6 : canFireRto ? 9 : transportReadyForRecv ? 10 : null;
  const runWhen = (allowed: boolean, blockedKo: string, blockedEn: string, action: () => void) => {
    if (allowed) action();
    else setFeedback({ correct: false, text: t(blockedKo, blockedEn) });
  };

  const predictionFields = (
      <fieldset className="network-prediction-fieldset">
        <legend>{t("다섯 가지를 예측하세요. 그림의 동그라미와 막대를 눌러도 됩니다.", "Predict five things. You can also tap the circles and bars in the figure.")}</legend>
        <div className="network-prediction-grid">
          <ChoiceField label={t("same-link 10.0.0.42", "Same-link 10.0.0.42")} value={answers.localRoute} onValueChange={(value) => updateAnswer("localRoute", value)} options={[{ value: "direct-24-peer", label: "/24 direct · next hop 10.0.0.42 · peer MAC" }, { value: "default-gateway", label: "/0 via 10.0.0.1 · gateway MAC" }]} />
          <ChoiceField label={t("remote route · frame", "Remote route and frame")} value={answers.remoteRoute} onValueChange={(value) => updateAnswer("remoteRoute", value)} options={[{ value: "default-gateway-preserve-ip", label: "/0 via 10.0.0.1 · gateway MAC · IP dst 203.0.113.20" }, { value: "direct-server-rewrite-ip", label: "/24 direct · server MAC · IP dst 10.0.0.1" }]} />
          <ChoiceField label={t("MTU · MSS · sequence", "MTU, MSS, and sequence")} value={answers.segmentation} onValueChange={(value) => updateAnswer("segmentation", value)} options={[{ value: "mss-1460-syn-consumes-one", label: "MSS 1460 · payload 1460/1460/80 · seq 1001/2461/3921" }, { value: "mtu-1500-syn-free", label: "MSS 1486 · payload 1500/1500 · seq 1000/2460/3920" }]} />
          <ChoiceField label={t("gap · RTO · cumulative ACK", "Gap, RTO, and cumulative ACK")} value={answers.lossRecovery} onValueChange={(value) => updateAnswer("lossRecovery", value)} options={[{ value: "gap-rto-cumulative", label: "ACK 2461 → 2461 · RTO seq 2461 · final ACK 4001" }, { value: "skip-gap-new-sequence", label: "ACK 2461 → 4001 · new seq 4001 · final ACK 3921" }]} />
          <ChoiceField label={t("fd · connect · send가 끝나는 시점", "When fd, connect, and send are done")} value={answers.boundaryPath} onValueChange={(value) => updateAnswer("boundaryPath", value)} options={[{ value: "fd-handshake-queue", label: t("fd는 프로세스 안의 번호 · connect는 handshake까지 · send는 내 쪽 queue까지", "The fd is local · connect waits for the handshake · send queues locally") }, { value: "wire-dns-delivered", label: t("fd가 wire로 이동 · 이름 해석 뒤 연결 · send는 remote 처리", "The fd travels on the wire · name resolution connects · send proves remote processing") }]} />
        </div>
        <div className="ff-actions">
          <button type="button" className="button button-primary network-prediction-submit" onClick={checkPrediction}>{t("두 경로·TCP 예측 확인", "Check both paths and TCP prediction")}</button>
          {!unlocked && <button type="button" className="button button-secondary" onClick={showSteps}>{t("바로 보기", "Just show me")}</button>}
        </div>
      </fieldset>
  );

  return (
    <InteractiveLab
      kicker={t("필수 실습 · SOCKET → ROUTE → TCP → RECV", "REQUIRED LAB · SOCKET → ROUTE → TCP → RECV")}
      title={t("한 payload의 경로를 예측하고 유실을 복구하세요", "Predict one payload's path and recover its loss")}
      description={t(
        `패킷 하나는 최대 1500바이트(MTU)이고, 그중 IPv4와 TCP 헤더가 20바이트씩 씁니다. 두 host로 가는 길과 데이터 ${NETWORK_LAB_PAYLOAD_BYTES}바이트가 나뉘는 모양을 그림에서 예측한 뒤, 한 단계씩 실행하세요.`,
        `One packet holds at most 1500 bytes (MTU), of which the IPv4 and TCP headers take 20 each. Predict the paths to two hosts and how ${NETWORK_LAB_PAYLOAD_BYTES} bytes of data split in the figure, then run each step.`,
      )}
      className="network-journey-lab figure-first"
      resetAction={<button type="button" className="button button-secondary" onClick={reset}>{t("실습 초기화", "Reset lab")}</button>}
    >
      <span className="sr-only" data-interactive-ready={interactiveReady ? "true" : "false"} />
      {engineError ? <div className="network-runtime-fallback" role="alert"><strong>{t("실행 오류", "Run error")}</strong><p>{engineError}</p><button type="button" className="button button-secondary" onClick={reset}>{t("모델 다시 시작", "Restart model")}</button></div> : null}

      <div className="ff-stage" ref={stageRef}>
        <PacketJourneyFigure machine={machine} answers={answers} onAnswer={updateAnswer} revealed={unlocked || feedback?.checked === true} locked={unlocked} progress={progress} motion={motion}>
          <p className="network-live-feedback ff-verdict" data-tone={!feedback ? "idle" : feedback.correct ? "correct" : "error"} role="status" aria-live="polite">
            {feedback?.text ?? (exploring
              ? t("바로 보기: 실선이 실제 길입니다. 아래 단계를 차례로 실행해 보세요. 완료 기록은 예측을 맞혔을 때 남습니다.", "Just showing: solid lines are the real paths. Run the steps below in order. Progress is recorded once your prediction is right.")
              : t("내 컴퓨터에서 이웃 host와 서버까지 어느 길로 갈까요?", "Which way does the data go from my computer to the neighbour and to the server?"))}
          </p>
        </PacketJourneyFigure>
      </div>

      {!unlocked ? predictionFields : <>
      <p id="network-step-guidance" className="sr-only">{t("현재 순서보다 이른 단계를 실행하면 현재 feedback이 필요한 선행 상태를 설명합니다.", "Activating a step before its turn makes the live feedback explain the missing prerequisite.")}</p>
      <div className="network-action-grid" role="group" aria-label={t("네트워크 상태 전이", "Network state transitions")}>
        <button ref={firstStepRef} type="button" className={`button ${nextStep === 1 ? "button-primary" : "button-secondary"}`} data-done={machine.events.some((event) => event.kind === "resolved")} aria-disabled={!canResolve} aria-describedby="network-step-guidance" onClick={() => runWhen(canResolve, "두 route와 TCP 예측을 먼저 맞히세요.", "Correct both route and TCP predictions first.", resolveHost)}>1 · {t("고정 hostname mapping 읽기", "Read fixed hostname mapping")}</button>
        <button type="button" className={`button ${nextStep === 2 ? "button-primary" : "button-secondary"}`} data-done={machine.sockets.length > 0} aria-disabled={!canCreateSocket} aria-describedby="network-step-guidance" onClick={() => runWhen(canCreateSocket, "고정 hostname mapping을 먼저 읽으세요.", "Read the fixed hostname mapping first.", createSocket)}>2 · socket() → fd 4</button>
        <button type="button" className={`button ${nextStep === 3 ? "button-primary" : "button-secondary"}`} data-done={socket?.state === "established"} aria-disabled={!canConnect} aria-describedby="network-step-guidance" onClick={() => runWhen(canConnect, "client socket fd 4를 먼저 만드세요.", "Create client socket fd 4 first.", connect)}>3 · route · ARP · handshake → accept queue</button>
        <button type="button" className={`button ${nextStep === 4 ? "button-primary" : "button-secondary"}`} data-done={Boolean(accepted)} aria-disabled={!canAccept} aria-describedby="network-step-guidance" onClick={() => runWhen(canAccept, "handshake를 완료해 listener의 accept queue에 연결을 먼저 넣으세요.", "Complete the handshake so the connection reaches the listener's accept queue first.", accept)}>4 · accept(fd 3) → fd 5</button>
        <button type="button" className={`button ${nextStep === 5 ? "button-primary" : "button-secondary"}`} data-done={machine.segments.length > 0} aria-disabled={!canSend} aria-describedby="network-step-guidance" onClick={() => runWhen(canSend, "listener fd 3에서 accept를 실행해 connected fd 5를 먼저 만드세요.", "Run accept on listener fd 3 to create connected fd 5 first.", send)}>5 · send(3000)</button>
        
          {canTransmitNext && <ChoiceField className="network-disposition-control" label={t("다음 segment의 wire 결과", "Next segment wire result")} value={segmentDisposition} disabled={machine.segments.length !== 3 || machine.segments.every((segment) => segment.transmissions > 0)} onValueChange={setSegmentDisposition} options={[{ value: "deliver", label: t("전달", "Deliver") }, { value: "drop", label: t("유실", "Drop") }]} />}
          <button type="button" className={`button ${nextStep === 6 ? "button-primary" : "button-secondary"}`} data-done={machine.segments.length > 0 && machine.segments.every((segment) => segment.transmissions > 0)} aria-disabled={!canTransmitNext} aria-describedby="network-step-guidance" onClick={() => runWhen(canTransmitNext, "send(3000)으로 전송할 데이터를 먼저 준비하세요.", "Prepare the data with send(3000) first.", transmitNext)}>6–8 · {t("다음 segment 전송", "Transmit next segment")}</button>
          <button type="button" className={`button ${nextStep === 9 ? "button-primary" : "button-secondary"}`} data-done={machine.events.some((event) => event.kind === "retransmission-timeout")} aria-disabled={!canFireRto} aria-describedby="network-step-guidance" onClick={() => runWhen(canFireRto, "모든 조각을 한 번씩 전송한 뒤 타임아웃을 실행하세요.", "Choose the first wire result for every segment before firing the gap timeout.", fireRto)}>9 · RTO · {t("첫 gap 재전송", "Retransmit first gap")}</button>
      <button type="button" className={`button ${nextStep === 10 ? "button-primary" : "button-secondary"}`} data-done={Boolean(accepted?.applicationReceivedBytes)} aria-disabled={!transportReadyForRecv} aria-describedby="network-step-guidance" onClick={receiveApplication}>{labMastered ? t("remote recv 완료", "Remote recv complete") : !unlocked ? t("상대 쪽에서 recv 실행", "Run recv on the peer") : t("10 · accepted fd 5에서 recv 실행", "10 · Run recv on accepted fd 5")}</button>
      </div>

      <p className="network-layer-title">{t("보낸 frame을 층별로 열어 보세요 (2개 이상)", "Open the frame layer by layer (at least two)")}</p>
      <div className="network-layer-inspector">
        <div className="network-layer-tabs" role="group" aria-label={t("frame layer 검사", "Inspect frame layers")}>
          {(["socket", "tcp", "ip", "ethernet"] as const).map((layer) => <button type="button" key={layer} aria-pressed={selectedLayer === layer} className={inspectedLayers.includes(layer) ? "is-inspected" : undefined} onClick={() => inspectLayer(layer)}>{layer}</button>)}
        </div>
        <div className="network-layer-detail" role="group" aria-label={t("선택한 network layer 상세", "Selected network layer detail")}>
          {selectedLayer === "socket" ? <><span>PROCESS → KERNEL</span><strong>fd 4 → TCP socket</strong><p>{t("프로세스 안에서만 쓰는 번호 · packet에 실리지 않음", "Process-local descriptor · not an on-wire field")}</p></> : null}
          {selectedLayer === "tcp" ? <><span>TCP HEADER · BYTE STREAM</span><strong>{lastFrame ? `${lastFrame.sourcePort} → ${lastFrame.destinationPort} · seq ${lastFrame.sequenceStart}` : "49152 → 443"}</strong><p>{t("port와 sequence는 양 끝의 TCP가 주고받는 상태입니다.", "Ports and sequence numbers are end-to-end transport state.")}</p></> : null}
          {selectedLayer === "ip" ? <><span>IPV4 HEADER</span><strong>{lastFrame ? `${lastFrame.sourceIp} → ${lastFrame.destinationIp} · TTL ${lastFrame.ttl}` : "10.0.0.10 → 203.0.113.20"}</strong><p>{t("router는 TTL을 줄이지만, NAT가 없는 이 예시에서 목적지 IP는 그대로입니다.", "A router decrements the TTL, but in this no-NAT example the destination IP stays the same.")}</p></> : null}
          {selectedLayer === "ethernet" ? <><span>ETHERNET HEADER · FCS EXCLUDED</span><strong>{lastFrame ? `${lastFrame.sourceMac} → ${lastFrame.destinationMac}` : `${NETWORK_GATEWAY_MAC} next hop`}</strong><p>{lastFrame ? `${lastFrame.ethernetBytesBeforeFcs} B ${t("before FCS", "before FCS")}` : t("gateway MAC은 첫 link의 목적지입니다.", "The gateway MAC is the first-link destination.")}</p></> : null}
        </div>
      </div>
      <details className="ff-details"><summary>{t("내 예측 보기·바꾸기", "See or change my prediction")}</summary>{predictionFields}</details>
      </>}

      <details className="ff-details">
        <summary>{t("상태 숫자와 event 목록 보기", "See state values and the event list")}</summary>
        <dl className="network-topology-facts">
          <div><dt>ETHERNET dst</dt><dd>{lastFrame?.destinationMac ?? socket?.nextHopMac ?? "—"}</dd></div>
          <div><dt>IPv4 dst</dt><dd>{lastFrame?.destinationIp ?? NETWORK_REMOTE_ADDRESS}</dd></div>
          <div><dt>{t("이름과 MTU", "Name and MTU")}</dt><dd>{NETWORK_REMOTE_HOSTNAME} · MTU 1500</dd></div>
        </dl>
      <section className="network-state-grid" aria-label={t("socket, route와 TCP 상태", "Socket, route, and TCP state")}>
        <article><span>CLIENT PID 73</span><strong>fd 3 {t("regular file", "regular file")} → buffer → fd 4 socket</strong><p>{t("fd 번호는 이 프로세스 안에서만 의미가 있습니다.", "Fd numbers have meaning only inside this process.")}</p></article>
        <article><span>KERNEL SOCKET</span><strong>{socket?.state ?? "closed"}</strong><p>{socket?.localAddress ?? "—"}:{socket?.localPort ?? "—"} → {socket?.remoteAddress ?? "—"}:{socket?.remotePort ?? "—"}</p></article>
        <article><span>ROUTE · NEIGHBOR</span><strong>{socket?.nextHop ?? "—"}</strong><p>{socket?.interfaceId ?? "—"} · {socket?.nextHopMac ?? "—"}</p></article>
        <article><span>TCP BYTE STATE</span><strong>snd_una {socket?.sendUnacknowledged ?? 1000} · snd_nxt {socket?.sendNext ?? 1000}</strong><p>receiver next {socket?.receiverNextExpected ?? 1001}</p></article>
        <article><span>SERVER PID 91</span><strong>{machine.listeners[0] ? `listener fd ${machine.listeners[0].fd} · ${machine.listeners[0].state.toUpperCase()}` : t("listener 없음", "no listener")}</strong><p>{accepted ? `accepted fd ${accepted.fd} · ${accepted.state.toUpperCase()}` : pending ? `${t("accept queue", "accept queue")} 1 · ${t("fd 미할당", "fd not assigned")}` : t("accept queue 대기", "waiting for accept queue")}</p></article>
        <article><span>APPLICATION DELIVERY</span><strong>{accepted?.applicationReceivedBytes ? `recv(fd ${accepted.fd}) → ${accepted.applicationReceivedBytes} B` : `${t("receive queue", "receive queue")} ${accepted?.receiveQueueBytes ?? 0} B`}</strong><p>{t("TCP ACK만으로는 application이 바이트를 받았는지도, 처리했는지도 알 수 없습니다.", "A TCP ACK alone proves neither that the application received the bytes nor that it processed them.")}</p></article>
      </section>
      {lastFrame && <figure className="packet-wrap">
        <figcaption>{t("최근 프레임 · 캡슐화 순서", "Last frame · encapsulation")}</figcaption>
        <div data-lit={selectedLayer === "ethernet"}>Ethernet · {lastFrame.destinationMac}
          <div data-lit={selectedLayer === "ip"}>IPv4 · {lastFrame.destinationIp}
            <div data-lit={selectedLayer === "tcp"}>TCP · {lastFrame.destinationPort} · seq {lastFrame.sequenceStart}</div>
          </div>
        </div>
      </figure>}
      <section className="network-event-trace" aria-label={t("텍스트 네트워크 event trace", "Text network event trace")}>
        <strong>{t("텍스트 event trace", "TEXT EVENT TRACE")}</strong>
        {machine.events.length === 0 ? <p>{t("예측 뒤 첫 단계를 실행하세요. 이 목록은 시각 상태와 같은 정보를 문자로 제공합니다.", "Run the first step after prediction. This list provides the same information as the visual state in text.")}</p> : <ol>{machine.events.map((event) => <li key={event.order}><span>{String(event.order).padStart(2, "0")}</span><strong>{t(...(eventNames[event.kind] ?? [event.kind, event.kind]))}</strong><code>{[event.address, event.nextHop, event.mac, event.sequenceStart, event.acknowledgement, event.payloadBytes].filter((value) => value !== undefined).join(" · ")}</code></li>)}</ol>}
      </section>
      </details>

      <div className="network-evidence" role="group" aria-label={t("필수 실습 진행", "Required lab progress")}>
        <span className={localRouteCorrect ? "is-complete" : undefined}>{localRouteCorrect ? "✓" : "○"} {t("같은 link route 예측", "On-link route prediction")}</span>
        <span className={Object.values(evidence).every(Boolean) ? "is-complete" : undefined}>{Object.values(evidence).every(Boolean) ? "✓" : "○"} {t("원격 path·TCP 예측", "Remote path and TCP prediction")}</span>
        <span className={transportReadyForRecv || labMastered ? "is-complete" : undefined}>{transportReadyForRecv || labMastered ? "✓" : "○"} {t("유실 후 수신 상태 확인", "Check reception after packet loss")}</span>
        <span className={inspectedLayers.length >= 2 ? "is-complete" : undefined}>{inspectedLayers.length >= 2 ? "✓" : "○"} {t("서로 다른 layer 2개 검사", "Inspect two distinct layers")}</span>
        <span className={labMastered ? "is-complete" : undefined}>{labMastered ? "✓" : "○"} {t("remote application recv", "Remote application recv")}</span>
      </div>
      {labMastered && inspectedLayers.length >= 2 ? <p className="network-lab-mastered" role="status">{t("필수 실습 완료 — fd에서 gateway frame, 빠진 TCP 구간 복구, 상대 쪽 recv까지 순서대로 확인했습니다.", "Required lab complete — you followed the steps from the fd through the gateway frame and TCP gap recovery to the remote recv.")}</p> : null}
      <noscript><p>{t("JavaScript 없이도 위의 packet 설명은 읽을 수 있습니다. JavaScript를 켜면 각 단계를 직접 해 볼 수 있습니다.", "The packet explanation above stays readable without JavaScript. Turn it on to run each step yourself.")}</p></noscript>
    </InteractiveLab>
  );
}
