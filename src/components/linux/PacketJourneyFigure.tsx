import { useId, type ReactNode } from "react";
import {
  NETWORK_CLIENT_ADDRESS, NETWORK_CLIENT_ISN, NETWORK_EPHEMERAL_PORT, NETWORK_GATEWAY_ADDRESS, NETWORK_GATEWAY_MAC,
  NETWORK_LAB_PAYLOAD_BYTES, NETWORK_REMOTE_ADDRESS, NETWORK_REMOTE_PORT, type NetworkMachine,
} from "../../features/linux-runtime/networking-from-a-packet";
import { buildNetworkPacketVisualState, type NetworkPacketVisualSegment, type NetworkPacketVisualSegmentStatus } from "../../features/linux-runtime/network-packet-visual";
import { useFigureWidth } from "../../features/learning/useFigureWidth";
import { useLocale } from "../../features/localization/localization";
import "./packet-journey.css";

export type PacketAnswers = { boundaryPath: string; localRoute: string; remoteRoute: string; segmentation: string; lossRecovery: string };
type Box = { x: number; y: number; w: number; h: number };
const FIRST_BYTE = NETWORK_CLIENT_ISN + 1;
const splits = [
  { value: "mss-1460-syn-consumes-one", from: FIRST_BYTE, sizes: [1460, 1460, 80] },
  { value: "mtu-1500-syn-free", from: NETWORK_CLIENT_ISN, sizes: [1500, 1500] },
] as const;
const acks = [{ value: "gap-rto-cumulative", ack: 2461 }, { value: "skip-gap-new-sequence", ack: 4001 }] as const;

