import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  LINUX_CURRICULUM_SLUG,
  linuxChaptersEn,
  linuxChaptersKo,
} from "../../data/curriculum";
import { useLocale } from "../../features/localization/localization";
import { canCompleteBootChapter } from "../../features/linux-runtime/boot-sequence";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { LinuxBootConceptCheck } from "./LinuxBootConceptCheck";
import { LinuxBootFailureLab } from "./LinuxBootFailureLab";
import { LinuxBootSequenceLab } from "./LinuxBootSequenceLab";
import { RealLinuxTerminal } from "./RealLinuxTerminal";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "backward", label: "프롬프트에서 역추적" },
    { id: "handoffs", label: "부팅 경계" },
    { id: "boot-lab", label: "필수 부팅 실습" },
    { id: "diagnose", label: "장애 진단" },
    { id: "real-kernel", label: "실제 커널 비교" },
    { id: "transfer", label: "프로세스로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "backward", label: "Trace from the prompt" },
    { id: "handoffs", label: "Boot handoffs" },
    { id: "boot-lab", label: "Required boot lab" },
    { id: "diagnose", label: "Diagnose failures" },
    { id: "real-kernel", label: "Compare a real kernel" },
    { id: "transfer", label: "Transfer to processes" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function LinuxBootChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? linuxChaptersKo : linuxChaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "boot-to-shell");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [bootLabComplete, setBootLabComplete] = useState(false);
  const [diagnosticsComplete, setDiagnosticsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteBootChapter({
    bootLabComplete,
    diagnosticsComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell linux-chapter-shell linux-boot-chapter-shell">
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
          <header className="lesson-hero linux-lesson-hero linux-boot-hero">
            <p className="eyebrow">
              {isKo ? "전원 버튼에서 첫 프로그램까지" : "From power on to the first program"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">02</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">
              {isKo ? (
                <>지난 챕터에서 보았던 <em>정상 프롬프트</em>는 이 부팅 모델에서 출발점이 아니라 결과입니다. 전원이 켜진 뒤 펌웨어, 커널, root filesystem과 init이 차례로 경계를 넘었기 때문에 직렬 셸이 명령을 기다릴 수 있습니다.</>
              ) : (
                <>The <em>expected prompt</em> from the previous chapter is an outcome, not a starting point, in this boot model. A serial shell can wait for commands only because firmware, the kernel, the root filesystem, and init crossed their boundaries after power-on.</>
              )}
            </p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("펌웨어, 커널, root filesystem, init과 셸의 역할과 인계 순서를 구분할 수 있다.", "Distinguish the roles and handoff order of firmware, the kernel, the root filesystem, init, and the shell.")}</li>
                <li>{t("부팅 표식을 단계에 연결해 시스템이 어디까지 진행했는지 판단할 수 있다.", "Map boot markers to stages and determine how far the system progressed.")}</li>
                <li>{t("커널 실행과 사용자 공간·셸 준비가 다른 상태인 이유를 설명할 수 있다.", "Explain why a running kernel and a ready userspace shell are different states.")}</li>
                <li>{t("가장 이른 실패 경계를 찾아 최소 수정으로 프롬프트를 복구할 수 있다.", "Find the earliest stage that failed and bring back the prompt with the smallest fix.")}</li>
                <li>{t("init에서 셸로 이어지는 관계를 다음 챕터의 부모·자식 프로세스로 연결할 수 있다.", "Connect init's path to the shell with the parent-child processes in the next chapter.")}</li>
              </ul>
            </details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="backward">
            <div className="margin-label">01 — TRACE BACKWARD</div>
            <h2>{t("프롬프트에서 전원 버튼까지 거꾸로 추적합니다", "Trace backward from the prompt to the power button")}</h2>
            <p>
              {isKo ? <><code>student@rootorial:~$</code>가 보인다는 사실은 셸 프로그램이 실행 중이라는 뜻입니다. 셸이 파일 경로를 읽으려면 root filesystem이 열려 있어야 하고, 셸을 시작할 사용자 공간의 첫 프로그램인 <code>init</code>이 먼저 실행되어야 합니다. init을 실행하고 메모리·장치를 준비한 주체가 커널이며, 커널을 시작할 기계 상태를 만든 주체가 펌웨어입니다.</> : <>Seeing <code>student@rootorial:~$</code> means a shell program is running. Before the shell can read paths, the root filesystem must be available and <code>init</code>, the first userspace program, must start the shell service. The kernel prepares memory and devices and launches init; firmware prepares the machine state from which the kernel can begin.</>}
            </p>
            <div className="concept-callout">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t("터미널·셸·프롬프트를 구분하고, /가 파일시스템 루트이며 오류가 시스템 상태의 단서라는 지난 챕터의 규칙만 사용합니다. PID와 시그널 지식은 아직 필요하지 않습니다.", "You need only what the previous chapter taught: the difference between terminal, shell, and prompt; that / is the root of the filesystem; and that an error message is information. You do not need prior knowledge of PIDs or signals.")}</p>
                <Link
                  to="/curricula/$curriculumSlug/chapters/$chapterSlug"
                  params={{ curriculumSlug: LINUX_CURRICULUM_SLUG, chapterSlug: "shell-and-filesystem" }}
                  search={isKo ? {} : { lang: "en" }}
                >
                  {t("이전 챕터 다시 보기", "Review the previous chapter")} →
                </Link>
              </div>
            </div>
          </section>

          <section className="article-section" id="handoffs">
            <div className="margin-label">02 — HANDOFFS</div>
            <h2>{t("Linux 부팅은 한 프로그램이 아니라 경계들의 연속입니다", "Linux boot is a chain of handoffs, not one program")}</h2>
            <p>
              {t(
                "일반 PC는 BIOS 또는 UEFI 뒤에 bootloader를 둘 수 있지만 모든 시스템이 같은 경로를 따르지는 않습니다. 이 챕터의 모델은 펌웨어가 커널 이미지를 직접 넘기는 가장 짧은 경로만 다루므로, 존재하지 않는 GRUB·디스크 단계를 꾸며 내지 않고 네 경계만 모델링합니다. 아래 선택 실험의 실제 커널은 브라우저가 직접 올리므로 펌웨어 단계가 없고, 커널 초기화부터 비교할 수 있습니다.",
                "A general PC may place a bootloader after BIOS or UEFI, but not every system follows one path. This chapter's model follows the shortest path, where firmware hands a kernel image over directly, so it uses only four boundaries instead of inventing a GRUB or disk stage that is not configured. The real kernel in the optional experiment below is loaded by the browser itself, so it has no firmware stage and can be compared from kernel initialization onward.",
              )}
            </p>
            <ol className="boot-handoff-overview">
              <li><span>01</span><strong>{t("펌웨어", "Firmware")}</strong><p>{t("CPU와 가상 하드웨어를 초기화하고 실행할 커널 이미지로 인계합니다.", "Initializes the CPU and virtual hardware, then hands off to an available kernel image.")}</p></li>
              <li><span>02</span><strong>{t("커널", "Kernel")}</strong><p>{t("메모리와 장치를 준비하고 root filesystem을 연 뒤 init을 실행합니다.", "Prepares memory and devices, opens the root filesystem, then launches init.")}</p></li>
              <li><span>03</span><strong>init · PID 1</strong><p>{t("첫 사용자 공간 프로세스입니다. 이 고정 게스트에서는 BusyBox init이 직렬 /bin/sh를 직접 시작합니다.", "Runs as the first userspace process. In this fixed guest, BusyBox init starts serial /bin/sh directly.")}</p></li>
              <li><span>04</span><strong>{t("직렬 콘솔 셸", "Serial console shell")}</strong><p>{t("사용자의 명령을 읽고 다음 챕터에서 만날 자식 프로세스를 실행합니다. 일반 배포판은 중간에 getty나 로그인 단계를 둘 수 있습니다.", "Reads user commands and launches the child processes explored in the next chapter. A general distribution may insert getty or login steps.")}</p></li>
            </ol>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">!</span>
              <div>
                <strong>{t("커널이 떴다 ≠ 시스템이 준비됐다", "Kernel running ≠ system ready")}</strong>
                <p>{t("커널 로그가 보여도 rootfs, init 또는 콘솔 셸 경계에서 멈출 수 있습니다. 이 모델의 정상 프롬프트는 네 경계를 통과했다는 마지막 표식입니다. 일반 Linux의 initramfs·복구 프롬프트는 정상 부팅 완료를 뜻하지 않을 수 있습니다. init은 커널의 일부도, 언제나 systemd인 것도 아닙니다.", "A visible kernel log can still be followed by a failure at rootfs, init, or the console shell. In this model the expected prompt is the last marker and shows that all four handoffs succeeded. On a general Linux system, an initramfs or rescue prompt does not necessarily mean that normal boot completed. Init is neither part of the kernel nor always systemd.")}</p>
              </div>
            </div>
          </section>

          <div id="boot-lab">
            <LinuxBootSequenceLab onCompletionChange={setBootLabComplete} />
          </div>

          <section className="article-section" id="diagnose">
            <div className="margin-label">04 — DIAGNOSE</div>
            <h2>{t("오류 문장보다 마지막 성공 표식을 먼저 찾습니다", "Find the last good marker before reading the error sentence")}</h2>
            <p>
              {t(
                "부팅 로그가 길어도 질문은 작습니다. 마지막으로 성공한 주체가 누구인지 찾으면 원인이 있을 수 없는 앞 단계와 아직 시작하지 못한 뒷 단계를 동시에 지울 수 있습니다. 아래 로그는 정확한 게스트 캡처가 아니라 경계를 연습하기 위한 반복 가능한 교육 모델입니다.",
                "Even a long boot log comes down to one small question: which stage was the last to succeed? That marker rules out the earlier stages and tells you which later stages never began. The snippets below are simplified for teaching; they are not verbatim captures from the guest image.",
              )}
            </p>
            <LinuxBootFailureLab onCompletionChange={setDiagnosticsComplete} />
          </section>

          <section className="article-section linux-real-bridge" id="real-kernel">
            <div className="margin-label">05 — REAL KERNEL · OPTIONAL</div>
            <h2>{t("브라우저에서 직접 실행한 Linux 커널의 부팅 로그와 비교하세요", "Compare the model with a Linux kernel boot log from your browser")}</h2>
            <p>
              {t(
                "아래 런타임은 WebAssembly로 컴파일한 실제 Linux 커널(unkernel)을 이 탭에서 부팅합니다. 커널 로그에서 initramfs를 풀고 /init을 실행하는 줄을 직접 볼 수 있습니다. 모델의 직렬 콘솔과 달리 이 커널의 콘솔은 가상 콘솔(hvc0)이며, cat /proc/cmdline에서 확인할 수 있습니다. 처음 시작할 때 이 사이트에서 커널 약 5MB를 내려받고, 최신 브라우저가 필요하므로 필수 완료 조건과 분리했습니다. 네트워크나 WebAssembly가 실패해도 앞의 두 활동과 이해 확인은 그대로 완료할 수 있습니다.",
                "The runtime below boots a real Linux kernel compiled to WebAssembly (unkernel) in this tab. Its kernel log shows the initramfs being unpacked and /init being run. Unlike the model's serial console, this kernel's console is a virtual one (hvc0), which cat /proc/cmdline confirms. The first run downloads about 5 MB of kernel from this site and needs a recent browser, so it is separate from required completion. The two activities and concept check remain fully usable if the network or WebAssembly fails.",
              )}
            </p>
            <div className="boot-observation-commands">
              <article><code>uname -a</code><p>{t("실행 중인 커널의 식별 정보", "Identity of the running kernel")}</p></article>
              <article><code>cat /proc/cmdline</code><p>{t("커널이 받은 시작 인자", "Startup arguments received by the kernel")}</p></article>
              <article><code>mount</code><p>{t("현재 열린 root filesystem과 mount 상태", "The mounted root filesystem and mount state")}</p></article>
              <article><code>ps</code><p>{t("PID 1과 셸의 프로세스 관계", "The process relationship between PID 1 and the shell")}</p></article>
            </div>
            <div className="linux-kernel-section boot-kernel-embed">
              <RealLinuxTerminal locale={locale} fallbackHref="#diagnose" />
            </div>
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">06 — TRANSFER</div>
            <h2>{t("프롬프트 다음에는 프로세스 트리가 보입니다", "After the prompt comes a process tree")}</h2>
            <p>
              {t(
                "부팅이 끝나면 경계는 사라지지 않고 부모·자식 관계로 남습니다. 아래 표에서 프롬프트보다 먼저 존재한 프로세스와 다음 명령의 부모를 예측해 보세요. 시그널과 종료 규칙은 다음 챕터에서 직접 조작합니다.",
                "After boot, the handoffs remain visible as parent-child relationships. Predict which process existed before the prompt and which process will parent the next command. The next chapter works with signals and process termination.",
              )}
            </p>
            <pre className="boot-process-preview" aria-label={t("고정 게스트 부팅 뒤 프로세스 트리", "Process tree after boot in the fixed guest")}>{`PID  PPID  COMMAND\n  1     0  init\n 42     1  sh\n 73    42  ps`}</pre>
            <details className="boot-transfer-answer">
              <summary>{t("예측 확인", "Check prediction")}</summary>
              <p>{t("이 고정 게스트에서는 init(PID 1)이 직렬 sh(PID 42)를 직접 시작했습니다. 따라서 이 셸에서 실행한 ps(PID 73)는 sh를 부모로 갖습니다. 일반 배포판에서는 그 사이에 getty나 로그인 프로세스가 보일 수 있습니다.", "In this fixed guest, init (PID 1) started the serial sh (PID 42) directly, so ps (PID 73), launched from that shell, has sh as its parent. A general distribution may show getty or login processes in between.")}</p>
            </details>
          </section>

          <section className="article-section" id="check">
            <div className="margin-label">07 — CHECK</div>
            <LinuxBootConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
          </section>

          <section className="chapter-finish">
            <p className="eyebrow">CHAPTER COMPLETE</p>
            <h2>{t("이제 이 모델의 정상 프롬프트를 마지막 부팅 표식으로 읽을 수 있습니다", "You can now read this model's expected prompt as its final boot marker")}</h2>
            <p>
              {t(
                "실패한 인계를 설정으로 복구하고, 로그의 마지막 성공 표식으로 장애를 진단하고, 커널·init·셸의 책임을 설명하면 이 챕터의 목표에 도달했습니다.",
                "You have reached the goal when you can repair a failed handoff by changing configuration, diagnose a log from its last good marker, and explain what the kernel, init, and the shell are each responsible for.",
              )}
            </p>
            <div className="boot-completion-checklist" role="status" aria-live="polite">
              <span className={bootLabComplete ? "is-complete" : undefined}>{bootLabComplete ? "✓" : "○"} {t("부팅 순서 실습", "Boot handoff lab")}</span>
              <span className={diagnosticsComplete ? "is-complete" : undefined}>{diagnosticsComplete ? "✓" : "○"} {t("장애 진단 4개", "Four failure diagnoses")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("이해 확인 5문제", "Five concept questions")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: bootLabComplete, followUp: diagnosticsComplete, quiz: conceptsMastered }}
              curriculumSlug={LINUX_CURRICULUM_SLUG}
              slug="boot-to-shell"
              canComplete={canComplete}
              lockedMessage={t(
                "부팅 순서 실습, 장애 진단 네 사례와 이해 확인 다섯 문제를 모두 마치면 완료할 수 있습니다.",
                "Finish the boot handoff lab, all four failure incidents, and all five concept questions to complete the chapter.",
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

        </article>
      </div>
    </main>
  );
}

const predictionTask = {
  application: {
    review: {
      href: "#diagnose",
      topic: ["부팅 중 마지막 성공 기록", "the last confirmed boot stage"],
      example: ["셸에서 날짜 명령을 실행해 날짜가 보인다면 셸까지 시작된 것입니다. 반대로 커널의 시작 기록만으로는 명령을 입력할 수 있게 됐는지 알 수 없습니다.", "If you type a date command in a shell and see the date, the shell has started. A kernel startup message alone leaves command entry unconfirmed."],
    },
    prompt: ["1은 커널 시작, 2는 /init 실행, 3은 셸 프롬프트 표시입니다. 셸 프롬프트에서 명령을 입력했더니 command not found가 나왔습니다. 확인된 마지막 부팅 단계 번호는?", "Stage 1 starts the kernel, 2 runs /init and 3 displays a shell prompt. A command typed at the prompt returns command not found. What is the last confirmed boot stage number?"],
    answer: 3,
    reasons: [
      ["명령이 실패하면 셸이 시작되지 않은 것이다.", "A failed command means the shell never started."],
      ["셸이 명령을 읽고 오류를 돌려주었다.", "The shell read the command and reported the error."],
    ],
    correct: 1,
    hint: ["명령을 입력하기 전에 화면에 무엇이 있었나요?", "What was on screen before you typed the command?"],
    explanation: ["프롬프트까지 표시됐으므로 3번입니다. 명령을 찾는 문제는 그 뒤에 생겼습니다.", "The prompt confirms stage 3. The command lookup failed afterward."],
  },
  title: ["어디까지 시작됐을까요?", "How far did startup get?"],
  prompt: ["각 로그에서 확인된 마지막 단계 번호를 적으세요. 1은 커널 시작, 2는 첫 사용자 프로세스 실행, 3은 셸 프롬프트 표시입니다.", "Enter the last confirmed stage in each log. Stage 1 starts the kernel, 2 runs the first user process, and 3 displays the shell prompt."],
  scenarios: [
    { condition: ["Linux → /init 실행 실패", "Linux → /init failed to start"], answer: 1 },
    { condition: ["Linux → /init 실행됨 → 셸 시작 실패", "Linux → /init running → shell failed to start"], answer: 2 },
  ],
  example: {
    question: ["로그에 'kernel started → /init: permission denied'가 보입니다. 어디까지 실행됐을까요?", "The log reads ‘kernel started → /init: permission denied’. How far did startup get?"],
    choices: [["/init 실행", "/init ran"], ["커널 시작", "Kernel started"]],
    correct: 1,
    hint: ["실행 권한을 거절당했다면 /init의 첫 명령까지 실행됐을까요?", "If execution was denied, could the first instruction of /init run?"],
    explanation: ["커널은 시작됐지만 /init을 시작하려는 시도는 실패했습니다. 성공이 확인된 마지막 단계를 찾으세요.", "The kernel started, but the attempt to run /init failed. Look for the last confirmed success."],
  },
  commonMistake: {
    values: [2, 3],
    hint: ["실패 메시지가 나온 단계 번호입니다. 그 단계가 시작을 시도했다는 사실만으로 성공까지 확인할 수 있을까요?", "This is the stage that reported failure. Does attempting to start it establish that it succeeded?"],
  },
  hint: ["실패한 줄의 바로 앞에서 성공한 동작을 찾으세요.", "Look for the last success just before the error."],
  explanation: ["A에서는 커널까지 시작됐습니다. B에서는 /init이 실행됐지만 아직 셸에 명령을 입력할 수 없습니다.", "A reached the kernel. B ran /init, but the shell never became ready to take commands."],
} satisfies PredictionTask;
