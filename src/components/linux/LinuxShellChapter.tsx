import { linuxNoteCommand } from "../../features/linux-shell/linuxShellMastery";
import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  LINUX_CURRICULUM_SLUG,
  linuxChaptersEn,
  linuxChaptersKo,
} from "../../data/curriculum";
import { useLocale } from "../../features/localization/localization";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { LinuxConceptCheck } from "./LinuxConceptCheck";
import { LinuxShellWorkspace } from "./LinuxShellWorkspace";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "practice", label: "필수 실습" },
    { id: "mental-model", label: "셸의 역할" },
    { id: "paths", label: "경로 읽기" },
    { id: "real-linux", label: "실제 Linux 비교" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "practice", label: "Required lab" },
    { id: "mental-model", label: "What the shell does" },
    { id: "paths", label: "Reading paths" },
    { id: "real-linux", label: "Compare real Linux" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function LinuxShellChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? linuxChaptersKo : linuxChaptersEn;
  const chapterIndex = chapters.findIndex(
    ({ slug }) => slug === "shell-and-filesystem",
  );
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [labComplete, setLabComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = labComplete && conceptsMastered;
  const experimentHref = `/experiments/linux${isKo ? "" : "?lang=en"}#real-linux`;

  const lockedMessage = !labComplete && !conceptsMastered
    ? t(
        "필수 실습 다섯 과제와 이해 확인 다섯 문제를 모두 마치면 완료할 수 있습니다.",
        "Finish all five required lab tasks and all five concept-check questions to complete the chapter.",
      )
    : !labComplete
      ? t(
          "이해 확인을 통과했습니다. 필수 실습 다섯 과제를 마쳐 주세요.",
          "You passed the concept check. Finish the five required lab tasks.",
        )
      : t(
          "필수 실습을 통과했습니다. 이해 확인 다섯 문제를 맞혀 주세요.",
          "You passed the required lab. Answer all five concept-check questions correctly.",
        );

  return (
    <main className="chapter-shell linux-chapter-shell linux-lab-shell">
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
            <span className="status-dot" aria-hidden="true" /> {t("교육용 셸", "Teaching shell")}
          </span>
          <div className="chapter-progress-label">
            <span>CHAPTER {String(chapterNumber).padStart(2, "0")}</span>
            <div className="mini-progress"><span style={{ width: `${(chapterNumber / chapters.length) * 100}%` }} /></div>
            <span>{chapterNumber} / {chapters.length}</span>
          </div>
          <LanguageSwitcher compact />
          <AuthControls compact />
        </div>
      </header>

      <div className="article-layout">
        <ChapterToc items={[...tocItems[locale]]} />

        <article className="lesson-article">
          <header className="lesson-hero linux-lesson-hero">
            <p className="eyebrow">
              {isKo ? "현재 위치에서 파일 만들기" : "Creating a file from the current directory"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}
            </p>
            <div className="lesson-number">01</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
          <LinuxShellWorkspace
            id="practice"
            variant="chapter"
            onCompletionChange={setLabComplete}
          />
            <p className="lesson-deck">
              {isKo ? (
                <>Linux에서 파일을 다루는 첫 단계는 명령을 많이 외우는 일이 아닙니다. <em>내가 누구인지</em>, <em>지금 어디에 있는지</em>, 그리고 입력한 경로가 <em>어디에서 시작하는지</em> 읽는 일입니다.</>
              ) : (
                <>The first step in working with files on Linux is not memorizing commands. It is reading <em>who you are</em>, <em>where you are</em>, and <em>where each path begins</em>.</>
              )}
            </p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("프롬프트, 명령, 출력의 역할을 구분할 수 있다.", "Distinguish the prompt, command, and output.")}</li>
                <li>{t("절대 경로와 상대 경로를 현재 디렉터리와 연결해 설명할 수 있다.", "Explain absolute and relative paths in relation to the current directory.")}</li>
                <li>{t("디렉터리와 파일을 만들고 파일 트리의 변화를 확인할 수 있다.", "Create directories and files, then verify the resulting tree.")}</li>
                <li>{t("권한 오류를 실패가 아니라 시스템 상태의 단서로 읽을 수 있다.", "Read a permission error as evidence about system state rather than a dead end.")}</li>
              </ul>
            </details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="mental-model">
            <div className="margin-label">02 — SHELL</div>
            <h2>{t("셸은 명령을 받아 프로그램과 파일시스템을 연결합니다", "The shell connects your commands to programs and the filesystem")}</h2>
            <p>
              {isKo ? <>터미널은 글자를 보여 주는 화면이고, 셸은 그 안에서 명령을 해석하는 프로그램입니다. <code>student@rootorial:~$</code>는 출력 결과가 아니라 새 명령을 기다린다는 프롬프트입니다.</> : <>The terminal is the screen that displays text; the shell is the program inside it that interprets commands. <code>student@rootorial:~$</code> is not command output. It is the prompt waiting for a new command.</>}
            </p>
            <div className="linux-prompt-anatomy" aria-label={t("Linux 프롬프트 구성", "Anatomy of a Linux prompt")}>
              <div><code>student</code><span>{t("사용자", "user")}</span></div>
              <b aria-hidden="true">@</b>
              <div><code>rootorial</code><span>{t("컴퓨터 이름", "host")}</span></div>
              <b aria-hidden="true">:</b>
              <div><code>~</code><span>{t("홈 폴더", "home folder")}</span></div>
              <div><code>$</code><span>{t("일반 사용자", "regular user")}</span></div>
            </div>
            <p>
              {isKo ? <>
                이 실습에서 <code>~</code>는 내 홈 폴더인 <code>/home/student</code>를 줄인 표시입니다.
                <code>$</code> 뒤에 <code>pwd</code>만 입력하고 Enter를 눌러 보세요. 현재 폴더의 전체 경로가 나옵니다.
                <code>cd /etc</code>로 폴더를 옮긴 뒤 다시 <code>pwd</code>를 실행하면 <code>/etc</code>가 나옵니다.
                <code>cd ~</code>로 홈에 돌아오세요. <code>whoami</code>로는 어느 폴더에 있든 내 사용자 이름을 확인할 수 있습니다.
              </> : <>
                Here <code>~</code> stands for your home folder, <code>/home/student</code>.
                Type just <code>pwd</code> after the <code>$</code> and press Enter to print the full path of your current folder.
                Run <code>cd /etc</code>, then <code>pwd</code> again. This time you’ll see <code>/etc</code>.
                Use <code>cd ~</code> to return home. Run <code>whoami</code> in either folder to see your username.
              </>}
            </p>
          </section>

          <section className="article-section" id="paths">
            <div className="margin-label">03 — PATHS</div>
            <h2>{t("경로는 파일의 주소이자 탐색을 시작할 기준입니다", "A path is both a file address and a starting point for navigation")}</h2>
            <p>
              {isKo ? <>절대 경로는 루트 <code>/</code>에서 시작하므로 현재 위치가 바뀌어도 같은 대상을 가리킵니다. 상대 경로는 현재 디렉터리에서 시작합니다. 그래서 <code>cat readme.txt</code>의 의미는 먼저 <code>pwd</code>를 알아야 확정됩니다.</> : <>An absolute path starts at the root <code>/</code>, so it points to the same target even when your current directory changes. A relative path starts in the current directory. That means you need <code>pwd</code> before you can fully interpret <code>cat readme.txt</code>.</>}
            </p>
            <div className="linux-path-grid">
              <article><code>/</code><strong>{t("루트", "Root")}</strong><p>{t("모든 절대 경로가 시작하는 파일시스템의 맨 위입니다.", "The top of the filesystem where every absolute path begins.")}</p></article>
              <article><code>~</code><strong>{t("홈", "Home")}</strong><p>{t("현재 사용자의 작업 공간입니다. 여기서는 /home/student입니다.", "The current user's workspace; here it means /home/student.")}</p></article>
              <article><code>.</code><strong>{t("현재 위치", "Current")}</strong><p>{t("셸이 지금 작업 중인 디렉터리를 명시합니다.", "Explicitly names the directory where the shell is working now.")}</p></article>
              <article><code>..</code><strong>{t("부모 위치", "Parent")}</strong><p>{t("현재 디렉터리를 포함하는 한 단계 위 디렉터리입니다.", "The directory one level above the current directory.")}</p></article>
            </div>
            <div className="concept-callout misconception-callout">
              <span className="callout-mark">!</span>
              <div>
                <strong>{t("오류도 결과입니다", "An error is still a result")}</strong>
                <p>{t("Permission denied는 명령이 무의미했다는 뜻이 아니라, 대상 파일이나 상위 디렉터리에 현재 사용자가 필요한 권한을 갖지 못했다는 단서입니다. 실습 마지막 과제에서는 존재하는 /etc/os-release 파일의 쓰기 경계를 직접 확인합니다.", "Permission denied does not mean the command was meaningless. It tells you that the current user lacks a required permission on the target or one of its parent directories. In the final task you will see this happen with the existing file /etc/os-release.")}</p>
              </div>
            </div>
            <p>
              {isKo ? <>
                홈 폴더에서 <code>mkdir -p lab</code>으로 lab 폴더를 만드세요. 이어서 <code>{linuxNoteCommand}</code>를 실행하세요.
                따옴표 안의 문장은 “절대 경로는 /로 시작한다”는 뜻입니다. <code>echo</code>는 이 문장을 출력합니다.
                출력이 가는 곳을 바꾸는 일을 리다이렉션이라고 합니다. 여기서는 <code>&gt;</code> 리다이렉션이 출력을 화면 대신 상대 경로의 파일에 기록합니다.{" "}
                <code>cat lab/notes.txt</code>로 저장한 문장을 읽어 보세요.
              </> : <>
                From your home directory, create a folder with <code>mkdir -p lab</code>. Then run <code>{linuxNoteCommand}</code>.
                The <code>echo</code> command prints the quoted text. Changing where the output goes is called redirection.
                Here, <code>&gt;</code> sends it to the file on the right. Read it back with <code>cat lab/notes.txt</code>.
              </>}
            </p>
          </section>

          <section className="article-section linux-real-bridge" id="real-linux">
            <div className="margin-label">04 — REAL KERNEL · OPTIONAL</div>
            <h2>{t("같은 명령을 실제 Linux 커널에서도 비교해 보세요", "Compare the same ideas on a real Linux kernel")}</h2>
            <p>
              {t(
                "필수 실습은 빠르고 반복 가능한 교육 모델에서 진행합니다. 선택 실험에서는 WebAssembly로 컴파일한 실제 Linux 커널을 부팅해 uname, mount와 ps 결과를 보여 줍니다. 커널을 내려받아야 하고 최신 브라우저가 필요하기 때문에 챕터 완료 조건에는 포함하지 않습니다.",
                "The required lab uses a fast, repeatable teaching model. The optional experiment boots a real Linux kernel compiled to WebAssembly and exposes uname, mount, and ps. Because it downloads the kernel and needs a recent browser, it is not required for chapter completion.",
              )}
            </p>
            <div className="linux-runtime-compare">
              <article><span>{t("필수", "REQUIRED")}</span><strong>{t("교육용 셸", "Teaching shell")}</strong><p>{t("경로와 파일 상태를 즉시 초기화하고 정확하게 확인합니다.", "Resets paths and files instantly and checks your work exactly.")}</p></article>
              <article><span>{t("선택", "OPTIONAL")}</span><strong>{t("브라우저 속 Linux 커널", "Linux kernel in the browser")}</strong><p>{t("브라우저에서 펌웨어 단계를 건너뛰고 WebAssembly로 컴파일한 Linux 커널을 직접 시작합니다.", "The browser skips firmware and starts a Linux kernel compiled to WebAssembly directly.")}</p></article>
            </div>
            <a className="button button-secondary" href={experimentHref}>
              {t("실제 Linux 부팅 실험 열기", "Open the real Linux boot experiment")} <span aria-hidden="true">↗</span>
            </a>
          </section>

          <section className="article-section" id="check">
            <div className="margin-label">05 — CHECK</div>
            <LinuxConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
          </section>

          <section className="chapter-finish">
            <p className="eyebrow">CHAPTER COMPLETE</p>
            <h2>{t("이제 명령 앞에서 먼저 상태를 읽을 수 있습니다", "You can now read the state before reaching for a command")}</h2>
            <p>
              {t(
                "프롬프트에서 사용자와 현재 위치를 찾고, 경로의 시작점을 구분하고, 파일 트리와 오류 메시지로 결과를 검증할 수 있다면 이 챕터의 목표에 도달했습니다.",
                "If you can find the user and current directory in a prompt, distinguish where a path begins, and verify results through the file tree and error messages, you have reached this chapter's goal.",
              )}
            </p>
            <CompleteChapter
              steps={{ lab: labComplete, quiz: conceptsMastered }}
              curriculumSlug={LINUX_CURRICULUM_SLUG}
              slug="shell-and-filesystem"
              canComplete={canComplete}
              lockedMessage={lockedMessage}
            />
          </section>

          <CitationSection
            citations={[
              {
                title: "Operating Systems: Three Easy Pieces (OSTEP)",
                url: "https://pages.cs.wisc.edu/~remzi/OSTEP/",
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
      href: "#paths",
      topic: ["현재 위치와 상대 경로", "relative paths"],
      example: ["/home/toy에서 ../pic/./a를 따라가 봅니다. 두 점(..)으로 /home에 올라간 뒤 pic에 들어갑니다. 한 점(.)에서는 그대로 있으므로 결과는 /home/pic/a입니다.", "From /home/toy, follow ../pic/./a. The two dots move up to /home. Enter pic, stay there for the single dot, then append a to get /home/pic/a."],
    },
    prompt: ["현재 디렉터리는 /work/src입니다. 심볼릭 링크가 없을 때 ../out/./log의 절대 경로를 적으세요.", "You are in /work/src. With no symbolic links, what is the absolute path of ../out/./log?"],
    answer: "/work/out/log",
    reasons: [
      ["두 점(..)은 부모로 이동하고 한 점(.)은 현재 위치를 유지한다.", ".. moves to the parent and . stays in place."],
      ["두 점(..)과 한 점(.) 모두 현재 위치를 유지한다.", "Both .. and . stay in place."],
    ],
    correct: 0,
    hint: ["두 점(..)을 처리한 직후 어느 디렉터리에 있나요?", "Where are you immediately after processing ..?"],
    explanation: ["/work로 올라가 out에 들어갑니다. 한 점(.)은 위치를 바꾸지 않으므로 여기에 log를 붙입니다.", "Move up to /work, enter out, stay there for . and append log to get /work/out/log."],
  },
  title: ["같은 파일 이름은 어디를 가리킬까요?", "Where does the same filename point?"],
  prompt: ["각 디렉터리에서 ./notes.txt를 엽니다. 심볼릭 링크는 없습니다. 점(.)을 풀어 쓴 절대 경로를 적으세요.", "Open ./notes.txt from each directory. There are no symbolic links. Enter each absolute path without the dot segment."],
  format: "path",
  scenarios: [
    { condition: "/work", answer: "/work/notes.txt" },
    { condition: "/work/lab", answer: "/work/lab/notes.txt" },
  ],
  example: {
    question: ["현재 디렉터리가 /home/me입니다. ./todo를 절대 경로로 풀면 무엇일까요?", "Your current directory is /home/me. Which absolute path does ./todo refer to?"],
    choices: ["/home/me/todo", "/home/todo"],
    correct: 0,
    hint: ["/home은 한 단계 위에 있습니다. 점 하나와 점 두 개 중 어느 쪽이 위로 이동할까요?", "/home is one level up. Which takes you to the parent, a single dot or two dots?"],
    explanation: ["점 하나는 현재 디렉터리를 뜻합니다. ./를 현재 디렉터리와 슬래시로 바꾸면 /home/me/todo가 됩니다.", "A single dot means the current directory. Replace ./ with the current directory and a slash to get /home/me/todo."],
  },
  commonMistake: {
    values: ["/notes.txt", "/notes.txt"],
    hint: ["이 경로는 루트 바로 아래의 파일을 가리킵니다. ./의 점을 지우기 전에 현재 디렉터리로 바꿔 보세요.", "This path points directly under the root. Replace the leading dot in ./ with the working directory before joining the path."],
  },
  hint: ["맨 앞의 점은 현재 디렉터리입니다. 그 자리에 각 디렉터리 이름을 넣으세요.", "The leading dot stands for the working directory. Replace it with the directory shown."],
  explanation: ["같은 상대 경로도 출발점에 따라 달라집니다. B에서는 lab 안의 파일을 열게 됩니다.", "The same relative path starts in a different place. B opens the file inside lab."],
} satisfies PredictionTask;