/** The route, the wire and the byte stream in one drawing. Guesses are dashed; what the model did is solid. */
export function PacketJourneyFigure({ machine, answers, onAnswer, revealed, locked, progress, motion, children }: {
  machine: NetworkMachine;
  answers: PacketAnswers;
  onAnswer: (key: keyof PacketAnswers, value: string) => void;
  revealed: boolean;
  /** Once the steps are open, choices change only through the prediction form. */
  locked: boolean;
  progress: number;
  motion: "deliver" | "drop" | null;
  children: ReactNode;
}) {
  const { locale } = useLocale();
  const t = (ko: string, en: string) => locale === "ko" ? ko : en;
  const id = useId();
  const { ref, width } = useFigureWidth(760);
  const visual = buildNetworkPacketVisualState(machine);
  const latestAck = visual.transport.latestAcknowledgement;
  const duplicateAck = visual.transport.acknowledgements.some((ack) => ack.duplicate);
  const narrow = width < 640;
  const half = (width - 38) / 2;
  const client: Box = narrow ? { x: 14, y: 34, w: half, h: 92 } : { x: 20, y: 44, w: Math.max(170, width * 0.21), h: 124 };
  const peer: Box = narrow ? { x: 24 + half, y: 34, w: half, h: 56 } : { x: width * 0.42, y: 38, w: Math.max(150, width * 0.19), h: 56 };
  const router: Box = narrow ? { x: 44, y: 184, w: 150, h: 56 } : { x: width * 0.42, y: 150, w: Math.max(150, width * 0.19), h: 68 };
  const server: Box = narrow ? { x: 14, y: 290, w: width - 28, h: 98 } : { x: width * 0.7, y: 64, w: width * 0.3 - 14, h: 140 };
  const zone: Box = narrow ? { x: 6, y: 6, w: width - 12, h: 244 } : { x: 8, y: 8, w: peer.x + peer.w + 8, h: 236 };
  const streamTop = narrow ? 398 : 276;
  const height = streamTop + (narrow ? 178 : 154);
  const mid = (box: Box) => [box.x + box.w / 2, box.y + box.h / 2] as const;

  const toRouter = narrow ? `M110 ${client.y + client.h}V${router.y}` : `M${client.x + client.w} ${client.y + 104}C${client.x + client.w + 60} ${client.y + 104} ${router.x - 60} ${mid(router)[1]} ${router.x} ${mid(router)[1]}`;
  const peerDrop = width - 34;
  const routes = {
    direct: { d: narrow ? `M${client.x + client.w} 62H${peer.x}` : `M${client.x + client.w} ${mid(peer)[1]}H${peer.x}`, dot: narrow ? [width / 2, 62] : [(client.x + client.w + peer.x) / 2, mid(peer)[1]], key: "localRoute", value: "direct-24-peer" },
    viaRouter: { d: narrow ? `M${router.x + router.w} ${mid(router)[1]}H${peerDrop}V${peer.y + peer.h}` : `M${mid(router)[0]} ${router.y}V${peer.y + peer.h}`, dot: narrow ? [peerDrop, 146] : [mid(router)[0], (router.y + peer.y + peer.h) / 2], key: "localRoute", value: "default-gateway" },
    onward: { d: narrow ? `M110 ${router.y + router.h}V${server.y}` : `M${router.x + router.w} ${mid(router)[1]}H${server.x}`, dot: narrow ? [110, 266] : [(router.x + router.w + server.x) / 2, mid(router)[1]], key: "remoteRoute", value: "default-gateway-preserve-ip" },
    around: { d: narrow ? `M26 ${client.y + client.h}V${server.y}` : `M50 ${client.y + client.h}V246Q50 258 62 258H${mid(server)[0] - 12}Q${mid(server)[0]} 258 ${mid(server)[0]} 246V${server.y + server.h}`, dot: narrow ? [26, 266] : [mid(router)[0], 258], key: "remoteRoute", value: "direct-server-rewrite-ip" },
  } as const;
  const picked = (route: keyof typeof routes) => answers[routes[route].key] === routes[route].value;
  const routerGuessed = picked("viaRouter") || picked("onward");

  const shortMac = narrow && width < 345;
  const gatewayMac = shortMac ? `…${NETWORK_GATEWAY_MAC.slice(-6)}` : NETWORK_GATEWAY_MAC;
  const envelope = revealed || visual.route.selected || picked("onward")
    ? [`MAC → ${gatewayMac}`, `IP → ${NETWORK_REMOTE_ADDRESS}`]
    : picked("around") ? [t("MAC → 서버", "MAC → server"), `IP → ${NETWORK_GATEWAY_ADDRESS}`] : ["MAC → ?", "IP → ?"];

  const clientEndpoint = `${visual.client.localAddress ?? NETWORK_CLIENT_ADDRESS}:${visual.client.localPort ?? NETWORK_EPHEMERAL_PORT}`;
  const waiting = visual.segments.filter((segment) => segment.sequenceEnd > visual.transport.sendUnacknowledged).reduce((sum, segment) => sum + segment.payloadBytes, 0);
  const clientLines = [
    visual.client.fd === null ? t("socket 없음", "no socket yet") : `fd ${visual.client.fd} · ${visual.client.state.toUpperCase()}`,
    clientEndpoint,
    `send queue ${waiting} B`,
  ];
  const serverLines = [
    visual.server.acceptedFd !== null
      ? `accepted fd ${visual.server.acceptedFd} · ESTABLISHED`
      : visual.server.acceptQueueDepth > 0
        ? `accept queue ${visual.server.acceptQueueDepth} · ${t("fd 미할당", "fd not assigned")}`
        : `listener fd ${visual.server.listenerFd ?? 3} · ${visual.server.listenerState.toUpperCase()}`,
    visual.server.applicationReceivedBytes
      ? `recv(fd ${visual.server.acceptedFd ?? 5}) → ${visual.server.applicationReceivedBytes} B`
      : `receive queue ${visual.server.receiveQueueBytes} B`,
    `APPLICATION · ${visual.server.applicationReceivedBytes} B`,
  ];

  const start = narrow ? [110, client.y + client.h] : [client.x + client.w, client.y + 104];
  const end = narrow ? [110, server.y] : [server.x, mid(router)[1]];
  const reached = motion === "drop" ? Math.min(progress, 0.8) : progress;
  const middle = narrow ? [110, mid(router)[1]] : mid(router);
  const [from, to, part] = reached < 0.5 ? [start, middle, reached * 2] : [middle, end, reached * 2 - 1];
  const packet = [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];
  const showPacket = motion === "drop" || (motion === "deliver" && progress < 1);

  const streamX = (sequence: number) => 14 + (sequence - NETWORK_CLIENT_ISN) / (NETWORK_LAB_PAYLOAD_BYTES + 1) * (width - 28);
  const pillWidth = narrow ? 92 : 104;
  const pillY = streamTop + (narrow ? 138 : 116);
  const pillX = (ack: number) => Math.min(width - 14 - pillWidth, Math.max(14, streamX(ack) - pillWidth / 2));
  const statusName: Record<NetworkPacketVisualSegmentStatus, string> = {
    queued: t("대기", "queued"), sent: t("보냄", "sent"), buffered: t("보관", "held"), dropped: t("유실", "lost"),
    acknowledged: t("받음", "received"), recovered: t("다시 보냄", "resent"),
  };

  const currentState = (() => {
    const ack = latestAck ?? visual.transport.sendUnacknowledged;
    switch (visual.phase) {
      case "idle": return t("client 쪽은 아직 아무것도 하지 않았습니다. 상대 server의 listener fd 3만 LISTEN 상태입니다.", "The client has not done anything yet. Only listener fd 3 on the server is in LISTEN.");
      case "resolved": return t(`고정된 resolver가 ${NETWORK_REMOTE_ADDRESS}를 돌려주었습니다. socket과 packet은 아직 없습니다.`, `The fixed resolver returned ${NETWORK_REMOTE_ADDRESS}. There is no socket or packet yet.`);
      case "socket-created": return t(`PID 73에 socket을 가리키는 fd ${visual.client.fd ?? 4}가 생겼습니다. fd 번호는 이 프로세스 안에서만 쓰이고 network로 나가지 않습니다.`, `PID 73 now has socket fd ${visual.client.fd ?? 4}. The fd number is local to the process and never goes on the wire.`);
      case "connected": return t("TCP handshake는 끝났지만, application이 recv로 받는 것은 아직 다른 단계입니다.", "The TCP handshake is done, but the application receiving data with recv is a separate step.");
      case "accept-queued": return t(`handshake가 끝난 연결이 listener fd ${visual.server.listenerFd ?? 3}의 accept queue에서 기다립니다.`, `The handshake completed and the connection is waiting in listener fd ${visual.server.listenerFd ?? 3}'s accept queue.`);
      case "accepted": return t(`상대 PID 91이 accept해 fd ${visual.server.acceptedFd ?? 5}가 생겼습니다. 보낼 데이터는 아직 send queue에 없습니다.`, `Server PID 91 accepted the connection as fd ${visual.server.acceptedFd ?? 5}. No data is in the send queue yet.`);
      case "queued": return t("send(3000)이 TCP 구간 셋을 내 쪽 queue에 넣었습니다. network로 전달됐는지는 아직 모릅니다.", "send(3000) put three TCP ranges in the local queue. Nothing shows yet that they reached the other side.");
      case "transmitting": return t(`빠짐없이 받은 데까지 누적 ACK ${ack}가 돌아왔습니다.`, `Cumulative ACK ${ack} came back for everything received without gaps.`);
      case "gap": return duplicateAck
        ? t(`두 번째 구간이 빠져 세 번째 구간은 순서가 맞을 때까지 buffer에 있습니다. 중복 ACK ${ack}가 빠진 곳을 가리킵니다.`, `The second range is missing, so the third is buffered out of order. Duplicate ACK ${ack} points to the gap.`)
        : t(`두 번째 구간을 잃었습니다. 누적 ACK ${ack}는 처음 빠진 곳에서 멈춥니다.`, `The second range was dropped. Cumulative ACK ${ack} stops at the first gap.`);
      case "recovered": return t(`RTO가 지나 [${visual.transport.timeoutSequence ?? 2461}, 3921)을 다시 보냈고, 누적 ACK ${latestAck ?? 4001}가 byte stream 전체를 확인했습니다.`, `After the RTO, [${visual.transport.timeoutSequence ?? 2461}, 3921) was retransmitted, and cumulative ACK ${latestAck ?? 4001} confirmed the whole byte stream.`);
      case "received": return t(`recv(fd ${visual.server.acceptedFd ?? 5})가 kernel의 queue에서 ${visual.server.applicationReceivedBytes} B를 application으로 가져왔습니다.`, `recv(fd ${visual.server.acceptedFd ?? 5}) moved ${visual.server.applicationReceivedBytes} B from the kernel queue to the application.`);
      case "reset": return t("route와 neighbor는 찾았지만 받아 줄 listener가 없어 RST가 돌아왔습니다.", "The route and neighbor resolved, but nothing was listening on that port, so the client got RST.");
    }
  })();
  const segmentState = (segment: NetworkPacketVisualSegment) => {
    const ack = latestAck ?? visual.transport.sendUnacknowledged;
    switch (segment.status) {
      case "queued": return t("send queue에서 대기", "Waiting in send queue");
      case "sent": return t("보냄", "Sent");
      case "buffered": return t(`순서 맞추려 buffer에 둠 · 중복 ACK ${latestAck ?? 2461}`, `Buffered out of order · duplicate ACK ${latestAck ?? 2461}`);
      case "dropped": return t(`처음 보낸 것을 잃음 · ACK는 ${ack}에서 멈춤`, `First send lost · ACK stuck at ${ack}`);
      case "acknowledged": return t("전달됨 · 누적 ACK로 확인", "Delivered · covered by cumulative ACK");
      case "recovered": return t("처음 보낸 것을 잃음 · RTO 뒤 재전송 · ACK로 확인", "First send lost · retransmitted after RTO · acknowledged");
    }
  };
  const lines = (box: Box, first: number, step: number, values: string[]) => values.map((value, index) => (
    <text key={value} className={index === 0 && !narrow ? "network-topology-title" : "network-topology-value"} x={box.x + 12} y={box.y + first + index * step}>{value}</text>
  ));

  return <figure className="network-packet-visualization" data-testid="network-packet-visualization" data-network-phase={visual.phase}>
    <svg ref={ref} className="network-packet-topology" viewBox={`0 0 ${width} ${height}`} height={height} role="img" aria-labelledby={`${id}-title ${id}-desc`}>
      <title id={`${id}-title`}>{t("패킷 경로 토폴로지", "Packet path topology")}</title>
      <desc id={`${id}-desc`}>{currentState} {revealed
        ? t(`같은 링크의 10.0.0.42에는 바로 갑니다. 원격 서버로 가는 frame의 MAC 목적지는 router이고 IP 목적지는 끝까지 ${NETWORK_REMOTE_ADDRESS}입니다.`, `The on-link host 10.0.0.42 is reached directly. A frame for the remote server is addressed to the router's MAC while the IP destination stays ${NETWORK_REMOTE_ADDRESS}.`)
        : t("아래 버튼이나 그림의 동그라미로 길, 조각, ACK를 예측하세요.", "Predict the paths, pieces, and ACK with the buttons below or the circles in the figure.")}</desc>

      <rect className="packet-zone" x={zone.x} y={zone.y} width={zone.w} height={zone.h} rx="14" />
      <text className="packet-zone-name" x={zone.x + 12} y={zone.y + 20}>{t("같은 링크", "Same link")} 10.0.0.0/24</text>

      <path className="packet-path" d={toRouter} />
      {(Object.keys(routes) as (keyof typeof routes)[]).map((name) => (!locked || name === "direct" || name === "onward") && <path key={name} className="packet-path" d={routes[name].d} />)}
      {revealed && <>
        <path className="packet-actual is-local" d={routes.direct.d} />
        <path className="packet-actual" d={toRouter} /><path className="packet-actual" d={routes.onward.d} />
      </>}
      {routerGuessed && !(revealed && !picked("viaRouter")) && <path className="packet-guess" d={toRouter} />}
      {(Object.keys(routes) as (keyof typeof routes)[]).map((name) => picked(name) && <path key={name} className="packet-guess" d={routes[name].d} />)}

      <g className="network-topology-node" data-live={visual.client.fd !== null}>
        <rect x={client.x} y={client.y} width={client.w} height={client.h} rx="10" />
        <text className="network-topology-kicker" x={client.x + 12} y={client.y + (narrow ? 20 : 26)}>{t("내 컴퓨터", "My computer")} · PID 73</text>
        {lines(client, narrow ? 41 : 52, narrow ? 19 : 23, clientLines)}
      </g>
      <g className="network-topology-node">
        <rect x={peer.x} y={peer.y} width={peer.w} height={peer.h} rx="10" />
        <text className="network-topology-kicker" x={peer.x + 12} y={peer.y + 23}>{t("이웃 host", "Neighbour host")}</text>
        <text className="network-topology-title" x={peer.x + 12} y={peer.y + 44}>10.0.0.42</text>
      </g>
      <g className="network-topology-node" data-live={visual.route.selected}>
        <rect x={router.x} y={router.y} width={router.w} height={router.h} rx="10" />
        <text className="network-topology-kicker" x={router.x + 12} y={router.y + (narrow ? 23 : 28)}>{t("router(gateway)", "Router (gateway)")}</text>
        <text className="network-topology-title" x={router.x + 12} y={router.y + (narrow ? 44 : 51)}>{NETWORK_GATEWAY_ADDRESS}</text>
      </g>
      <g className="network-topology-node" data-live={visual.client.state === "established"}>
        <rect x={server.x} y={server.y} width={server.w} height={server.h} rx="10" />
        <text className="network-topology-kicker" x={narrow ? server.x + server.w - 12 : server.x + 12} y={server.y + (narrow ? 22 : 26)} textAnchor={narrow ? "end" : "start"}>{t("서버", "Server")} · PID 91</text>
        <text className="network-topology-title" x={server.x + 12} y={server.y + (narrow ? 22 : 50)}>{NETWORK_REMOTE_ADDRESS}:{NETWORK_REMOTE_PORT}</text>
        {serverLines.map((line, index) => <text key={line} className="network-topology-value" x={server.x + 12} y={server.y + (narrow ? 44 + index * 19 : 76 + index * 22)}>{line}</text>)}
      </g>
      {envelope.map((line, index) => <text key={line} className="network-topology-edge-label" data-known={!line.endsWith("?")} x={narrow ? 122 : router.x - 12} y={(narrow ? 148 : 206) + index * 19} textAnchor={narrow ? "start" : "end"}>{line}</text>)}

      {(Object.keys(routes) as (keyof typeof routes)[]).map((name) => {
        const { d, dot, key, value } = routes[name];
        return <g key={name} className="packet-choice" data-spot={`${key}:${value}`} data-picked={picked(name)} data-done={locked} onPointerUp={locked ? undefined : () => onAnswer(key, value)}>
          {!locked && <path className="ff-hit" d={d} />}
          {!locked && <circle cx={dot[0]} cy={dot[1]} r="10" />}
          {!locked && picked(name) && <circle className="packet-choice-mark" cx={dot[0]} cy={dot[1]} r="4.5" />}
        </g>;
      })}
      {showPacket && (motion === "drop" && progress >= 0.8
        ? <g className="packet-lost" transform={`translate(${packet[0]} ${packet[1]})`}><circle r="13" /><path d="M-6 -6l12 12m0 -12l-12 12" /></g>
        : <circle className="packet-dot" data-packet-marker="true" cx={packet[0]} cy={packet[1]} r="9" />)}

      <line className="packet-rule" x1="0" x2={width} y1={streamTop - 2} y2={streamTop - 2} />
      {visual.segments.length === 0 ? <>
        <text className="packet-question" x="14" y={streamTop + 21}>{t("보낼 데이터 3,000 B는 어떻게 나뉠까요?", "How is the 3,000 B of data split?")}</text>
        {splits.map((split, row) => {
          const y = streamTop + 32 + row * 40;
          const chosen = answers.segmentation === split.value, actual = revealed && row === 0;
          return <g key={split.value} className="packet-split ff-zone" data-spot={`segmentation:${split.value}`} data-picked={chosen} data-actual={actual} onPointerUp={locked ? undefined : () => onAnswer("segmentation", split.value)}>
            {split.sizes.map((size, index) => {
              const sequence = split.from + split.sizes.slice(0, index).reduce((sum, value) => sum + value, 0);
              const x = streamX(sequence) + 1, w = streamX(sequence + size) - streamX(sequence) - 2;
              return <g key={sequence}><rect x={x} y={y} width={w} height="32" rx="5" />
                <text x={x + w / 2} y={y + 21} textAnchor="middle">{w < 16 ? "" : w < 40 ? size : narrow ? `${sequence} · ${size}` : `seq ${sequence} · ${size} B`}</text></g>;
            })}
          </g>;
        })}
        <text className="packet-question" x="14" y={narrow ? streamTop + 127 : pillY + 20}>{t("두 번째 조각을 잃으면 ACK는?", "If piece 2 is lost, which ACK?")}</text>
        {acks.map(({ value, ack }, index) => <g key={value} className="packet-split packet-pill ff-zone" data-spot={`lossRecovery:${value}`} data-picked={answers.lossRecovery === value} data-actual={revealed && index === 0} onPointerUp={locked ? undefined : () => onAnswer("lossRecovery", value)}>
          <rect x={pillX(ack)} y={pillY} width={pillWidth} height="30" rx="15" />
          <text x={pillX(ack) + pillWidth / 2} y={pillY + 20} textAnchor="middle">ACK {ack}</text>
        </g>)}
      </> : <>
        <text className="packet-question" x="14" y={streamTop + 21}>{t("보낸 데이터", "Data sent")}</text>
        <text className="packet-next" x={width - 14} y={streamTop + 21} textAnchor="end">receiver next {visual.transport.receiverNextExpected}</text>
        {visual.segments.map((segment) => {
          const x = streamX(segment.sequenceStart) + 1, w = streamX(segment.sequenceEnd) - streamX(segment.sequenceStart) - 2;
          return <g key={segment.index} className="packet-segment" data-status={segment.status}>
            <rect x={x} y={streamTop + 32} width={w} height="44" rx="5" />
            {w > 70 && <><text x={x + w / 2} y={streamTop + 51} textAnchor="middle">{segment.payloadBytes} B</text>
              <text x={x + w / 2} y={streamTop + 68} textAnchor="middle">{statusName[segment.status]}</text></>}
          </g>;
        })}
        {[1001, 2461, 4001].filter((tick) => tick !== latestAck).map((tick) => <text key={tick} className="packet-tick" x={streamX(tick)} y={streamTop + 93} textAnchor={tick === 1001 ? "start" : tick === 4001 ? "end" : "middle"}>{tick}</text>)}
        {latestAck !== null && <g className="packet-ack" data-duplicate={duplicateAck && visual.phase === "gap"}>
          <path d={`M${streamX(latestAck)} ${pillY}V${streamTop + 80}m-6 8l6 -8l6 8`} />
          <rect x={pillX(latestAck) - 8} y={pillY} width={pillWidth + 16} height="30" rx="15" />
          <text x={pillX(latestAck) + pillWidth / 2} y={pillY + 20} textAnchor="middle">{duplicateAck && visual.phase === "gap" ? t("중복 ", "DUP ") : ""}ACK {latestAck}</text>
        </g>}
      </>}
    </svg>

    <ol className="packet-segments" aria-label={t("TCP ACK 타임라인", "TCP ACK timeline")}>
      {visual.segments.length === 0
        ? <li className="is-empty"><strong>[1001, 4001) · 3000 B</strong><span>{t("아직 보낸 segment 없음 · send queue도 비어 있음", "No segments yet · send queue is empty")}</span></li>
        : visual.segments.map((segment) => <li key={segment.index} data-segment-index={segment.index + 1} data-segment-state={segment.status}>
          <strong>{segment.index + 1}. [{segment.sequenceStart}, {segment.sequenceEnd}) · {segment.payloadBytes} B</strong>
          <span>{segmentState(segment)} · tx {segment.transmissions}</span>
        </li>)}
    </ol>
    <figcaption>
      {children}
      {visual.phase !== "idle" && <p className="network-packet-current-state">{currentState}</p>}
    </figcaption>
  </figure>;
}
