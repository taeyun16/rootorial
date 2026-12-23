import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  INFRASTRUCTURE_CURRICULUM_SLUG,
  infrastructureChaptersEn,
  infrastructureChaptersKo,
} from "../../data/curriculum";
import { canCompleteNetworkNamespacesChapter } from "../../features/infrastructure/network-namespaces";
import { useLocale } from "../../features/localization/localization";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { NetworkNamespaceIncidentLab } from "./NetworkNamespaceIncidentLab";
import { NetworkNamespaceOwnershipStory } from "./NetworkNamespaceOwnershipStory";
import { NetworkNamespaceTopologyLab } from "./NetworkNamespaceTopologyLab";
import { NetworkNamespacesConceptCheck } from "./NetworkNamespacesConceptCheck";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "network-view", label: "namespace별 network view" },
    { id: "localhost", label: "localhost의 범위" },
    { id: "ownership", label: "process, interface, socket 소유권" },
    { id: "evidence", label: "관측 위치가 포함된 증거" },
    { id: "namespace-topology-lab", label: "필수 경계 토폴로지 lab" },
    { id: "incidents", label: "격리 사례 진단" },
    { id: "real-linux", label: "선택 iproute2 관찰" },
    { id: "transfer", label: "veth, bridge, routing으로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "network-view", label: "A network view per namespace" },
    { id: "localhost", label: "The scope of localhost" },
    { id: "ownership", label: "Process, interface, and socket ownership" },
    { id: "evidence", label: "Evidence with an observation scope" },
    { id: "namespace-topology-lab", label: "Required boundary topology lab" },
    { id: "incidents", label: "Diagnose isolation incidents" },
    { id: "real-linux", label: "Optional iproute2 observation" },
    { id: "transfer", label: "Transfer to veth, bridges, and routing" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function NetworkNamespacesChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? infrastructureChaptersKo : infrastructureChaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "network-namespaces-and-boundaries");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [topologyLabComplete, setTopologyLabComplete] = useState(false);
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteNetworkNamespacesChapter({
    topologyLabComplete,
    incidentsComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell infrastructure-chapter-shell network-namespaces-chapter-shell">
      <header className="chapter-topbar">
        <Link
          className="wordmark"
          to="/"
          search={isKo ? {} : { lang: "en" }}
          aria-label={t("Rootorial 홈", "Rootorial home")}
        >
          <RootorialMark className="wordmark-mark" />
          <span className="wordmark-name">Rootorial</span>
        </Link>
        <div className="chapter-header-actions">
          <span className="chapter-runtime-status">
            <span className="status-dot" aria-hidden="true" /> {chapter.runtime}
          </span>
          <div className="chapter-progress-label">
            <span>CHAPTER {String(chapterNumber).padStart(2, "0")}</span>
            <div className="mini-progress">
              <span style={{ width: `${(chapterNumber / chapters.length) * 100}%` }} />
            </div>
            <span>{chapterNumber} / {chapters.length}</span>
          </div>
          <LanguageSwitcher compact />
          <AuthControls compact />
        </div>
      </header>

      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />
        <article className="lesson-article">
          <header className="lesson-hero infrastructure-lesson-hero network-namespaces-lesson-hero">
            <p className="eyebrow">
              {isKo ? "프로그램마다 다른 네트워크 환경" : "Separate networks for different programs"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">01</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">{t(
              "한 컴퓨터에서 실행 중인 두 프로그램이 같은 127.0.0.1로 접속합니다. 왜 한쪽만 성공할까요? 네트워크 네임스페이스를 나누고 각 프로그램에서 보이는 장치와 소켓을 비교합니다.",
              "Two programs on one machine connect to 127.0.0.1. Why does only one succeed? Separate the network namespaces and compare the interfaces and sockets each program can see.",
            )}</p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t(
                  "namespace별 lo 상태, process 위치와 socket table을 조작해 network view가 분리된다는 사실을 확인할 수 있다.",
                  "Change namespace-local lo state, process placement, and socket tables to show that network views are isolated.",
                )}</li>
                <li>{t(
                  "새 소켓으로 127.0.0.1에 연결할 때 어느 네트워크 네임스페이스를 사용하는지 설명할 수 있다.",
                  "Explain which network namespace a new socket uses for a connection to 127.0.0.1.",
                )}</li>
                <li>{t(
                  "process의 실행 위치, interface의 단일 소유권, socket 생성 시점의 namespace를 서로 구분할 수 있다.",
                  "Distinguish a process's execution location, an interface's single owner, and a socket's namespace at creation time.",
                )}</li>
                <li>{t(
                  "관측 명령을 실행한 namespace를 증거에 포함해 listener의 존재 또는 부재를 올바르게 입증할 수 있다.",
                  "Show whether a listener exists by recording, with the evidence, the namespace where the observation command ran.",
                )}</li>
                <li>{t(
                  "격리된 namespace 사이를 연결하려면 별도의 veth endpoint, bridge 또는 router와 양방향 route가 필요함을 예측할 수 있다.",
                  "Predict that connecting isolated namespaces requires separate veth endpoints, a bridge or router, and routes in both directions.",
                )}</li>
              </ul>
            </details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="network-view">
            <div className="margin-label">01 — ONE KERNEL, SEPARATE NETWORK VIEWS</div>
            <h2>{t(
              "namespace는 작은 VM이 아니라 kernel network object의 조회 경계입니다",
              "A namespace is a lookup boundary for kernel network objects, not a tiny VM",
            )}</h2>
            <p>{t(
              "network namespace를 만들 때 kernel image나 physical memory를 복제하지 않습니다. 같은 Linux kernel이 network device, IPv4·IPv6 stack, route, neighbor, port와 socket을 namespace별 집합으로 관리합니다. 따라서 같은 interface 이름, 같은 route prefix, 같은 127.0.0.1:8080 port도 서로 다른 namespace에 동시에 존재할 수 있습니다.",
              "Creating a network namespace does not copy the kernel image or physical memory. The same Linux kernel manages namespace-local sets of network devices, IPv4 and IPv6 stacks, routes, neighbors, ports, and sockets. The same interface name, route prefix, and 127.0.0.1:8080 port can therefore exist simultaneously in different namespaces.",
            )}</p>
            <div className="namespace-view-grid" role="group" aria-label={t("namespace마다 분리되는 network view", "Network view isolated per namespace")}>
              <article><span>HOST NETNS</span><strong>lo · eth0</strong><p>route A · neighbor A · sockets A</p></article>
              <article><span>APP NETNS</span><strong>lo · eth-app</strong><p>route B · neighbor B · sockets B</p></article>
              <article><span>{t("공유 경계", "SHARED BOUNDARY")}</span><strong>one Linux kernel</strong><p>{t("서로 다른 network object 집합", "different network-object sets")}</p></article>
            </div>
            <div className="concept-callout namespace-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념: Linux의 packet 경로", "Prerequisite: the Linux packet path")}</strong>
                <p>{t(
                  "socket fd, local과 remote endpoint, longest-prefix route, next hop의 neighbor, listener를 떠올리세요. 지금까지는 이것들이 시스템 전체에 한 벌만 있다고 보았습니다. 이 장부터는 먼저 어느 namespace에 속한 것인지를 묻습니다.",
                  "Recall socket file descriptors, local and remote endpoints, longest-prefix routes, next-hop neighbors, and listeners. Until now those objects formed one global set. From this chapter on, the first question is which namespace they belong to.",
                )}</p>
                <PreviousChapterLink />
              </div>
            </div>
          </section>

          <section className="article-section" id="localhost">
            <div className="margin-label">02 — LOOPBACK IS NAMESPACE-LOCAL</div>
            <h2>{t(
              "localhost는 host 전체에서 서비스를 찾는 전역 주소가 아닙니다",
              "Localhost is not a global service-discovery address for the host",
            )}</h2>
            <p>{t(
              "이 실습에서는 curl이 실행된 곳에서 소켓을 새로 만듭니다. 127.0.0.1:8080은 소켓이 생성된 네임스페이스의 루프백을 가리킵니다. 기존 소켓을 넘겨받은 경우는 다릅니다. host의 curl은 app namespace의 listener를 찾지 못하고, app namespace 안에서 실행한 curl만 그 listener에 도달합니다. 새로 만든 namespace는 lo가 down인 상태로 시작하므로, lo를 올리기 전에는 그 안에서 하는 loopback 연결도 실패합니다. 그래서 interface 상태도 함께 확인해야 합니다.",
              "In this lab curl creates a fresh socket where it runs. Connecting to 127.0.0.1:8080 uses loopback in the socket’s creation namespace. Inheriting a socket created elsewhere is a different case. A host curl cannot discover a listener in the app namespace; only a curl executed inside app can reach it. A new namespace also starts with lo down, so even a loopback connection inside it fails until lo is brought up. Check that state too.",
            )}</p>
            <div className="namespace-loopback-strip" role="group" aria-label={t("host와 app namespace의 loopback 비교", "Comparison of host and app namespace loopback")}>
              <span><small>HOST PROCESS</small><strong>127.0.0.1</strong><p>host lo → host sockets</p></span>
              <span aria-hidden="true">≠</span>
              <span><small>APP PROCESS</small><strong>127.0.0.1</strong><p>app lo → app sockets</p></span>
            </div>
            <details className="network-prediction-answer">
              <summary>{t(
                "예측: host와 app이 모두 127.0.0.1:8080을 listen하면 host의 curl은 어느 server에 도달할까요?",
                "Predict: if both host and app listen on 127.0.0.1:8080, which server does a host curl reach?",
              )}</summary>
              <p>{t(
                "host namespace의 server에만 도달합니다. 같은 IP와 port 문자열은 충돌하지 않습니다. 두 bind는 서로 다른 socket table에 있고, 새 소켓이 속한 namespace에서 조회합니다.",
                "It reaches only the server in the host namespace. The identical IP and port strings do not conflict: the binds live in different socket tables, and the new socket’s namespace selects the table.",
              )}</p>
            </details>
          </section>

          <section className="article-section" id="ownership">
            <div className="margin-label">03 — PROCESS · INTERFACE · SOCKET OWNERSHIP</div>
            <h2>{t(
              "이름이나 port가 아니라 생성·이동 연산이 소유 경계를 정합니다",
              "Creation and move operations establish ownership—not names or ports",
            )}</h2>
            <p>{t(
              "thread는 자신이 속한 network namespace 안에서 network syscall을 실행합니다. interface는 한 번에 한 network namespace에만 속하고, 다른 namespace로 옮기면 원래 view에서는 사라집니다. socket은 만들어질 때 thread가 있던 network namespace에 묶입니다. 그래서 host에서 listener를 먼저 만든 뒤 thread만 app namespace로 옮기면, 그 listener는 host의 socket table에 그대로 남습니다. app 안에서 listen하려면 옮긴 뒤에 socket을 새로 만들어 bind하고 listen해야 합니다.",
              "An executing thread performs network syscalls in a particular network namespace. An interface object belongs to exactly one network namespace at a time and disappears from the old view when moved. A socket is pinned to the creating thread's network namespace. If a process creates a listener on the host and only then enters app, the listener stays in the host's socket table. To listen inside app, the process must create, bind, and listen on a new socket after it has entered.",
            )}</p>
            <NetworkNamespaceOwnershipStory />
            <p>{t(
              "veth pair는 하나의 interface를 두 namespace에 복제한 것이 아니라 연결된 두 interface 객체입니다. 다음 장은 이 점을 이용해 두 endpoint를 서로 다른 namespace에 하나씩 둡니다.",
              "A veth pair is not one interface copied into two namespaces; it is two connected interface objects. The next chapter relies on this: it places one endpoint in each namespace.",
            )}</p>
          </section>

          <section className="article-section" id="evidence">
            <div className="margin-label">04 — OBSERVE FROM THE TARGET VIEW</div>
            <h2>{t(
              "명령 결과에는 무엇을 봤는지와 어디에서 봤는지가 함께 필요합니다",
              "Evidence needs both what was observed and where it was observed",
            )}</h2>
            <p>{t(
              "ip와 ss도 network namespace에 속한 process입니다. host에서 실행한 ss -lnt는 host의 listener만 보여 줄 뿐, 거기에 없다고 app에도 listener가 없는 것은 아닙니다. app을 확인하려면 명령을 app namespace 안에서 실행하고, namespace, 명령, 핵심 출력, 무엇을 확인하려 했는지를 한 묶음으로 기록합니다.",
              "ip and ss are processes that also belong to a network namespace. Running ss -lnt on the host proves only host listeners; it does not prove the absence of an app listener. To check app, run the command inside app, and record together the namespace, the command, the relevant output, and what you were checking.",
            )}</p>
            <ol className="namespace-evidence-pipeline">
              <li><span>01</span><strong>{t("관측 위치 고정", "FIX THE OBSERVATION SCOPE")}</strong><p>host / app / PID network namespace</p></li>
              <li><span>02</span><strong>{t("object별 명령", "QUERY THE OBJECT")}</strong><p>ip link · ip route · ip neigh · ss</p></li>
              <li><span>03</span><strong>{t("소유권 조건", "CHECK OWNERSHIP CONDITIONS")}</strong><p>interface once · listener in creation netns</p></li>
              <li><span>04</span><strong>{t("두 view 비교", "COMPARE BOTH VIEWS")}</strong><p>{t("host 출력만으로 app을 추론하지 않기", "do not infer app from host output")}</p></li>
            </ol>
          </section>

          <div id="namespace-topology-lab">
            <NetworkNamespaceTopologyLab onCompletionChange={setTopologyLabComplete} />
          </div>

          <section className="article-section" id="incidents">
            <div className="margin-label">06 — DEBUG ISOLATION INCIDENTS</div>
            <h2>{t(
              "연결 실패를 주소 문자열이 아니라 object 소유권과 관측 범위로 수리합니다",
              "Repair connection failures through object ownership and observation scope—not address strings",
            )}</h2>
            <p>{t(
              "별도의 사례 활동에서는 네 가지를 진단합니다. lo가 down인 경우, listener를 잘못된 namespace에서 만든 경우, wildcard bind가 그 namespace 안에서만 유효한 경우, ss를 host에서만 실행한 경우입니다. 고른 수리는 같은 모델에서 다시 실행됩니다. 같은 namespace 안의 health 확인이 되고, socket이 올바른 namespace에 있고, 관찰을 올바른 곳에서 했을 때만 통과합니다. 그럴듯해 보이는 이름만으로는 통과하지 못합니다.",
              "The separate incident activity diagnoses a down lo device, a listener created in the wrong namespace, a namespace-local wildcard bind, and ss evidence collected only on the host. A repair passes only when running the model again shows that local health works, the socket is in the right namespace, and the observation was made in the right place. A label that merely sounds right does not pass.",
            )}</p>
            <NetworkNamespaceIncidentLab onCompletionChange={setIncidentsComplete} />
          </section>

          <section className="article-section" id="real-linux">
            <div className="margin-label">07 — OPTIONAL REAL IPROUTE2 OBSERVATION</div>
            <h2>{t(
              "실제 Linux에서는 같은 명령을 host와 target namespace에서 나란히 실행합니다",
              "On real Linux, run the same query in the host and target namespace",
            )}</h2>
            <p>{t(
              "아래의 읽기 전용 명령은 이름 붙인 namespace와 필요한 권한이 있는 Linux 환경에서만 실행해 보세요. app은 예시로 든 이름입니다. 출력은 배포판, container runtime, 권한에 따라 달라집니다. shell, root 권한, 외부 network는 이 장의 완료 조건이 아닙니다. 명령이 실패해도 필요한 것은 모두 브라우저의 lab으로 할 수 있습니다.",
              "Try the read-only observations below only on Linux with a named namespace and suitable permission; app is an example name. Output varies by distribution, container runtime, and privilege. A shell, root access, and an external network are not chapter requirements. If a command fails, the lab in the browser covers everything that is required.",
            )}</p>
            <pre className="network-observation-command" aria-label={t("선택 network namespace 관찰 명령", "Optional network namespace observation commands")}>{`ip netns list
ip -br link
ip route show
ss -lnt '( sport = :8080 )'

sudo ip netns exec app ip -br link
sudo ip netns exec app ip route show
sudo ip netns exec app ip neigh show
sudo ip netns exec app ss -lnt '( sport = :8080 )'`}</pre>
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">08 — TRANSFER TO VETH · BRIDGES · ROUTING</div>
            <h2>{t(
              "namespace는 경계를 만들지만 그 경계를 건너는 path는 자동으로 만들지 않습니다",
              "A namespace creates a boundary; it does not automatically create a path across it",
            )}</h2>
            <div className="network-transfer-task">
              <strong>{t("전이 과제", "TRANSFER TASK")}</strong>
              <p>{t(
                "client와 app namespace가 각각 lo만 가진 상태에서 client가 app의 10.20.0.2:8080에 도달해야 한다고 가정하세요. 다음 장을 위해 필요한 state를 분류하세요: 두 개의 별도 veth endpoint와 소유 namespace, link up, 겹치지 않는 address/prefix, direct link용 route 또는 bridge port, router를 쓴다면 forwarding과 양방향 route, app listener. 각 단계마다 어느 namespace에서 ip link·ip route·ip neigh·ss를 실행할지도 지정하세요. localhost를 path로 사용하거나 한 endpoint를 두 namespace에 동시에 둬서는 안 됩니다.",
                "Assume client and app namespaces currently have only lo, and client must reach app at 10.20.0.2:8080. Classify the state the next chapter must add: two separate veth endpoints and their owner namespaces, links up, non-overlapping addresses and prefixes, a direct-link route or bridge ports, forwarding and routes in both directions when using a router, and the app listener. For each stage, specify the namespace where ip link, ip route, ip neigh, or ss must run. Do not use localhost as the path or place one endpoint in two namespaces at once.",
              )}</p>
            </div>
          </section>

          <section className="article-section concept-check" id="check">
            <div className="margin-label">09 — CONCEPT CHECK</div>
            <NetworkNamespacesConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="network-completion-checklist" role="status" aria-live="polite">
              <span className={topologyLabComplete ? "is-complete" : undefined}>
                {topologyLabComplete ? "✓" : "○"} {t("필수 namespace 경계 토폴로지 lab", "Required namespace-boundary topology lab")}
              </span>
              <span className={incidentsComplete ? "is-complete" : undefined}>
                {incidentsComplete ? "✓" : "○"} {t("격리 사례 진단", "Isolation incident diagnosis")}
              </span>
              <span className={conceptsMastered ? "is-complete" : undefined}>
                {conceptsMastered ? "✓" : "○"} {t("개념 확인", "Concept check")}
              </span>
            </div>
            <CompleteChapter
              steps={{ lab: topologyLabComplete, followUp: incidentsComplete, quiz: conceptsMastered }}
              curriculumSlug={INFRASTRUCTURE_CURRICULUM_SLUG}
              slug="network-namespaces-and-boundaries"
              canComplete={canComplete}
              lockedMessage={t(
                "필수 경계 토폴로지 lab, 격리 사례 진단과 다섯 개념 확인을 모두 완료하세요.",
                "Complete the required boundary topology lab, isolation incidents, and all five concept checks.",
              )}
            />
          </section>

          <CitationSection
            citations={[
              {
                title: "Operating Systems: Three Easy Pieces (OSTEP)",
                url: "https://pages.cs.wisc.edu/~remzi/OSTEP/",
              },
              {
                title: "TCP/IP Illustrated (Stevens, Fall & Stevens)",
                url: "https://www.oreilly.com/library/view/tcpip-illustrated-volume/9780132808200/",
              },
            ]}
          />

          <noscript>{t(
            "namespace 활동에는 JavaScript가 필요합니다. 위 설명, ownership 표와 iproute2 관찰 명령은 계속 읽을 수 있습니다.",
            "The namespace activities require JavaScript. The explanation, ownership table, and iproute2 observation commands remain readable.",
          )}</noscript>
        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#localhost",
      topic: ["환경마다 다른 루프백", "loopback per namespace"],
      example: ["서로 다른 네트워크 네임스페이스에 있는 두 프로그램이 각각 127.0.0.1로 요청을 보내면 각자 자기 환경의 서버를 찾습니다. 같은 주소라도 듣고 있는 서버는 다를 수 있습니다.", "Two programs in different network namespaces each send to 127.0.0.1. Each looks for a listener in its own namespace. The same address can reach different servers."],
    },
    prompt: ["blue와 green 두 네트워크 네임스페이스에서 루프백이 켜져 있습니다. 이번에는 각각 127.0.0.1:8000에 서버를 하나씩 띄웠습니다. 각 환경에서 같은 주소로 한 번씩 연결하면 몇 번 성공할까요? 다른 제한은 없습니다.", "Two network namespaces, blue and green, have loopback up. Each now runs its own server on 127.0.0.1:8000. Each tries that address once. With no other restrictions, how many connections succeed?"],
    answer: 2,
    reasons: [
      ["각 환경의 루프백은 자기 서버로 연결된다.", "Each loopback reaches its own server."],
      ["같은 포트 번호를 쓰면 한 환경에서만 연결된다.", "The same port number can work in only one namespace."],
    ],
    correct: 0,
    hint: ["포트 번호를 비교하기 전에 어느 환경의 소켓을 찾는지 보세요.", "Identify whose sockets are searched before comparing port numbers."],
    explanation: ["blue와 green에서 각각 자기 서버로 한 번씩 연결돼 총 2번입니다.", "Blue and green each connect once to their own server, giving 2 successes."],
  },
  title: ["같은 루프백 주소로 연결될까요?", "Can both clients reach the same loopback address?"],
  prompt: ["서버는 네트워크 네임스페이스 blue의 127.0.0.1:8000에서만 듣습니다. 두 환경 모두 루프백이 켜져 있습니다. 같은 주소로 연결하면 성공은 1, 실패는 0을 적으세요.", "A server listens only at 127.0.0.1:8000 in network namespace blue. Both loopback devices are up. Each client connects to that address. Enter 1 for success and 0 for failure."],
  scenarios: [
    { condition: "blue", answer: 1 },
    { condition: "green", answer: 0 },
  ],
  example: {
    question: ["서로 다른 네트워크 네임스페이스에서 동시에 127.0.0.1:9000을 쓰면 같은 소켓에 연결될까요?", "If clients in two separate network namespaces connect to 127.0.0.1:9000, do they reach the same listening socket?"],
    choices: [["같은 소켓", "Same socket"], ["각자 따로 찾음", "Separate lookups"]],
    correct: 1,
    hint: ["IP와 포트 번호가 같아도 두 환경이 같은 루프백 장치를 사용할까요?", "The address and port match. Do the two environments share a loopback device?"],
    explanation: ["각 환경은 자기 루프백에서 소켓을 찾습니다. 서버가 어느 환경에서 듣는지 먼저 확인하세요.", "Each client looks on its own loopback. Check which namespace contains the listening server."],
  },
  commonMistake: {
    values: [0, 1],
    hint: ["접속 주소는 같아도 루프백은 환경별로 분리됩니다. 서버와 같은 네임스페이스를 쓰는 클라이언트를 찾으세요.", "Loopback is separate in each environment even with the same address. Find the client sharing the server's namespace."],
  },
  hint: ["각 프로그램에서 127.0.0.1이 가리키는 환경을 먼저 확인하세요.", "Identify which namespace each client's 127.0.0.1 refers to."],
  explanation: ["blue의 클라이언트는 서버와 같은 루프백을 봅니다. green의 루프백에는 해당 포트를 듣는 서버가 없습니다.", "The blue client shares the server's loopback. No server listens on that port on green's loopback."],
} satisfies PredictionTask;
