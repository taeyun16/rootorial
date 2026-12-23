import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  LINUX_CURRICULUM_SLUG,
  linuxChaptersEn,
  linuxChaptersKo,
} from "../../data/curriculum";
import { useLocale } from "../../features/localization/localization";
import { canCompleteMemoryChapter } from "../../features/linux-runtime/memory-and-virtual-addresses";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { LinuxMemoryConceptCheck } from "./LinuxMemoryConceptCheck";
import { LinuxMemoryDebuggerLab } from "./LinuxMemoryDebuggerLab";
import { LinuxVirtualMemoryLab } from "./LinuxVirtualMemoryLab";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "address-space", label: "프로세스별 주소 공간" },
    { id: "regions", label: "stack·heap·mmap" },
    { id: "translation", label: "VPN·offset·PTE" },
    { id: "tlb-fault", label: "TLB와 page fault" },
    { id: "memory-lab", label: "필수 주소 변환 실습" },
    { id: "incidents", label: "메모리 사례 디버깅" },
    { id: "real-linux", label: "실제 Linux 관찰 경계" },
    { id: "transfer", label: "저장장치로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "address-space", label: "Per-process address spaces" },
    { id: "regions", label: "Stack, heap, and mmap" },
    { id: "translation", label: "VPN, offset, and PTE" },
    { id: "tlb-fault", label: "TLB and page faults" },
    { id: "memory-lab", label: "Required translation lab" },
    { id: "incidents", label: "Debug memory incidents" },
    { id: "real-linux", label: "Real Linux boundary" },
    { id: "transfer", label: "Transfer to storage" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function LinuxMemoryChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? linuxChaptersKo : linuxChaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "memory-and-virtual-addresses");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [memoryLabComplete, setMemoryLabComplete] = useState(false);
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteMemoryChapter({
    memoryLabComplete,
    incidentsComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell linux-chapter-shell linux-memory-chapter-shell">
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
          <span className="chapter-runtime-status"><span className="status-dot" aria-hidden="true" /> {chapter.runtime}</span>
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
          <header className="lesson-hero linux-lesson-hero linux-memory-hero">
            <p className="eyebrow">{isKo ? "프로그램이 보는 주소와 실제 저장 위치" : "From a program address to physical memory"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}</p>
            <div className="lesson-number">05</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">
              {isKo ? (
                <>지난 장의 PID와 credentials는 <em>누가 접근하는가</em>를 정했습니다. 이제 같은 주소 숫자도 어느 프로세스가 요청했는지에 따라 다른 page table을 지나며, 커널은 그 mapping으로 격리와 의도적인 공유를 함께 만듭니다.</>
              ) : (
                <>The previous chapter's PID and credentials told you <em>who is making a request</em>. Here you see that the same address number is looked up in a different page table for each process, which is how the kernel provides both isolation and deliberate sharing.</>
              )}
            </p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("/proc/<pid>/maps 행의 범위, rwx, p/s, pathname을 보고 stack, heap, anonymous mapping, file-backed mapping을 가려낼 수 있고, mapping돼 있는 것과 지금 RAM에 올라와 있는 것을 구분할 수 있다.", "Classify stack, heap, anonymous, and file-backed mappings from the range, rwx, p/s, and pathname in /proc/<pid>/maps, and tell being mapped apart from being in RAM.")}</li>
                <li>{t("4 KiB page를 쓰는 학습용 모델에서 VA를 VPN과 offset으로 나누고, 그 프로세스의 PTE가 가리키는 frame에 같은 offset을 붙일 수 있다.", "In the 4 KiB teaching model, split a VA into a VPN and offset, then attach the same offset to the frame in that process's PTE.")}</li>
                <li>{t("TLB hit과 miss, page table 탐색, present와 권한 검사를 차례로 따라가고, TLB miss만으로는 page fault가 아닌 까닭을 설명할 수 있다.", "Trace TLB hits and misses, page-table walks, and present and permission checks, explaining why a TLB miss alone is not a page fault.")}</li>
                <li>{t("필요할 때 page를 주는 fault나 COW처럼 kernel이 처리하고 넘어가는 fault를, mapping이 없거나 권한이 없어 나는 fault와 구분하고, fork 뒤 첫 쓰기에서 frame이 어떻게 바뀌는지 예측할 수 있다.", "Tell faults the kernel can resolve, such as demand allocation and COW, apart from unmapped and protection faults, and predict how frames change on the first write after fork.")}</li>
                <li>{t("stack·heap·mmap의 수명을 읽되 주소 성장 방향이나 allocator 구현을 보편 규칙으로 오해하지 않고 file-backed mapping을 다음 저장장치 계층으로 연결할 수 있다.", "Read stack, heap, and mmap lifetimes without treating address-growth direction or allocator internals as universal rules, then connect file-backed mappings to the next storage layer.")}</li>
              </ul>
            </details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="address-space">
            <div className="margin-label">01 — PER-PROCESS ADDRESS SPACE</div>
            <h2>{t("주소 숫자는 PID의 주소 공간 안에서 해석됩니다", "An address number is interpreted inside a PID's address space")}</h2>
            <p>{t("프로그램의 load·store 명령은 가상 주소를 냅니다. CPU와 커널은 현재 프로세스의 page table을 써서 그 주소를 물리 frame으로 번역합니다. 그래서 부모와 자식이 모두 0x4018을 출력해도 같은 물리 저장소라고 단정할 수 없습니다. 서로 다른 frame일 수도 있고, shared mapping이나 COW 첫 쓰기 전처럼 같은 frame을 의도적으로 가리킬 수도 있습니다.", "A program's load and store instructions produce virtual addresses. The CPU and kernel use the current process's page table to translate each address into a physical frame. So when a parent and a child both print 0x4018, that does not prove they use the same physical memory. Their PTEs may point to different frames, or intentionally share one through a shared mapping or before the first COW write.")}</p>
            <div className="memory-address-space-figure" role="group" aria-label={t("같은 가상 주소의 프로세스별 번역", "Process-specific translation of the same virtual address")}>
              <article><span>PID 420</span><strong>VA 0x4018</strong><p>PTE[0x4] → F7</p></article>
              <span aria-hidden="true">≠ / =</span>
              <article><span>PID 421</span><strong>VA 0x4018</strong><p>PTE[0x4] → F7 {t("또는", "or")} F12</p></article>
              <span aria-hidden="true">→</span>
              <article><span>{t("물리 저장소", "PHYSICAL STORAGE")}</span><strong>{t("PTE가 결정", "PTE decides")}</strong><p>{t("주소 숫자만으로는 모름", "Not known from VA alone")}</p></article>
            </div>
            <div className="concept-callout memory-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t("프로그램과 실행 중인 프로세스, fork로 생긴 부모·자식, PID와 프로세스 credentials를 이해하면 충분합니다. 이번 장은 각 프로세스에 독립적인 주소 번역 상태를 더합니다.", "You need to know the difference between a program and a running process, how fork creates a parent and a child, and what PIDs and process credentials are. This chapter adds one more thing each process owns: its own address translation.")}</p>
                <PreviousChapterLink />
              </div>
            </div>
            <details className="memory-prediction-answer">
              <summary>{t("예측: fork 직후 부모와 자식의 heap 주소와 값이 같다면 전체 heap이 이미 두 번 복사됐을까요?", "Predict: if parent and child heap addresses and values match immediately after fork, was the entire heap already copied twice?")}</summary>
              <p>{t("그렇지 않습니다. 각자는 독립 주소 공간을 가지지만 private page의 PTE가 같은 frame을 COW로 가리킬 수 있습니다. 첫 쓰기에서 해당 page만 새 frame으로 분리합니다.", "No. Each process has an independent address space, while private-page PTEs may point to the same frame through COW. The first write separates only that page into a new frame.")}</p>
            </details>
          </section>

          <section className="article-section" id="regions">
            <div className="margin-label">02 — VIRTUAL MEMORY AREAS</div>
            <h2>{t("maps는 가상 영역의 규칙을 보여 줍니다", "maps shows the rules of each virtual region")}</h2>
            <p>{t("/proc/<pid>/maps의 행마다 [start, end) 가상 주소 범위, read·write·execute 권한, private/shared 구분, file offset, pathname이 적혀 있습니다. 아래의 주소, page 크기, frame 번호는 계산을 위한 학습용 예시이고 ASLR이나 실제의 여러 page 크기는 생략했습니다. 특히 maps에는 물리 frame 번호도, 각 page가 지금 RAM에 있는지도 나오지 않습니다.", "Each /proc/<pid>/maps row records a [start, end) virtual range, read/write/execute permissions, private/shared flag, file offset, and pathname. The addresses, page size, and frame IDs below are teaching examples for calculation; they omit ASLR and the range of real page sizes. Note that maps shows neither physical frame numbers nor whether each page is currently in RAM.")}</p>
            <div className="memory-maps-card">
              <pre aria-label={t("교육용 proc maps 예시", "Teaching proc maps example")}>{`00001000-00003000 r-xp 00000000 08:01 120 /opt/demo
00004000-00005000 rw-p 00000000 00:00   0 [heap]
00005000-00006000 rw-p 00000000 00:00   0
00007000-00008000 rw-p 00000000 00:00   0 [stack]`}</pre>
              <dl>
                <div><dt>rwx</dt><dd>{t("VMA가 허용하는 접근 종류", "Access kinds permitted by the VMA")}</dd></div>
                <div><dt>p / s</dt><dd>{t("private(COW)인지 shared인지", "Private (COW) or shared")}</dd></div>
                <div><dt>offset · path</dt><dd>{t("file-backed byte 범위의 출발점", "Start of a file-backed byte range")}</dd></div>
                <div><dt>{t("빈 pathname", "NO PATH")}</dt><dd>{t("파일에 기대지 않는 anonymous mapping. 아래 실습의 page 0x5가 여기에 있습니다", "An anonymous mapping, backed by no file. Page 0x5 in the lab below lives here")}</dd></div>
                <div><dt>{t("표에 없음", "NOT SHOWN")}</dt><dd>{t("PTE, PFN, 지금 RAM에 있는지", "PTE, PFN, or whether the page is in RAM")}</dd></div>
              </dl>
            </div>
            <div className="memory-region-grid">
              <article><span>stack</span><strong>{t("함수 호출 동안", "Lives for one call")}</strong><p>{t("return하면 그 stack frame은 끝난 것으로 봅니다. 지역 변수가 늘 RAM의 stack에 놓인다고 가정하지는 마세요.", "The stack frame is done once the function returns. Do not assume every local variable actually lives on the stack in RAM.")}</p></article>
              <article><span>heap</span><strong>{t("allocator가 관리", "Managed by the allocator")}</strong><p>{t("malloc/free로 관리하지만, brk를 쓸지 anonymous mmap을 쓸지는 allocator가 정합니다. free한다고 VMA가 바로 사라지는 것도 아닙니다.", "malloc and free manage it, but the allocator decides whether to use brk or anonymous mmap. free does not necessarily remove a VMA right away.")}</p></article>
              <article><span>mmap</span><strong>{t("munmap할 때까지", "Lives until munmap")}</strong><p>{t("munmap하거나 프로세스가 끝날 때까지 남고, anonymous인지 file-backed인지, private인지 shared인지를 만들 때 정합니다.", "It lasts until munmap or process exit. Whether it is anonymous or file-backed, private or shared, is set when it is created.")}</p></article>
            </div>
          </section>

          <section className="article-section" id="translation">
            <div className="margin-label">03 — VPN + OFFSET → PTE → FRAME</div>
            <h2>{t("page table은 VPN만 바꾸고 offset은 그대로 둡니다", "The page table replaces the VPN and keeps the offset")}</h2>
            <p>{t("이 장은 4 KiB=4096 byte page를 고정한 교육 모델입니다. 0x4018 ÷ 0x1000에서 VPN은 0x4, page 내부 offset은 0x018입니다. 현재 PID의 PTE[0x4]가 frame 7을 가리키면 물리 주소는 7×0x1000+0x018=0x7018입니다. 실제 architecture는 여러 page 크기와 다단계 page table을 사용할 수 있지만 이 분해 원리는 같습니다.", "This chapter fixes pages at 4 KiB=4096 bytes as a teaching model. Dividing 0x4018 by 0x1000 yields VPN 0x4 and in-page offset 0x018. If the current PID's PTE[0x4] points to frame 7, the physical address is 7×0x1000+0x018=0x7018. Real architectures can use multiple page sizes and multilevel page tables, but this decomposition remains the same.")}</p>
            <div className="memory-translation-equation" aria-label={t("가상 주소 0x4018 번역", "Translation of virtual address 0x4018")}>
              <span><small>VA</small><strong>0x4 | 018</strong></span>
              <span aria-hidden="true">→</span>
              <span><small>PTE[VPN 0x4]</small><strong>frame 0x7 · r-- · COW</strong></span>
              <span aria-hidden="true">→</span>
              <span><small>PA</small><strong>0x7 | 018</strong></span>
            </div>
            <p>{t("PTE에는 frame 말고도 present 여부와 read/write/execute 권한이 있습니다. VMA가 rw-p여도 fork 직후에는 COW를 위해 private page의 PTE가 쓰기 금지일 수 있습니다. 그래서 VMA가 허락하는 것과 PTE의 지금 상태를 하나의 \"쓰기 가능\" 값으로 합치지 않습니다.", "A PTE carries present and read/write/execute state in addition to the frame. Even when a VMA says rw-p, a private page's current PTE may be write-protected after fork to implement COW. That is why you must not merge what the VMA allows and what the PTE currently says into a single \"writable\" value.")}</p>
          </section>

          <section className="article-section" id="tlb-fault">
            <div className="margin-label">04 — TLB · WALK · FAULT</div>
            <h2>{t("cache miss, page fault, 치명적 오류는 서로 다른 일입니다", "Cache misses, page faults, and fatal errors are different events")}</h2>
            <ol className="memory-access-pipeline">
              <li><span>01</span><strong>TLB lookup</strong><p>{t("TLB에 있으면(hit) 저장해 둔 PTE 정보를 바로 씁니다. TLB는 주소 변환을 저장할 뿐 데이터 cache가 아닙니다.", "On a TLB hit, the cached PTE information is reused right away. The TLB caches translations, not data.")}</p></li>
              <li><span>02</span><strong>page-table walk</strong><p>{t("TLB에 없으면(miss) 지금 프로세스의 page table에서 VPN을 찾습니다. PTE가 present이면 TLB를 채우고 그대로 계속합니다.", "On a TLB miss, the current process's page table is walked for the VPN. If the PTE is present, it fills the TLB and execution continues.")}</p></li>
              <li><span>03</span><strong>present · permission</strong><p>{t("PTE가 present가 아니거나 허용되지 않은 write/execute라면 CPU가 page fault를 일으켜 kernel에 넘깁니다.", "If the entry is not present, or the write or execute is not allowed, the CPU raises a page fault and hands it to the kernel.")}</p></li>
              <li><span>04</span><strong>resolve or signal</strong><p>{t("demand allocation·file load·COW는 커널이 해결하고 명령을 재개할 수 있습니다. 유효 VMA가 없거나 정책상 복구할 수 없으면 signal로 이어질 수 있습니다.", "The kernel can resolve demand allocation, file loading, or COW and resume the instruction. If no valid VMA covers the address, or the access violates protection in a way the kernel cannot resolve, the process receives a signal.")}</p></li>
            </ol>
            <details className="memory-prediction-answer">
              <summary>{t("예측: page fault가 발생했다면 프로그램 버그가 확정일까요?", "Predict: does a page fault prove the program has a bug?")}</summary>
              <p>{t("아닙니다. 첫 접근의 demand paging과 COW 첫 쓰기도 정상 실행 경로의 page fault입니다. 커널이 fault 원인과 VMA 규칙을 검사한 뒤 복구 또는 signal을 결정합니다.", "No. Demand paging on first access and the first COW write are normal execution paths that use page faults. The kernel checks the cause and VMA rule before choosing recovery or a signal.")}</p>
            </details>
          </section>

          <div id="memory-lab" className="lab-entry"><LinuxVirtualMemoryLab onCompletionChange={setMemoryLabComplete} /></div>

          <section className="article-section" id="incidents">
            <div className="margin-label">06 — DEBUG MEMORY INCIDENTS</div>
            <h2>{t("주소 숫자만 고치지 말고 주소 변환의 단계를 바로잡습니다", "Fix the translation steps, not just the address numbers")}</h2>
            <p>{t("다음 활동은 VPN과 offset 계산, TLB miss 추적, COW 뒤의 PTE와 값, maps와 RAM에 있는 page 수를 입력받습니다. 일부 값만 맞거나 ‘더 넓게 허용’한 상태는 통과하지 않습니다. 모든 계산은 VM 없이 브라우저 안에서 돌아가므로, network나 WebAssembly가 실패해도 챕터를 마칠 수 있습니다.", "The next activity collects VPN and offset calculations, a TLB-miss trace, post-COW PTEs and values, and maps-versus-residency counts. Partial answers do not pass, and neither do states that simply allow everything. Everything is computed in the page with no VM, so a network or WebAssembly failure cannot block completion.")}</p>
            <LinuxMemoryDebuggerLab onCompletionChange={setIncidentsComplete} />
          </section>

          <section className="article-section linux-real-bridge" id="real-linux">
            <div className="margin-label">07 — REAL LINUX BOUNDARY</div>
            <h2>{t("실제 관찰은 선택 사항이며 PFN을 약속하지 않습니다", "Real observation is optional and does not promise PFNs")}</h2>
            <p>{t("필수 실습의 frame 번호는 학습용입니다. /proc/self는 파일을 여는 프로세스를 가리키므로 sed와 grep이 서로 다른 프로세스를 보게 됩니다. 아래에서는 셸 PID($$)를 고정해 같은 셸의 VMA 및 VmSize·VmRSS를 관찰합니다. maps만으로는 page마다 RAM에 있는지나 PFN을 알 수 없습니다. /proc/self/pagemap의 PFN 정보는 보안 때문에 막혀 있을 수 있으니, 이 챕터는 완료하는 데 관리자 권한을 요구하지 않습니다.", "Frame numbers in the required lab are teaching-only. /proc/self refers to the process opening the file, so sed and grep would see different processes. Use the shell PID ($$) below to inspect one shell’s VMAs, VmSize and VmRSS. The maps file alone does not reveal per-page residency or PFNs. PFN information in /proc/self/pagemap may be security-restricted, so this chapter never requires elevated privileges for completion.")}</p>
            <pre className="memory-observation-command" aria-label={t("선택 Linux 관찰 명령", "Optional Linux observation commands")}>{`$ pid=$$
$ sed -n '1,12p' /proc/"$pid"/maps
$ grep -E 'Vm(Size|RSS)' /proc/"$pid"/status
$ getconf PAGESIZE`}</pre>
            <p>{t("출력 주소, 크기와 순서는 kernel, architecture, ASLR, allocator에 따라 달라집니다. stack은 흔히 낮은 주소 쪽으로, 전통적 brk heap은 높은 주소 쪽으로 자라지만 이를 모든 platform과 allocation의 보편 법칙으로 사용하지 마세요.", "Output addresses, sizes, and ordering vary with the kernel, architecture, ASLR, and allocator. Stacks commonly grow toward lower addresses and traditional brk heaps toward higher ones, but do not treat that as a universal rule for every platform and allocation.")}</p>
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">08 — TRANSFER TO STORAGE</div>
            <h2>{t("file-backed VA를 계산하면 다음 질문은 byte가 어디에서 오는가입니다", "After computing a file-backed VA, ask where its bytes come from")}</h2>
            <p>{t("maps 행이 0x2000에서 시작하고 file offset이 0x1000이라면 VA 0x2340의 file offset은 0x1000+(0x2340−0x2000)=0x1340입니다. 첫 접근은 그 file-backed page를 읽는 fault를 만들 수 있습니다. 그러나 그 byte가 어느 장치 block에 있는지, pathname이 어떤 inode를 가리키고 어느 mount를 통과하는지는 page table이 답하지 않습니다. 다음 장이 그 저장 계층을 연결합니다.", "If a maps row begins at 0x2000 with file offset 0x1000, VA 0x2340 corresponds to file offset 0x1000+(0x2340−0x2000)=0x1340. The first access may cause a page fault while that file-backed page is loaded. But the page table cannot say which device block contains the byte, which inode the pathname names, or which mount is crossed. The next chapter connects that storage layer.")}</p>
            <div className="memory-transfer-task">
              <strong>{t("전이 과제", "TRANSFER TASK")}</strong>
              <p>{t("file-backed maps 행 하나를 보고 VA의 file offset과 private/shared 여부를 계산한 뒤, ‘pathname → mount → directory entry → inode → block’ 가운데 page table 다음에 알아야 할 것을 한 문장으로 적어 보세요.", "Given one file-backed maps row, compute the VA's file offset and whether it is private or shared, then write one sentence on what you need to know next along pathname → mount → directory entry → inode → block.")}</p>
            </div>
          </section>

          <section className="article-section concept-check-section" id="check">
            <div className="margin-label">09 — CHECK</div>
            <LinuxMemoryConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
          </section>

          <section className="chapter-finish">
            <p className="eyebrow">CHECKPOINT</p>
            <h2>{t("이제 VA에서 frame까지 모든 단계를 설명할 수 있습니다", "You can now explain every step from a VA to a frame")}</h2>
            <p>{t("주소 번역과 COW·demand fault를 직접 실행하고, 네 오진을 수치와 상태로 수리하며 다섯 개념을 연결했다면 목표를 달성했습니다.", "If you ran translation, COW, and demand faults yourself, fixed four misdiagnoses by working out the numbers and state, and connected all five concepts, you have met the goals.")}</p>
            <div className="memory-completion-checklist" role="status" aria-live="polite">
              <span className={memoryLabComplete ? "is-complete" : undefined}>{memoryLabComplete ? "✓" : "○"} {t("주소 변환·COW 실습", "Translation and COW lab")}</span>
              <span className={incidentsComplete ? "is-complete" : undefined}>{incidentsComplete ? "✓" : "○"} {t("메모리 4문제", "Four memory incidents")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("이해 확인 5문제", "Five concept questions")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: memoryLabComplete, followUp: incidentsComplete, quiz: conceptsMastered }}
              curriculumSlug={LINUX_CURRICULUM_SLUG}
              slug="memory-and-virtual-addresses"
              canComplete={canComplete}
              lockedMessage={t("주소 변환 실습, 메모리 사례 네 개와 이해 확인 다섯 문제를 모두 마치면 완료할 수 있습니다.", "Finish the translation lab, all four memory incidents, and all five concept questions to complete the chapter.")}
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
      href: "#translation",
      topic: ["페이지 안의 위치와 물리 주소", "page offsets and physical addresses"],
      example: ["한 페이지가 100칸인 모형에서 0부터 세면 주소 107은 1번 페이지의 7번 칸입니다. 이 페이지가 3번 프레임에 연결되면 같은 7번 칸, 즉 주소 307을 읽습니다.", "In a model with 100 slots per page, counting from zero, address 107 is slot 7 of page 1. If it maps to frame 3, read the same slot 7 at address 307."],
    },
    prompt: ["페이지 크기는 4096바이트입니다. 가상 주소 4105가 속한 페이지는 물리 프레임 2에 연결됩니다. 번호가 0부터 시작할 때 물리 주소를 10진수로 적으세요.", "Pages contain 4096 bytes. The page containing virtual address 4105 maps to physical frame 2. Numbering starts at zero. Give the physical address in decimal."],
    answer: 8201,
    reasons: [
      ["프레임 시작 주소에 가상 주소 전체를 더한다.", "Add the entire virtual address to the frame start."],
      ["프레임 시작 주소에 페이지 안의 거리만 더한다.", "Add only the offset within the page to the frame start."],
    ],
    correct: 1,
    hint: ["4105는 가상 페이지의 시작점 4096에서 얼마나 떨어져 있나요?", "How far is 4105 from the virtual page start at 4096?"],
    explanation: ["페이지 안의 거리는 9입니다. 2 × 4096 + 9 = 8201입니다.", "The offset is 9. The address is 2 × 4096 + 9 = 8201."],
  },
  title: ["같은 주소가 같은 바이트를 가리킬까요?", "Does the same address reach the same byte?"],
  prompt: ["페이지 크기는 4096바이트입니다. 가상 주소 4100을 읽습니다. 각 프로세스에서 페이지 1이 아래 프레임으로 연결될 때 물리 주소를 10진수로 적으세요. 번호는 0부터 시작합니다.", "Pages contain 4096 bytes. Read virtual address 4100. Page 1 maps to the frame shown for each process. Enter the physical address in decimal. Numbering starts at zero."],
  scenarios: [
    { condition: ["프로세스 A · 프레임 0", "Process A · frame 0"], answer: 4 },
    { condition: ["프로세스 B · 프레임 2", "Process B · frame 2"], answer: 8196 },
  ],
  example: {
    question: ["페이지 크기가 16바이트이고 주소는 0부터 시작합니다. 가상 주소 35는 해당 페이지 시작점에서 몇 바이트 떨어져 있을까요?", "Pages hold 16 bytes and addresses start at 0. How many bytes into its page is virtual address 35?"],
    choices: ["2", "3"],
    correct: 1,
    hint: ["2는 앞에 놓인 전체 페이지 수입니다. 35에서 그 페이지들이 차지하는 바이트 수를 빼세요.", "Two counts the full pages before this one. Subtract their total size in bytes from 35."],
    explanation: ["35 = 2 × 16 + 3입니다. 프레임이 달라져도 페이지 안의 거리 3은 유지됩니다.", "35 = 2 × 16 + 3. The offset of 3 stays the same when the frame changes."],
  },
  commonMistake: {
    values: [0, 8192],
    hint: ["이 주소는 프레임이 시작되는 곳입니다. 가상 주소가 페이지 시작점에서 얼마나 떨어져 있나요?", "This is the start of the frame. How far is the virtual address from the beginning of its page?"],
  },
  hint: ["4100에서 첫 페이지 크기를 빼면 페이지 안의 위치가 나옵니다. 이 값은 주소 변환 후에도 같습니다.", "Subtract the first page's size from 4100 to find the offset. Translation preserves this offset."],
  explanation: ["두 경우 모두 4바이트 안쪽입니다. A는 0 + 4, B는 2 × 4096 + 4가 됩니다.", "The offset stays at 4 bytes. A maps to 0 + 4 and B to 2 × 4096 + 4."],
} satisfies PredictionTask;
