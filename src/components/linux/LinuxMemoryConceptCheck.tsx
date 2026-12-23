import { linuxMemoryQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";

type QuestionId = keyof typeof linuxMemoryQuestions;

export function LinuxMemoryConceptCheck({
  onMasteryChange,
}: {
  onMasteryChange: (mastered: boolean) => void;
}) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const { recordAnswers } = useLearningAnalytics();

  const questions: Array<ConceptQuestionSpec<QuestionId>> = [
    {
      id: "address-translation",
      hints: {
        "offset-selects-page-table": t("한 페이지 안에서 바이트를 고르는 부분은 어디인가요?", "Which part selects a byte within one page?"),
        "whole-address-becomes-frame": t("페이지 안의 위치도 번역할 필요가 있나요?", "Does the offset inside a page need translation?"),
      },
      review: { href: "#translation", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "4 KiB page 모델에서 가상 주소를 물리 주소로 바꿀 때 무엇이 바뀌고 무엇이 그대로일까요?",
        "In the 4 KiB-page model, what changes and what stays unchanged when translating a virtual address?",
      ),
      options: [
        { value: "vpn-to-frame-offset-unchanged", label: t("VPN을 frame으로 바꾸고 page offset은 유지", "Replace the VPN with a frame; keep the page offset") },
        { value: "offset-selects-page-table", label: t("offset으로 page table entry를 선택", "Use the offset to select the page-table entry") },
        { value: "whole-address-becomes-frame", label: t("가상 주소 전체가 frame 번호로 바뀜", "Convert the entire virtual address into a frame number") },
      ],
      correctAnswer: linuxMemoryQuestions["address-translation"].correctAnswer,
      answerLabel: t("정답: VPN → frame, offset 보존", "Answer: VPN → frame, offset preserved"),
      correctFeedback: t("맞았습니다. page table은 가상 page 번호(VPN)를 frame 번호로 바꾸고, page 안의 위치인 offset은 그대로 붙입니다.", "Right. The page table maps the virtual page number to a frame number; the offset within the page is carried over unchanged."),
      incorrectFeedback: t("VA를 page 크기로 나눠 VPN과 offset을 먼저 분리하세요. PTE lookup에는 VPN을 쓰며 offset은 frame 안의 같은 byte 위치입니다.", "First split the VA into a VPN and offset using the page size. The VPN selects the PTE; the offset is the same byte position inside the frame."),
    },
    {
      id: "process-isolation",
      hints: {
        "same-va-means-same-frame": t("두 프로세스가 쓰는 페이지 표부터 비교하세요.", "Compare the page tables used by the processes."),
        "pid-does-not-affect-mapping": t("주소 공간을 전환하면 어느 표를 읽을까요?", "Which mapping is consulted after switching address spaces?"),
      },
      review: { href: "#address-space", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: t(
        "PID 420과 PID 421이 둘 다 0x4018을 읽습니다. 주소 숫자만 보고 무엇을 결론 내릴 수 있을까요?",
        "PID 420 and PID 421 both read 0x4018. What can you conclude from the address number alone?",
      ),
      options: [
        { value: "same-va-means-same-frame", label: t("같은 VA이면 항상 같은 물리 frame", "The same VA always means the same physical frame") },
        { value: "pid-does-not-affect-mapping", label: t("PID는 mapping 해석과 무관함", "The PID does not affect how the address is mapped") },
        { value: "same-va-can-map-different-frames", label: t("페이지 표에 따라 다른 프레임 가능", "The address alone cannot tell us whether they share a frame") },
      ],
      correctAnswer: linuxMemoryQuestions["process-isolation"].correctAnswer,
      answerLabel: t("정답: 같은 VA도 프로세스별 PTE가 다를 수 있음", "Answer: the same VA can have process-specific PTEs"),
      correctFeedback: t("맞았습니다. 주소는 각 프로세스의 주소 공간 안에서 읽습니다. shared mapping이거나 COW로 아직 복사되기 전이라면 같은 frame일 수도 있으니 PTE를 확인해야 합니다.", "Right. An address is read within one process's address space. A shared mapping, or a COW page that has not been written yet, can still share a frame, so check the PTE."),
      incorrectFeedback: t("같은 VA라고 늘 같은 frame이거나 늘 다른 frame인 것은 아닙니다. 어느 프로세스의 page table을 쓰는지가 주소 변환에 들어갑니다.", "The same VA is not always the same frame, nor always a different one. Which process's page table is used is part of the translation."),
    },
    {
      id: "page-fault",
      hints: {
        "page-fault-always-kills-process": t("요청한 영역이 유효한 경우를 생각해 보세요.", "What if the requested region is valid?"),
        "every-tlb-miss-is-page-fault": t("변환 캐시에 없어도 페이지 표에는 있을 수 있나요?", "Could the mapping be in the page table despite a cache miss?"),
      },
      review: { href: "#tlb-fault", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "TLB에 이 주소의 변환이 없지만, PTE는 present=1이고 read를 허용합니다. 다음은?",
        "A translation is absent from the TLB, but the PTE has present=1 and permits reading. What happens next?",
      ),
      options: [
        { value: "page-fault-always-kills-process", label: t("바로 SIGSEGV로 프로세스가 끝남", "The process is killed immediately with SIGSEGV") },
        { value: "tlb-miss-is-not-page-fault", label: t("페이지 표 조회 후 TLB 채움", "Walk the table and fill the TLB") },
        { value: "every-tlb-miss-is-page-fault", label: t("모든 TLB miss는 page fault", "Every TLB miss is a page fault") },
      ],
      correctAnswer: linuxMemoryQuestions["page-fault"].correctAnswer,
      answerLabel: t("정답: TLB miss ≠ page fault", "Answer: TLB miss ≠ page fault"),
      correctFeedback: t("맞았습니다. TLB는 주소 변환을 저장해 두는 cache입니다. miss가 나면 page table을 찾아보지만, PTE가 present이고 접근이 허용되면 fault 없이 계속합니다.", "Right. The TLB caches address translations. A miss triggers a page-table walk, and if the PTE is present and allows the access, execution continues without a fault."),
      incorrectFeedback: t("TLB miss와, PTE가 present가 아니거나 권한이 없는 상태를 나누세요. page fault라도 demand paging이나 COW라면 kernel이 처리하고 명령을 다시 실행할 수 있습니다.", "Separate a TLB miss from a PTE that is not present or does not allow the access. Even a page fault may be handled by demand paging or COW, after which the instruction resumes."),
    },
    {
      id: "region-lifetime",
      hints: {
        "maps-shows-only-resident-pages": t("예약한 영역에 아직 접근하지 않았다면요?", "What if the region is reserved but untouched?"),
        "maps-is-physical-memory-layout": t("표시된 주소가 어느 프로세스 기준인지 살펴보세요.", "Whose address space do the displayed ranges describe?"),
      },
      review: { href: "#regions", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: isKo
        ? <><code>/proc/421/maps</code>에 16 KiB heap VMA가 보입니다. 이 정보만으로 알 수 없는 것은?</>
        : <>A 16 KiB heap VMA appears in <code>/proc/421/maps</code>. What cannot be inferred from this alone?</>,
      options: [
        { value: "maps-shows-only-resident-pages", label: t("VMA의 가상 주소 범위와 permission", "The VMA's virtual-address range and permissions") },
        { value: "maps-shows-vmas-not-residency", label: t("각 page가 지금 물리 RAM에 올라와 있는지", "Whether each page is currently in physical RAM") },
        { value: "maps-is-physical-memory-layout", label: t("mapping이 private인지 shared인지", "Whether the mapping is private or shared") },
      ],
      correctAnswer: linuxMemoryQuestions["region-lifetime"].correctAnswer,
      answerLabel: t("정답: maps는 VMA 목록이지, RAM에 무엇이 있는지 보여 주지 않음", "Answer: maps lists VMAs; it does not show what is in RAM"),
      correctFeedback: t("맞았습니다. maps는 범위, 권한, private/shared, 파일 정보처럼 VMA에 정해진 것을 보여 줄 뿐, PTE나 frame, page가 지금 RAM에 있는지는 보여 주지 않습니다.", "Right. maps shows what each VMA allows, such as its range, permissions, private/shared flag, and file; it does not show PTEs, frames, or which pages are in RAM right now."),
      incorrectFeedback: t("maps 행의 범위와 rwxp는 가상 mapping에 정한 규칙입니다. mapping된 가상 크기를 실제로 RAM을 차지한 크기와 같다고 보지 마세요.", "The range and rwxp fields in a maps row describe the virtual mapping. Do not equate the mapped size with the memory actually resident in RAM."),
    },
    {
      id: "copy-on-write",
      hints: {
        "write-changes-parent-page": t("자식이 쓰기 직전의 보호 비트를 확인하세요.", "Check the protection bit before the child writes."),
        "fork-copies-all-pages-eagerly": t("쓰기 전 두 항목의 프레임 번호를 비교하세요.", "Compare the frame numbers before either process writes."),
      },
      review: { href: "#memory-lab", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "fork 직후 부모와 자식이 private heap page를 COW로 공유합니다. 자식이 그 page에 처음 쓰면?",
        "Immediately after fork, parent and child share a private heap page through COW. What happens on the child's first write?",
      ),
      options: [
        { value: "write-changes-parent-page", label: t("공유하던 frame에 그대로 써서 부모의 값도 바뀜", "It writes the shared frame, so the parent's value changes too") },
        { value: "fork-copies-all-pages-eagerly", label: t("fork할 때 이미 주소 공간 전체를 복사해 둠", "The whole address space was already copied at fork") },
        { value: "first-write-copies-that-page", label: t("그 page만 복사하고 자식의 PTE가 새 frame을 가리키게 함", "Only that page is copied, and the child's PTE points to the new frame") },
      ],
      correctAnswer: linuxMemoryQuestions["copy-on-write"].correctAnswer,
      answerLabel: t("정답: 첫 쓰기 때 그 private page만 따로 복사", "Answer: the first write copies only that private page"),
      correctFeedback: t("맞았습니다. 쓰기 금지 때문에 난 fault를 kernel이 COW로 처리합니다. 자식에게 새 frame을 주고, 부모의 PTE와 값은 그대로 둔 채 명령을 다시 실행합니다.", "Right. The kernel handles the write-protection fault with COW: it gives the child its own frame, leaves the parent's PTE and value alone, and resumes the instruction."),
      incorrectFeedback: t("fork 뒤 두 프로세스의 주소 공간은 따로지만, 처음에는 물리 page를 함께 씁니다. 복사는 heap 전체가 아니라 쓰기가 일어난 private page 하나씩, 필요할 때 합니다.", "After fork, the two address spaces are separate but start out sharing physical pages. Copying is deferred and happens one written private page at a time, not for the whole heap."),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "TRACE VA → PTE → FRAME",
        title: t("주소 공간, TLB, fault를 연결하세요", "Connect address spaces, the TLB, and page faults"),
        description: t("다섯 문제와 활동 두 개를 모두 마치면 챕터를 완료할 수 있습니다.", "Finish all five questions and both activities to complete the chapter."),
        correct: t("메모리의 단계를 정확히 읽었습니다", "You read each memory step correctly"),
        incorrect: t("VA부터 frame까지 다시 추적하세요", "Trace again from the VA to the frame"),
        checkAnswers: t("메모리 판단 확인하기", "Check the memory decisions"),
        completed: t("이해 확인 완료 — 두 활동의 완료 상태를 확인하세요.", "Concept check complete — now make sure both activities are done."),
        retry: t("주소 공간, VPN·offset, PTE present·권한, frame 순서로 다시 분리하세요.", "Separate the address space, VPN and offset, PTE present and permissions, then the frame."),
        idle: t("다섯 답을 고른 뒤 translation과 fault 순서를 확인하세요.", "Choose all five answers, then check the translation and fault sequence."),
      }}
    />
  );
}
