import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";

type QuestionId =
  | "absolute-path"
  | "relative-path"
  | "permission-error"
  | "path-after-cd"
  | "error-evidence-scope";

export function LinuxConceptCheck({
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
      id: "absolute-path",
      hints: {
        "tilde": t("사용자가 바뀌면 ~가 가리키는 곳도 바뀔 수 있어요.", "A different user may have a different home directory."),
        "dot": t("cd로 이동하고 나서도 점 하나가 같은 곳을 가리킬까요?", "After cd, does the dot still point to the same directory?"),
      },
      review: { href: "#paths", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: t(
        "현재 위치와 관계없이 같은 파일을 가리키는 절대 경로는 어떤 문자로 시작할까요?",
        "Which character begins an absolute path that points to the same file regardless of your current directory?",
      ),
      options: [
        { value: "slash", label: "/" },
        { value: "dot", label: "." },
        { value: "tilde", label: "~" },
      ],
      correctAnswer: "slash",
      answerLabel: t("정답: /", "Answer: /"),
      correctFeedback: t(
        "맞았습니다. /는 파일시스템의 루트에서 경로를 시작합니다.",
        "Right. / starts the path at the filesystem root.",
      ),
      incorrectFeedback: t(
        ".은 현재 디렉터리, ~는 홈 디렉터리를 뜻합니다. 절대 경로는 루트인 /에서 시작합니다.",
        ". means the current directory and ~ means the home directory. An absolute path starts at the root, /.",
      ),
    },
    {
      id: "relative-path",
      hints: {
        "etc-directory": t("설정 파일이 있던 디렉터리로 이동했는지 pwd로 확인하세요.", "Use pwd to check if you changed into the configuration directory."),
        "root-directory": t("파일 이름 앞에 루트에서 시작한다는 표시가 있나요?", "Does the filename start with a root marker?"),
      },
      review: { href: "#paths", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: isKo
        ? <>현재 위치가 <code>/home/student</code>일 때 <code>cat readme.txt</code>는 어느 파일을 읽을까요?</>
        : <>When the current directory is <code>/home/student</code>, which file does <code>cat readme.txt</code> read?</>,
      options: [
        { value: "etc-directory", label: "/etc/readme.txt" },
        { value: "current-directory", label: "/home/student/readme.txt" },
        { value: "root-directory", label: "/readme.txt" },
      ],
      correctAnswer: "current-directory",
      answerLabel: <code>/home/student/readme.txt</code>,
      correctFeedback: t(
        "맞았습니다. /로 시작하지 않는 상대 경로는 현재 디렉터리를 기준으로 해석됩니다.",
        "Right. A relative path without a leading / is resolved from the current directory.",
      ),
      incorrectFeedback: t(
        "readme.txt는 상대 경로이므로 현재 위치 /home/student 뒤에 붙여 해석합니다.",
        "readme.txt is relative, so it is resolved beneath the current directory, /home/student.",
      ),
    },
    {
      id: "permission-error",
      hints: {
        "missing-file": t("같은 파일을 cat으로 읽을 수 있었나요?", "Could you read the same file with cat?"),
        "invalid-echo": t("내 디렉터리에서 같은 echo를 실행하면 어떻게 될까요?", "What happens if you repeat the echo command in your own directory?"),
      },
      review: { href: "#mental-model", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: isKo
        ? <><code>echo "change" &gt; /etc/os-release</code>가 권한 오류로 실패한 가장 직접적인 이유는 무엇일까요?</>
        : <>Why does <code>echo "change" &gt; /etc/os-release</code> fail with a permission error?</>,
      options: [
        { value: "missing-file", label: t("파일이 존재하지 않아서", "the file does not exist") },
        { value: "invalid-echo", label: t("echo는 파일에 쓸 수 없어서", "echo cannot write to files") },
        { value: "protected-file", label: t("student에게 이 파일의 쓰기 권한이 없어서", "student lacks write permission on this file") },
      ],
      correctAnswer: "protected-file",
      answerLabel: t("정답: 소유권과 쓰기 권한", "Answer: ownership and write permission"),
      correctFeedback: t(
        "맞았습니다. 실패는 파일이 보호되고 있다는 시스템 상태를 알려 줍니다.",
        "Right. The failure reveals that the file is protected by the system's ownership and permission rules.",
      ),
      incorrectFeedback: t(
        "파일은 존재하고 리다이렉션도 올바릅니다. 이 실습에서 student는 해당 파일을 쓰기용으로 열 수 없습니다. 소유자가 root라는 사실만으로 쓰기 가능 여부가 정해지지는 않습니다.",
        "The file exists and the redirection is valid. In this lab student cannot open this file for writing. Root ownership alone does not determine write access.",
      ),
    },
    {
      id: "path-after-cd",
      hints: {
        "filesystem-root": t("boot.log 앞에 /가 있는지 확인하세요.", "Does boot.log have a leading slash?"),
        "previous-directory": t("cd 직후 pwd로 확인한 위치에서 시작하세요.", "Start where pwd points immediately after cd."),
      },
      review: { href: "#paths", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: isKo
        ? <><code>cd /var/log</code> 다음에 <code>cat boot.log</code>를 실행하면 상대 경로는 어디에서 시작할까요?</>
        : <>After <code>cd /var/log</code>, where does the relative path in <code>cat boot.log</code> begin?</>,
      options: [
        { value: "new-working-directory", label: "/var/log/boot.log" },
        { value: "filesystem-root", label: "/boot.log" },
        { value: "previous-directory", label: "/home/student/boot.log" },
      ],
      correctAnswer: "new-working-directory",
      answerLabel: <code>/var/log/boot.log</code>,
      correctFeedback: t(
        "맞았습니다. cd가 프로세스의 현재 작업 디렉터리를 바꾸므로 이후 상대 경로의 기준도 함께 바뀝니다.",
        "Right. cd changes the process working directory, so later relative paths use the new location.",
      ),
      incorrectFeedback: t(
        "상대 경로는 명령을 실행하는 순간의 현재 작업 디렉터리에서 해석됩니다.",
        "A relative path is resolved from the working directory at the moment the command runs.",
      ),
    },
    {
      id: "error-evidence-scope",
      hints: {
        "file-is-corrupt": t("거부된 동작만으로 파일의 내용까지 알 수 있나요?", "Does denial of one operation tell you anything about the file contents?"),
        "command-never-ran": t("명령 처리 도중 어느 단계에서 거부 메시지가 나왔나요?", "At which point did the command report the denial?"),
      },
      review: { href: "#mental-model", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: t(
        "Permission denied가 직접 증명하는 범위를 가장 정확히 고르세요.",
        "Choose the most precise claim directly supported by Permission denied.",
      ),
      options: [
        { value: "file-is-corrupt", label: t("파일 내용이 손상됨", "The file contents are corrupt") },
        { value: "operation-denied-at-path", label: t("현재 자격으로 해당 경로의 연산이 거부됨", "The operation at that path was denied for the current credentials") },
        { value: "command-never-ran", label: t("명령 자체가 실행되지 않음", "The command itself never ran") },
      ],
      correctAnswer: "operation-denied-at-path",
      answerLabel: t("정답: 현재 자격·경로·연산의 거부", "Answer: denied for these credentials, this path, and this operation"),
      correctFeedback: t(
        "맞았습니다. 오류는 실패 경계를 좁혀 주지만 파일 손상이나 명령 미실행까지 증명하지는 않습니다.",
        "Right. The error narrows down where it failed, but it does not mean the file is corrupt or that the command never started.",
      ),
      incorrectFeedback: t(
        "오류 문구가 직접 보여 주는 사실만 주장하세요. 현재 사용자로 해당 경로의 연산이 거부됐다는 증거입니다.",
        "Claim only what the message directly shows: the operation at that path was denied for the current user.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "READ THE SYSTEM STATE",
        title: t(
          "명령을 외우기보다 경로와 오류의 규칙을 설명해 보세요",
          "Explain the rules behind paths and errors instead of memorizing commands",
        ),
        description: t(
          "다섯 문제를 모두 맞히고 필수 실습을 마치면 챕터를 완료할 수 있습니다.",
          "Answer all five questions and finish the required lab to complete this chapter.",
        ),
        correct: t("정답이에요", "Correct"),
        incorrect: t("다시 살펴봐요", "Take another look"),
        checkAnswers: t("답 확인하기", "Check answers"),
        completed: t(
          "이해 확인 완료 — 이제 실습 완료 상태를 확인하세요.",
          "Concept check complete — now confirm your lab status.",
        ),
        retry: t(
          "아직 연결되지 않은 규칙이 있습니다. 설명을 읽고 다시 답해 보세요.",
          "Some rules are still mixed up. Read the explanations and try again.",
        ),
        idle: t(
          "다섯 답을 고른 뒤 확인해 보세요.",
          "Choose all five answers, then check your work.",
        ),
      }}
    />
  );
}
