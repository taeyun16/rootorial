import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";

type QuestionId =
  | "firmware-handoff"
  | "kernel-userspace-boundary"
  | "shell-origin"
  | "pid-one"
  | "first-failed-boundary";

export function LinuxBootConceptCheck({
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
      id: "firmware-handoff",
      hints: {
        "shell-history": t("명령 기록을 읽는 셸이 벌써 실행 중인가요?", "Is the shell that reads history running yet?"),
        "pid-list": t("프로세스 번호를 관리할 주체가 언제 시작하나요?", "When does the system that manages PIDs start?"),
      },
      review: { href: "#handoffs", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "펌웨어 뒤에 커널을 직접 넘기는 이 챕터의 모델에서, 다음 단계가 시작되려면 무엇이 있어야 할까요?",
        "In this chapter's model, firmware hands off directly to the kernel. What must be available next?",
      ),
      options: [
        { value: "shell-history", label: t("사용자의 셸 기록", "The user's shell history") },
        { value: "kernel-image", label: t("커널 이미지", "Kernel image") },
        { value: "pid-list", label: t("완성된 PID 목록", "A complete PID list") },
      ],
      correctAnswer: "kernel-image",
      answerLabel: t("정답: 커널 이미지", "Answer: a kernel image"),
      correctFeedback: t(
        "맞았습니다. 펌웨어가 하드웨어를 준비해도 실행할 커널 이미지가 없으면 Linux는 시작되지 않습니다.",
        "Right. Firmware can prepare the machine, but Linux cannot start without a kernel image to execute.",
      ),
      incorrectFeedback: t(
        "셸 기록과 PID는 사용자 공간이 시작된 뒤의 상태입니다. 먼저 실행할 커널 이미지가 필요합니다.",
        "Shell history and PIDs are later userspace state. A kernel image must be available first.",
      ),
    },
    {
      id: "kernel-userspace-boundary",
      hints: {
        "shell-ready": t("프롬프트를 출력하는 프로그램의 시작 기록이 있나요?", "Has the program that prints the prompt started?"),
        "firmware-only": t("커널이 직접 남긴 첫 줄을 찾아보세요.", "Find the first line printed by the kernel."),
      },
      review: { href: "#handoffs", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: isKo
        ? <><code>Linux version 6.x</code> 뒤에 <code>VFS: Unable to mount root fs</code>가 보입니다. 어디까지 진행된 상태일까요?</>
        : <><code>Linux version 6.x</code> is followed by <code>VFS: Unable to mount root fs</code>. How far did the system progress?</>,
      options: [
        { value: "shell-ready", label: t("셸 프롬프트까지 준비됨", "The shell prompt is ready") },
        { value: "firmware-only", label: t("펌웨어도 시작되지 않음", "Firmware never started") },
        { value: "kernel-only", label: t("커널만 확인됨", "Only kernel startup is confirmed") },
      ],
      correctAnswer: "kernel-only",
      answerLabel: t("정답: 커널 실행, 사용자 공간 전", "Answer: kernel running, before userspace"),
      correctFeedback: t(
        "맞았습니다. 커널 로그는 시작을 증명하지만 rootfs를 마운트하지 못하면 init을 읽어 사용자 공간을 열 수 없습니다.",
        "Right. The kernel log proves startup, but without a mounted rootfs it cannot load init and enter userspace.",
      ),
      incorrectFeedback: t(
        "Linux version 표식은 커널이 실행 중이라는 증거입니다. 그러나 rootfs 실패 뒤에는 init과 셸이 올 수 없습니다.",
        "The Linux version marker shows the kernel is running, but after a rootfs failure, init and the shell cannot start.",
      ),
    },
    {
      id: "shell-origin",
      hints: {
        "root-directory-name": t("디렉터리 이름이 프로그램을 실행할 수 있나요?", "Can a directory name launch a process?"),
        "firmware-clock": t("시계 설정 뒤 사용자 프로그램을 시작하는 주체는 누구인가요?", "Who starts user programs after clock setup?"),
      },
      review: { href: "#boot-lab", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: t(
        "커널과 init이 모두 실행 중인데 콘솔 프롬프트가 없습니다. 가장 직접적으로 확인할 설정은 무엇일까요?",
        "The kernel and init are both running, but there is no console prompt. Which setting should you inspect first?",
      ),
      options: [
        { value: "init-starts-shell", label: t("init의 콘솔 셸 실행 여부", "Whether init starts the console shell") },
        { value: "root-directory-name", label: t("/ 디렉터리 이름을 바꿨는지", "Whether the / directory was renamed") },
        { value: "firmware-clock", label: t("펌웨어 시계가 맞는지", "Whether the firmware clock is correct") },
      ],
      correctAnswer: "init-starts-shell",
      answerLabel: t("정답: init의 직렬 콘솔 셸 설정", "Answer: init's serial console shell setting"),
      correctFeedback: t(
        "맞았습니다. 정상 프롬프트는 커널 자체가 아니라 init이 콘솔에 시작한 /bin/sh에서 나옵니다.",
        "Right. The expected prompt comes from the /bin/sh that init starts on the console, not from the kernel itself.",
      ),
      incorrectFeedback: t(
        "init이 이미 실행 중이라는 표식을 사용하세요. 남은 경계는 init에서 콘솔 셸로 넘어가는 과정입니다.",
        "The marker shows init is already running. What remains is the step from init to the console shell.",
      ),
    },
    {
      id: "pid-one",
      hints: {
        "firmware": t("펌웨어가 프로세스 목록에 나타날까요?", "Would firmware appear in the process list?"),
        "kernel": t("커널이 시작한 첫 사용자 프로그램을 찾으세요.", "Locate the first userspace program started by the kernel."),
      },
      review: { href: "#handoffs", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: t(
        "다음 챕터에서 프로세스 트리를 볼 때 PID 1에서 시작하는 프로그램은 무엇일까요?",
        "When you inspect a process tree in the next chapter, which program begins at PID 1?",
      ),
      options: [
        { value: "firmware", label: t("펌웨어", "firmware") },
        { value: "kernel", label: t("커널", "kernel") },
        { value: "init", label: "init" },
      ],
      correctAnswer: "init",
      answerLabel: t("정답: init", "Answer: init"),
      correctFeedback: t(
        "맞았습니다. 커널이 시작한 첫 사용자 공간 프로세스인 init이 PID 1이 되고 이후 서비스를 낳습니다.",
        "Right. Init is the first userspace process started by the kernel, becomes PID 1, and launches later services.",
      ),
      incorrectFeedback: t(
        "펌웨어와 커널은 사용자 공간 프로세스가 아닙니다. PID 1은 커널이 실행한 init입니다.",
        "Firmware and the kernel are not userspace processes. PID 1 is init, launched by the kernel.",
      ),
    },
    {
      id: "first-failed-boundary",
      hints: {
        "kernel-decompression": t("이미 루트가 마운트됐다면 어디까지 성공했나요?", "What already worked if root was mounted?"),
        "firmware-handoff": t("펌웨어 다음에 나온 성공 로그를 찾아보세요.", "Look for successful steps after firmware."),
      },
      review: { href: "#diagnose", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: isKo
        ? <><code>VFS: Mounted root</code> 뒤에 <code>Failed to execute /sbin/init</code>가 보입니다. 처음 실패한 경계는 어디일까요?</>
        : <><code>VFS: Mounted root</code> is followed by <code>Failed to execute /sbin/init</code>. Which boundary failed first?</>,
      options: [
        { value: "kernel-decompression", label: t("커널 이미지 압축 해제", "Kernel image decompression") },
        { value: "init-exec", label: t("init 실행", "Launching init") },
        { value: "firmware-handoff", label: t("펌웨어에서 커널 인계", "Firmware-to-kernel handoff") },
      ],
      correctAnswer: "init-exec",
      answerLabel: t("정답: rootfs → init 실행 경계", "Answer: the step from rootfs to running init"),
      correctFeedback: t(
        "맞았습니다. rootfs 마운트 성공은 앞 경계를 통과했다는 증거이고, 다음 init 실행이 첫 실패입니다.",
        "Right. A mounted rootfs shows the earlier steps passed; running init is the first failure.",
      ),
      incorrectFeedback: t(
        "마지막 성공 표식부터 읽으세요. 커널과 rootfs는 이미 준비됐으므로 그 다음 init 실행을 확인해야 합니다.",
        "Start from the last successful marker. The kernel and rootfs are ready, so look at the next step: running init.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "TRACE THE HANDOFF",
        title: t(
          "프롬프트를 결과로 보고 그 앞의 경계를 설명하세요",
          "Read the prompt as evidence and explain the steps that led to it",
        ),
        description: t(
          "다섯 문제를 모두 맞히고 두 필수 활동을 마치면 챕터 완료 조건이 충족됩니다.",
          "Answer all five questions and finish both required activities to complete the chapter.",
        ),
        correct: t("경계를 정확히 읽었습니다", "You read the boot stages correctly"),
        incorrect: t("마지막 성공 표식을 확인하세요", "Check the last good marker"),
        checkAnswers: t("부팅 흐름 확인하기", "Check the boot flow"),
        completed: t(
          "이해 확인 완료 — 이제 두 활동의 완료 상태를 확인하세요.",
          "Concept check complete — now make sure both activities are done.",
        ),
        retry: t(
          "아직 섞인 경계가 있습니다. 각 로그에서 마지막으로 성공한 주체를 다시 찾으세요.",
          "Some steps are still mixed up. Find the last component that succeeded in each log.",
        ),
        idle: t(
          "다섯 답을 고른 뒤 부팅 흐름을 확인하세요.",
          "Choose all five answers, then check the boot flow.",
        ),
      }}
    />
  );
}
