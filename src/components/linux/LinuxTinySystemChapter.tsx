import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  LINUX_CURRICULUM_SLUG,
  linuxChaptersEn,
  linuxChaptersKo,
} from "../../data/curriculum";
import { useLocale } from "../../features/localization/localization";
import { canCompleteTinyLinuxChapter } from "../../features/linux-runtime/assemble-a-tiny-linux";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { LinuxTinySystemAssemblyLab } from "./LinuxTinySystemAssemblyLab";
import { LinuxTinySystemConceptCheck } from "./LinuxTinySystemConceptCheck";
import { LinuxTinySystemIncidentLab } from "./LinuxTinySystemIncidentLab";
import { RealLinuxTerminal } from "./RealLinuxTerminal";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "artifact-runtime", label: "만드는 파일과 실행 중 상태" },
    { id: "pid-one-order", label: "PID 1 의존성 순서" },
    { id: "service-path", label: "reportd의 전체 경로" },
    { id: "evidence", label: "단계마다 준비 확인" },
    { id: "assembly-lab", label: "필수 시스템 조립 실습" },
    { id: "incidents", label: "가동 점검 사례 진단" },
    { id: "real-linux", label: "고정 guest 관찰(선택)" },
    { id: "transfer", label: "새 service에 적용" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "artifact-runtime", label: "Artifacts and runtime" },
    { id: "pid-one-order", label: "PID 1 dependency order" },
    { id: "service-path", label: "The complete reportd path" },
    { id: "evidence", label: "Evidence at each boundary" },
    { id: "assembly-lab", label: "Required system assembly lab" },
    { id: "incidents", label: "Diagnose start-up incidents" },
    { id: "real-linux", label: "Optional fixed-guest observation" },
    { id: "transfer", label: "Transfer to a new service" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function LinuxTinySystemChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? linuxChaptersKo : linuxChaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "assemble-a-tiny-linux");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [assemblyComplete, setAssemblyComplete] = useState(false);
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteTinyLinuxChapter({
    assemblyLabComplete: assemblyComplete,
    incidentsComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell linux-chapter-shell linux-tiny-system-chapter-shell">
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
          <header className="lesson-hero linux-lesson-hero linux-tiny-system-hero">
            <p className="eyebrow">
              {isKo ? "작은 운영체제에서 서비스 시작하기" : "Starting a service on a tiny system"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">08</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">
              {isKo ? (
                <>앞선 일곱 장을 다시 외우지는 않습니다. 대신 <em>kernel image와 rootfs</em>로 부팅하면 어떤 상태가 생기는지, 그리고 PID 1이 어떤 순서로 준비해야 report 파일의 바이트가 상대 쪽 <code>recv</code>까지 가는지를 하나의 흐름으로 잇습니다.</>
              ) : (
                <>You do not need to memorize the seven earlier layers again. Instead, connect the <em>kernel image and the rootfs</em> to the runtime state they create, then put PID 1&apos;s steps in an order that lets bytes from the report file reach <code>recv</code> on the remote side.</>
              )}
            </p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("미리 만드는 kernel image·rootfs와, 실행 중에 생기는 PID, mount, route, listener를 구분할 수 있다.", "Distinguish kernel-image and rootfs build artifacts from runtime state such as PIDs, mounts, routes, and listeners.")}</li>
                <li>{t("firmware → kernel → rootfs → PID 1 → mount·network → service를 의존 순서대로 조립하고, 처음 실패한 단계를 찾을 수 있다.", "Assemble firmware → kernel → rootfs → PID 1 → mount and network → service in dependency order, and find the first stage that failed.")}</li>
                <li>{t("root가 아닌 reportd가 실행 파일을 memory에 올리고 /srv/report.txt를 읽은 뒤, listener와 accept한 fd, send를 거쳐 상대의 recv까지 가는 길을 따라갈 수 있다.", "Trace a non-root reportd process as it maps its executable, reads /srv/report.txt, listens, accepts a connection, sends, and is read by recv on the remote side.")}</li>
                <li>{t("boot log, ps, mount, credentials, ip, ss, event trace가 각각 어디까지 준비됐는지를 보여 주는지 구분할 수 있다.", "Tell how much of the system each probe shows to be ready: boot logs, ps, mounts, credentials, ip, ss, and event traces.")}</li>
                <li>{t("이미 맞는 설정과 최소 권한은 그대로 두고, 여러 층에 걸친 장애의 첫 원인만 고칠 수 있다.", "Fix only the first cause of a failure that spans several layers, keeping what already works and least privilege intact.")}</li>
              </ul>
            </details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="artifact-runtime">
            <div className="margin-label">01 — BUILD ARTIFACT ≠ RUNTIME STATE</div>
            <h2>{t("image에 넣는 것과 부팅 뒤 생기는 것을 먼저 나눕니다", "First, separate what goes into the image from what appears after boot")}</h2>
            <p>
              {t(
                "kernel config는 어떤 kernel 기능과 driver를 image에 넣을지 정합니다. 이 예시의 initramfs manifest는 /init, /bin/sh, reportd, ip 같은 userspace 프로그램과 설정·데이터 파일을 정합니다. 반면 PID, 열린 fd, mount table, interface address, route, listener는 image 안에 저장돼 있지 않습니다. 부팅할 때마다 이 파일들이 실행되면서 새로 만들어집니다.",
                "The kernel config decides which kernel features and drivers go into the image. In this example, the initramfs manifest lists userspace binaries such as /init, /bin/sh, reportd, and ip, plus config and data files. PIDs, open fds, the mount table, interface addresses, routes, and listeners are not stored in the image; they are created again on every boot as those files run.",
              )}
            </p>
            <div className="tiny-system-contract-grid" role="group" aria-label={t("만드는 파일과 실행 중 상태 비교", "Build artifacts compared with runtime state")}>
              <article>
                <span>BUILD · KERNEL</span>
                <strong>console · rootfs · procfs · eth0 driver</strong>
                <p>{t("kernel image에 넣을 기능", "Features built into the kernel image")}</p>
              </article>
              <article>
                <span>BUILD · ROOTFS</span>
                <strong>/init · reportd · /srv/report.txt</strong>
                <p>{t("부팅 전에 존재해야 할 userspace 파일", "Userspace files that must exist before boot")}</p>
              </article>
              <article>
                <span>RUNTIME · PID 1</span>
                <strong>mount · credentials · address · route</strong>
                <p>{t("init이 정해진 순서로 만드는 상태", "State that init creates, in order")}</p>
              </article>
              <article>
                <span>RUNTIME · REPORTD</span>
                <strong>PID · mapping · fd · listener · recv</strong>
                <p>{t("service를 실행하고 요청을 받으면 남는 흔적", "Traces left when the service runs and handles a request")}</p>
              </article>
            </div>
            <div className="concept-callout tiny-system-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t("부팅의 마지막 성공 표식, PID 1과 자식 process, credentials와 path search, file-backed mapping, mount, inode, regular-file fd, socket, route, listener, recv 경계를 사용합니다. 각 층의 세부 계산은 다시 풀지 않고 조립 규칙의 입력으로 재사용합니다.", "This chapter uses everything from the earlier ones: the last good boot marker, PID 1 and its children, credentials and path search, file-backed mappings, mounts, inodes, file descriptors, sockets, routes, listeners, and recv. The detailed calculations are not taught again; their results are the parts you assemble here.")}</p>
                <PreviousChapterLink />
              </div>
            </div>
          </section>

          <section className="article-section" id="pid-one-order">
            <div className="margin-label">02 — PID 1 · ORDERED DEPENDENCIES</div>
            <h2>{t("PID 1은 갖춰진 부품으로 service를 띄울 준비를 합니다", "PID 1 turns the parts on disk into a running service")}</h2>
            <p>
              {t(
                "kernel이 /init을 실행했다는 것은 userspace가 막 시작됐다는 뜻일 뿐입니다. 이 예시의 PID 1은 /proc와 /srv를 준비하고, eth0을 up으로 바꾼 뒤 10.0.0.20/24와 default via 10.0.0.1을 설정하고, 마지막으로 UID 1100·GID 4000인 reportd 자식을 fork·exec합니다. 앞 단계가 실패하면 거기서 멈춥니다. 뒤에 나타나는 증상을 하나씩 덮지 말고 처음 실패한 곳을 고칩니다.",
                "When the kernel executes /init, userspace has only just started. In this example, PID 1 prepares /proc and /srv, brings eth0 up, configures 10.0.0.20/24 and default via 10.0.0.1, then forks and execs reportd as UID 1100 and GID 4000. If an earlier stage fails, the system stops there. Later symptoms are consequences and should not be patched one by one.",
              )}
            </p>
            <ol className="tiny-system-boot-pipeline">
              <li><span>01</span><strong>kernel → rootfs</strong><p>{t("initramfs를 풀고 /init을 찾습니다.", "Unpack the initramfs and locate /init.")}</p></li>
              <li><span>02</span><strong>PID 1 → mounts</strong><p>{t("/proc와 /srv를 mount합니다.", "Mount /proc and /srv.")}</p></li>
              <li><span>03</span><strong>PID 1 → network</strong><p>{t("driver가 만든 eth0을 up으로 바꾸고 address와 route를 설정합니다.", "Bring up the driver's eth0 and set its address and route.")}</p></li>
              <li><span>04</span><strong>fork → exec reportd</strong><p>{t("root가 아닌 credentials와 stdio를 갖춘 service process를 만듭니다.", "Start the service process with non-root credentials and stdio.")}</p></li>
              <li><span>05</span><strong>bind → listen</strong><p>{t("0.0.0.0:8080에 listener를 엽니다. 아직 application에 데이터가 전달된 것은 아닙니다.", "Open a listener on 0.0.0.0:8080. No data has reached the application yet.")}</p></li>
            </ol>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">!</span>
              <div>
                <strong>{t("작다 ≠ 파일 수가 가장 적다", "Tiny does not mean the fewest possible files")}</strong>
                <p>{t("이 챕터에서 최소 시스템은 목표 규칙을 만족하는 가장 작은 충분한 집합입니다. /init이나 필요한 driver, binary, data를 지워 boot를 짧게 만드는 것은 최적화가 아니라 규칙 위반입니다. 반대로 권한 오류를 root나 0777로 덮는 것도 불필요한 capability를 추가합니다.", "A minimal system here means the smallest set of parts that still meets the requirements. Removing /init, or a driver, binary, or data file the service needs, breaks a requirement; it is not an optimization. In the same way, hiding a permission failure by running as root or using 0777 grants more than the service needs.")}</p>
              </div>
            </div>
          </section>

          <section className="article-section" id="service-path">
            <div className="margin-label">03 — EXECUTABLE PAGE → FILE BYTE → SOCKET BYTE</div>
            <h2>{t("reportd process 하나에서 memory, storage, network가 만납니다", "Memory, storage, and networking meet in one reportd process")}</h2>
            <p>
              {t(
                "exec는 자식 PID는 그대로 둔 채 program image를 rootfs의 /usr/bin/reportd로 바꾸고, 실행 파일을 memory에 mapping합니다. 첫 instruction을 읽을 때 그 바이트를 디스크에서 가져오느라 page fault가 날 수 있습니다. 이어 reportd의 credentials로 /srv 경로를 따라가고, report.txt의 group 읽기 권한을 통과하면 파일 fd에서 user buffer로 바이트를 읽습니다. 이 바이트를 socket fd에 쓰면 그다음은 별개의 흐름입니다: listener가 accept한 연결을 거쳐 상대의 recv까지 갑니다.",
                "Exec replaces the child's program image with /usr/bin/reportd from the rootfs and creates file-backed mappings. The first instruction it runs may cause a page fault while those executable bytes are loaded. Reportd's credentials then traverse /srv and, after passing group-read on report.txt, read bytes from a regular-file fd into a user buffer. Writing them to a socket fd starts a separate chain: the listener, the accepted connection, and recv on the remote side.",
              )}
            </p>
            <div className="tiny-system-service-path" role="group" aria-label={t("reportd 실행 파일에서 상대의 recv까지", "From the reportd executable to recv on the remote side")}>
              <span><small>exec</small><strong>/usr/bin/reportd</strong></span>
              <span aria-hidden="true">→</span>
              <span><small>memory</small><strong>file-backed page</strong></span>
              <span aria-hidden="true">→</span>
              <span><small>storage</small><strong>report.txt · regular fd</strong></span>
              <span aria-hidden="true">→</span>
              <span><small>network</small><strong>listener · accepted fd</strong></span>
              <span aria-hidden="true">→</span>
              <span><small>peer</small><strong>recv(report bytes)</strong></span>
            </div>
            <details className="tiny-system-prediction-answer">
              <summary>{t("예측: kernel과 shell이 정상이고 reportd의 PID도 보이면, 상대까지 service가 준비된 걸까요?", "Predict: if the kernel and shell are healthy and a reportd PID is visible, is the service ready for the remote side?")}</summary>
              <p>{t("아닙니다. exec가 성공한 뒤에도 데이터 mount, 경로 권한, 파일 읽기, address, route, listener, accept한 연결, send, 상대의 recv가 저마다 실패할 수 있습니다. 표식 하나가 아니라 단계를 차례로 모두 확인합니다.", "No. Even after exec succeeds, the data mount, path permissions, file read, address, route, listener, accepted connection, send, and the peer's recv can each fail. Check every stage in order, not just the next marker.")}</p>
            </details>
          </section>

          <section className="article-section" id="evidence">
            <div className="margin-label">04 — CLAIM → PROBE → BOUNDARY</div>
            <h2>{t("명령 하나가 성공했다고 시스템 전체가 준비된 것은 아닙니다", "One successful command does not mean the whole system is ready")}</h2>
            <p>{t("probe는 관찰한 경계까지만 주장할 수 있습니다. 아래 예시에서 같은 target을 여러 독립 증거로 확인해야 ‘reportd가 report byte를 remote application에 전달했다’고 말할 수 있습니다.", "A probe supports a claim only about the part of the system it observes. In this example you need several independent observations before you can say that reportd delivered the report bytes to the remote application.")}</p>
            <div className="tiny-system-evidence-grid">
              <article><code>boot log · ps</code><strong>{t("kernel · PID 1 · child", "kernel · PID 1 · child")}</strong><p>{t("어디까지 실행됐는가", "How far did it get?")}</p></article>
              <article><code>mount · credentials · trace</code><strong>{t("mount · 권한 · 읽기", "mount · permission · read")}</strong><p>{t("report 바이트를 읽어 왔는가", "Did reportd read the report bytes?")}</p></article>
              <article><code>ip address · ip route get</code><strong>{t("link · address · route", "link · address · route")}</strong><p>{t("kernel에 network 경로가 있는가", "Does the kernel have a network path?")}</p></article>
              <article><code>ss -lnt · ss -tn</code><strong>{t("listener · connection", "listener · connection")}</strong><p>{t("LISTEN과 ESTAB이 보이는가? accept 완료는 reportd 이벤트에서 별도로 확인하세요.", "Are LISTEN and ESTAB present? Verify accept separately in reportd events.")}</p></article>
              <article><code>reportd send · peer recv</code><strong>{t("application", "application")}</strong><p>{t("상대 process가 바이트를 받아 갔는가", "Did the remote process read the bytes?")}</p></article>
            </div>
          </section>

          <div id="assembly-lab" className="lab-entry">
            <LinuxTinySystemAssemblyLab onCompletionChange={setAssemblyComplete} />
          </div>

          <section className="article-section" id="incidents">
            <div className="margin-label">06 — CROSS-LAYER COMMISSIONING</div>
            <h2>{t("증상보다 먼저 처음 깨진 규칙을 고칩니다", "Fix the first broken rule, not the loudest symptom")}</h2>
            <p>
              {t(
                "다음 별도 활동은 네 가지 사례를 따로 봅니다: init으로 잘못 넘어간 경우, PID 1이 zombie를 거두지 않는 경우, report 파일의 group 읽기, 상대 쪽 listener와 fd. 마지막으로 정상이던 표식, 실패한 단계, 가장 작은 수리, 확인할 probe가 모두 같은 원인을 가리키고, 고친 뒤의 상태가 목표를 만족해야 통과합니다. root로 실행하거나 0777로 바꾸는 식의 넓은 우회는 성공으로 치지 않습니다.",
                "The separate activity covers four incidents: a bad handoff to init, PID 1 failing to reap zombies, group read on the report file, and the remote listener and fds. Your last good marker, failed stage, smallest fix, and verification probe must all point to the same cause, and the fixed state must meet the target. Broad workarounds such as running as root or using 0777 do not count.",
              )}
            </p>
            <LinuxTinySystemIncidentLab onCompletionChange={setIncidentsComplete} />
          </section>

          <section className="article-section linux-real-bridge" id="real-linux">
            <div className="margin-label">07 — FIXED REAL-KERNEL GUEST · OPTIONAL</div>
            <h2>{t("실제 kernel로는 kernel 표식만 견줘 봅니다", "Use the real kernel only to compare kernel markers")}</h2>
            <p>
              {t(
                "아래 선택 실험은 이 사이트에서 미리 빌드해 둔 Linux kernel(unkernel, 약 5MB)을 내려받아 기본 shell까지 부팅합니다. 이 챕터의 kernel config나 rootfs를 브라우저에서 빌드하지는 않습니다. guest에 바깥 network를 잇지 않으므로 바깥으로 가는 경로도 없습니다. 그래서 uname, /proc/cmdline, mount, ps의 실제 표식을 견줘 볼 수는 있지만, reportd의 network 경로를 확인하거나 챕터 완료에 쓰지는 않습니다. WebAssembly나 network가 실패해도 두 활동과 이해 확인은 그대로 마칠 수 있습니다.",
                "This optional experiment downloads a prebuilt Linux kernel (unkernel, about 5 MB) from this site and boots it to a basic shell. It does not build this chapter's kernel config or rootfs in the browser. The guest has no outside network, so there is no path out. You can compare real markers from uname, /proc/cmdline, mount, and ps, but the run neither checks reportd's network path nor counts toward completion. Both activities and the concept check still work if WebAssembly or the network fails.",
              )}
            </p>
            <div className="tiny-system-observation-commands">
              <article><code>uname -a</code><p>{t("고정된 guest의 kernel과 architecture", "Kernel and architecture of the fixed guest")}</p></article>
              <article><code>cat /proc/cmdline</code><p>{t("kernel 시작 인자와 console", "Kernel startup arguments and console")}</p></article>
              <article><code>mount</code><p>{t("지금 guest의 rootfs와 가상 filesystem", "Rootfs and pseudo-filesystems in the guest")}</p></article>
              <article><code>ps</code><p>{t("PID 1과 shell process", "PID 1 and the shell process")}</p></article>
            </div>
            <div className="linux-kernel-section tiny-system-kernel-embed">
              <RealLinuxTerminal locale={locale} fallbackHref="#assembly-lab" />
            </div>
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">08 — TRANSFER · NEW SERVICE REQUIREMENTS</div>
            <h2>{t("같은 순서를 처음 보는 metricsd에 적용하세요", "Apply the same steps to an unfamiliar metricsd service")}</h2>
            <div className="tiny-system-transfer-task">
              <strong>{t("전이 과제", "TRANSFER TASK")}</strong>
              <p>{t("새 요구사항: root가 아닌 metricsd가 /var/lib/metrics/current를 읽어 0.0.0.0:9100에서 내보냅니다. 다음을 한 줄씩 적으세요. (1) kernel과 rootfs에 들어 있어야 할 것, (2) PID 1이 mount, network, fork/exec를 하는 순서, (3) world 쓰기 없이 읽게 해 줄 credentials와 mode, (4) 준비됐다는 주장마다 그것을 확인할 probe(boot log, ps, mount, ip, ss, service trace 가운데). 끝으로 default route가 빠진 사례에서, 이미 맞는 파일·mount·권한 설정은 건드리지 않고 가장 작은 수리 하나를 제안하세요.", "New requirement: a non-root metricsd reads /var/lib/metrics/current and serves it on 0.0.0.0:9100. Write one line each for (1) what must be in the kernel and rootfs, (2) the order in which PID 1 sets up mounts, networking, and fork/exec, (3) credentials and modes that allow the read without world write, and (4) for each readiness claim, the probe that checks it (boot log, ps, mount, ip, ss, or the service trace). Finally, for an incident with a missing default route, propose one minimal fix that leaves the working file, mount, and permission settings alone.")}</p>
            </div>
          </section>

          <section className="article-section concept-check" id="check">
            <div className="margin-label">09 — CONCEPT CHECK · CURRICULUM CAPSTONE</div>
            <LinuxTinySystemConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="tiny-system-completion-checklist" role="status" aria-live="polite">
              <span className={assemblyComplete ? "is-complete" : undefined}>{assemblyComplete ? "✓" : "○"} {t("필수 시스템 조립 실습", "Required system assembly lab")}</span>
              <span className={incidentsComplete ? "is-complete" : undefined}>{incidentsComplete ? "✓" : "○"} {t("여러 층에 걸친 사례 진단", "Cross-layer incident diagnosis")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("다섯 개념 확인", "Five concept checks")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: assemblyComplete, followUp: incidentsComplete, quiz: conceptsMastered }}
              curriculumSlug={LINUX_CURRICULUM_SLUG}
              slug="assemble-a-tiny-linux"
              canComplete={canComplete}
              lockedMessage={t(
                "필수 시스템 조립, 가동 점검 사례 네 개, 개념 확인 다섯 문제를 모두 마치세요.",
                "Finish the required system assembly, all four start-up incidents, and all five concept checks.",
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
                title: "Linux Kernel Development (Love, 2010)",
                url: "https://www.oreilly.com/library/view/linux-kernel-development/9780768696974/",
              },
            ]}
          />

          <section className="chapter-finish tiny-system-finish">
            <p className="eyebrow">LINUX SYSTEMS · ASSEMBLED</p>
            <h2>{t("이제 prompt 하나가 아니라 단계별 확인으로 작은 Linux를 설명할 수 있습니다", "You can now explain a tiny Linux system step by step, not by its prompt")}</h2>
            <p>{t("kernel image와 rootfs에서 시작해 PID 1이 하는 일의 순서, root가 아닌 service의 파일 읽기와 network 전달까지, 단계마다 상태와 probe로 이었습니다. 이것이 이 커리큘럼에서 말하는 ‘바닥부터 조립’입니다.", "You connected the kernel image and rootfs to the order of PID 1's work, and then to a non-root service reading a file and delivering it over the network, checking each step with its own probe. That is what assembling Linux from the ground up means in this curriculum.")}</p>
          </section>

        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#evidence",
      topic: ["기록으로 찾는 첫 실패", "the first failure in a system log"],
      example: ["서비스가 시작된 뒤 설정 파일을 열다가 멈췄습니다. 이때 응답이 없더라도 먼저 파일 열기 오류를 살펴봅니다. 아직 실행하지 않은 단계는 원인을 보여 주지 않습니다.", "A service starts but stops while opening its configuration. Even if no reply arrives, inspect the file error first. A step that never ran cannot identify the cause."],
    },
    prompt: ["1번은 /init 실행, 2번은 설정 읽기, 3번은 응답 전달입니다. /init을 찾지 못해 설정 읽기와 응답 전달을 건너뛰었습니다. 먼저 고쳐야 할 단계 번호는?", "Step 1 runs /init, 2 reads configuration and 3 sends a response. The system could not find /init and skipped both later steps. Which step number needs fixing first?"],
    answer: 1,
    reasons: [
      ["뒤 단계가 시작되려면 /init부터 실행돼야 한다.", "The later steps depend on /init starting."],
      ["응답이 없으므로 마지막 단계부터 고친다.", "A missing response means the final step needs fixing first."],
    ],
    correct: 0,
    hint: ["실패가 기록된 단계와 실행조차 되지 않은 단계를 구분하세요.", "Distinguish the recorded failure from steps that never ran."],
    explanation: ["1번에서 /init이 시작되지 않았습니다. 설정과 응답 경로는 아직 검사하지 못했습니다.", "Step 1 failed to start /init. The configuration and response path have yet to be tested."],
  },
  title: ["가장 먼저 실패한 단계는 어디일까요?", "Which check fails first?"],
  prompt: ["점검 순서는 1번 /init 실행, 2번 파일 읽기, 3번 응답 전달입니다. 각 실행에서 처음 실패한 단계 번호를 적으세요.", "The checks run in order. Step 1 runs /init, 2 reads the file, and 3 delivers the reply. Enter the first failed step for each run."],
  scenarios: [
    { condition: "/init OK → read denied", answer: 2 },
    { condition: "/init OK → read OK → no return route", answer: 3 },
  ],
  example: {
    question: ["점검 기록이 'mount OK → open failed → send skipped'입니다. 먼저 살펴볼 작업은 무엇일까요?", "The checks read ‘mount OK → open failed → send skipped’. Which operation should you inspect first?"],
    choices: ["send", "open"],
    correct: 1,
    hint: ["skipped는 작업을 건너뛰었다는 뜻입니다. 앞에서 어떤 작업이 실패했나요?", "Skipped means the operation never ran. Which earlier step failed?"],
    explanation: ["open이 실패해 send를 실행하지 못했습니다. 순서대로 읽다가 처음 실패한 곳에서 멈추세요.", "The failed open prevented send from running. Read the checks in order and stop at the first failure."],
  },
  commonMistake: {
    values: [1, 2],
    hint: ["여기까지는 OK가 기록됐습니다. 그다음 검사가 읽기와 응답 전달 중 어느 쪽인지 확인하세요.", "The log shows success through this step. Is the next check reading the file or delivering the reply?"],
  },
  hint: ["성공한 단계까지는 그대로 두고, 다음 로그가 무엇을 확인했는지 살펴보세요.", "Keep the successful steps intact and inspect what the next log entry tested."],
  explanation: ["A에서는 읽기 권한부터 확인합니다. B에서는 읽기가 끝났으므로 응답이 돌아갈 경로를 확인합니다.", "In A, inspect read permissions first. In B, the read succeeded, so check the return path."],
} satisfies PredictionTask;
