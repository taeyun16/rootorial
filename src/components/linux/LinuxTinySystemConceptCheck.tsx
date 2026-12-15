import { linuxTinySystemQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";

type QuestionId = keyof typeof linuxTinySystemQuestions;

export function LinuxTinySystemConceptCheck({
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
      id: "artifact-runtime-boundary",
      hints: {
        "runtime-state-persisted-in-image": t("다시 부팅할 때 새로 배정되는 값은 무엇인가요?", "Which values are assigned afresh on boot?"),
        "kernel-config-creates-binaries": t("커널 설정만으로 사용자 프로그램 파일이 생기나요?", "Does a kernel setting supply a userspace binary?"),
      },
      review: { href: "#artifact-runtime", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: isKo
        ? <><code>kernel</code>은 initramfs를 풀었지만 이 예시의 <code>/init</code>을 찾지 못했습니다. 만들어 두는 파일(artifact)과 실행 중에 생기는 상태를 구분한 수리는 무엇일까요?</>
        : <>The <code>kernel</code> unpacked the initramfs but could not find this example&apos;s <code>/init</code>. Which repair respects the boundary between artifacts and runtime state?</>,
      options: [
        {
          value: "rootfs-carries-userspace",
          label: t(
            "/init과 필요한 실행 파일을 넣어 initramfs 재생성", "Rebuild the initramfs with /init and its required binaries",
          ),
        },
        {
          value: "runtime-state-persisted-in-image",
          label: t(
            "실행 중인 PID, route, listener를 image에 저장해 두면 다음 부팅 때 init 없이 되살아난다",
            "Save the running PIDs, routes, and listeners in the image so the next boot restores them without init",
          ),
        },
        {
          value: "kernel-config-creates-binaries",
          label: t(
            "kernel config에서 init과 reportd를 켜면 kernel이 userspace 프로그램을 알아서 만든다",
            "Enable init and reportd in the kernel config so the kernel builds the userspace binaries",
          ),
        },
      ],
      correctAnswer: linuxTinySystemQuestions["artifact-runtime-boundary"].correctAnswer,
      answerLabel: t(
        "정답: kernel image와 rootfs의 userspace는 따로 만드는 파일",
        "Answer: the kernel image and rootfs userspace are separate artifacts",
      ),
      correctFeedback: t(
        "맞았습니다. kernel은 주어진 rootfs에서 init을 실행할 뿐, userspace 프로그램을 만들어 주지 않습니다. PID, mount, route, listener는 그 파일들로 부팅한 뒤에 생기는 실행 중 상태입니다.",
        "Right. The kernel runs init from the rootfs it is given; it does not create userspace programs. PIDs, mounts, routes, and listeners are runtime state that appears after the system boots from those files.",
      ),
      incorrectFeedback: t(
        "미리 만드는 파일과 실행 중 상태를 나누세요. /init과 reportd 같은 파일은 initramfs에 들어 있어야 하고, PID, route, listener는 부팅 뒤 PID 1이 다시 만듭니다.",
        "Separate build artifacts from runtime state. Files such as /init and reportd belong in the initramfs; PID 1 recreates PIDs, routes, and listeners after boot.",
      ),
    },
    {
      id: "pid-one-service-order",
      hints: {
        "service-before-prerequisites": t("서비스가 읽을 파일과 주소가 먼저 준비됐나요?", "Are the service’s files and address ready yet?"),
        "prompt-proves-service-ready": t("셸과 서비스가 같은 프로세스인가요?", "Are the shell and service the same process?"),
      },
      review: { href: "#pid-one-order", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: isKo
        ? <>rootfs에는 모든 파일이 있지만 <code>eth0</code>은 down이고 address·default route가 없습니다. PID 1이 <code>reportd</code>를 안정적으로 준비시키는 순서는?</>
        : <>The rootfs contains every file, but <code>eth0</code> is down and has no address or default route. In what order should PID 1 make <code>reportd</code> ready?</>,
      options: [
        {
          value: "service-before-prerequisites",
          label: t(
            "reportd를 먼저 시작하고, 실패하면 그때 mount와 network를 아무 순서로 더한다",
            "Start reportd first, then add mounts and networking in any order after it fails",
          ),
        },
        {
          value: "prompt-proves-service-ready",
          label: t(
            "serial console에 shell prompt가 보이면 service도 준비된 것이니 PID 1은 더 할 일이 없다",
            "A shell prompt on the serial console means the service is ready, so PID 1 has nothing left to do",
          ),
        },
        {
          value: "mount-network-then-service",
          label: t(
            "마운트 → 네트워크 설정 → reportd 시작", "Mount, configure networking, start reportd",
          ),
        },
      ],
      correctAnswer: linuxTinySystemQuestions["pid-one-service-order"].correctAnswer,
      answerLabel: t(
        "정답: service를 띄우기 전에 storage와 network를 준비",
        "Answer: prepare storage and networking before starting the service",
      ),
      correctFeedback: t(
        "맞았습니다. PID 1은 첫 프로세스이기만 한 것이 아니라, userspace가 기대는 것들을 순서대로 준비합니다. prompt는 shell이 떴다는 것만 보여 줄 뿐, reportd의 파일, network, listener가 준비됐다는 뜻은 아닙니다.",
        "Right. PID 1 is more than the first process; it sets up what userspace depends on, in order. A prompt shows only that the shell is up, not that reportd's files, network, or listener are ready.",
      ),
      incorrectFeedback: t(
        "service가 기대는 상태부터 찾으세요. mount와 경로, link, address, route를 준비한 뒤에 자식 process를 exec하고 listener를 만들어야 어디서 실패했는지 정확히 읽을 수 있습니다.",
        "Start with the state the service depends on. Set up mounts and paths, then the link, address, and route, before you exec the child process and open its listener.",
      ),
    },
    {
      id: "least-privilege-service",
      hints: {
        "chmod-world-writable": t("보고서를 쓰는 권한까지 필요할까요?", "Does reading a report require writing it?"),
        "run-service-as-root": t("필요한 파일 하나 밖으로 권한이 넓어지나요?", "Would privileges extend beyond the one required file?"),
      },
      review: { href: "#service-path", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: isKo
        ? <><code>reportd</code>는 UID 1100으로 실행되고 <code>/srv/report.txt</code>는 <code>root:report(4000) 0640</code>입니다. 필요한 읽기 권한만 되살리는 최소한의 수리는?</>
        : <><code>reportd</code> runs as UID 1100, while <code>/srv/report.txt</code> is <code>root:report(4000) 0640</code>. Which least-privilege fix restores only the read access it needs?</>,
      options: [
        {
          value: "chmod-world-writable",
          label: t(
            "읽기 오류가 다시 나지 않게 파일과 상위 디렉터리를 0777로 바꾼다",
            "Change the file and its parent directories to 0777 so the read error goes away",
          ),
        },
        {
          value: "group-read-without-world-write",
          label: t(
            "reportd의 egid나 보조 group으로 GID 4000을 주고, mode 0640은 그대로 둔다",
            "Give reportd GID 4000 as its egid or a supplementary group, and keep mode 0640",
          ),
        },
        {
          value: "run-service-as-root",
          label: t(
            "모든 파일을 읽을 수 있게 reportd를 UID 0으로 실행한다",
            "Run reportd as UID 0 so it can read every file",
          ),
        },
      ],
      correctAnswer: linuxTinySystemQuestions["least-privilege-service"].correctAnswer,
      answerLabel: t(
        "정답: 필요한 group 읽기만 주고, root 실행이나 world 쓰기는 열지 않음",
        "Answer: grant the group read it needs, without root or world write",
      ),
      correctFeedback: t(
        "맞았습니다. process의 credentials가 group 쪽 권한을 쓰게 하면, 파일에 이미 있는 group 읽기 bit로 충분합니다. root로 실행하거나 0777로 바꾸면 상관없는 권한까지 넓어져 최소 권한 원칙을 어깁니다.",
        "Right. Once the process credentials put reportd in the file's group, the existing group-read bit is enough. Running as root or using 0777 grants unrelated access and breaks least privilege.",
      ),
      incorrectFeedback: t(
        "되는지만 보지 말고 고친 뒤에 남는 권한도 보세요. reportd가 그 group에 속하면 0640의 읽기 권한을 쓸 수 있으니, 다른 사용자나 쓰기 권한까지 넓힐 필요가 없습니다.",
        "Check what access remains after the fix, not just whether it works. Membership in the file's group uses the read bit in 0640 without opening access to other users or granting writes.",
      ),
    },
    {
      id: "readiness-evidence",
      hints: {
        "prompt-proves-all": t("프롬프트만 보고 외부 요청을 처리했다고 할 수 있나요?", "Does a prompt prove an external request succeeded?"),
        "tcp-ack-proves-app": t("수신 확인 뒤 응용 프로그램의 기록도 있나요?", "Do you have application evidence beyond the ACK?"),
      },
      review: { href: "#evidence", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: isKo
        ? <>shell prompt가 보이고 client의 TCP가 ACK를 받았습니다. <code>reportd</code>가 report 파일을 읽어 상대 application까지 전달했다고 말하려면 무엇을 확인해야 할까요?</>
        : <>A shell prompt is visible and the client TCP received an ACK. What must you check before concluding that <code>reportd</code> read the report file and delivered it to the remote application?</>,
      options: [
        {
          value: "prompt-proves-all",
          label: t(
            "prompt 하나로 kernel, filesystem, network, service, 상대 application이 모두 준비됐다고 볼 수 있다",
            "The prompt alone shows that the kernel, filesystem, network, service, and remote application are all ready",
          ),
        },
        {
          value: "probe-each-boundary",
          label: t(
            "파일 읽기부터 연결과 상대의 수신까지 단계별 검증", "Verify each stage from file read to peer recv",
          ),
        },
        {
          value: "tcp-ack-proves-app",
          label: t(
            "TCP ACK가 왔다면 상대 process가 recv하고 처리까지 끝낸 것이다",
            "A TCP ACK shows that the remote process has called recv and finished processing the data",
          ),
        },
      ],
      correctAnswer: linuxTinySystemQuestions["readiness-evidence"].correctAnswer,
      answerLabel: t(
        "정답: probe마다 자기 단계까지만 보여 준다",
        "Answer: each probe shows only its own stage",
      ),
      correctFeedback: t(
        "맞았습니다. prompt, route, listener, send, TCP의 ACK, application의 recv는 서로 다른 상태입니다. 마지막 결론은 이 단계들을 차례로 모두 확인했을 때만 내릴 수 있습니다.",
        "Right. The prompt, route, listener, send, TCP ACK, and application recv are separate states. You can draw the final conclusion only after checking every stage, in order.",
      ),
      incorrectFeedback: t(
        "표식 하나로 전체가 준비됐다고 보지 마세요. prompt는 shell까지, ACK는 상대의 TCP까지만 말해 줍니다. 파일 읽기와 상대의 recv는 application의 기록으로 따로 확인해야 합니다.",
        "One marker does not mean everything is ready. A prompt speaks only for the shell, and an ACK only for the peer's TCP; the file read and the remote recv need their own application-level checks.",
      ),
    },
    {
      id: "optional-v86-scope",
      hints: {
        "v86-proves-network-path": t("선택 실험에 같은 네트워크가 구성됐나요?", "Does the optional experiment use the same network?"),
        "v86-builds-student-artifact": t("부팅한 파일이 미리 만들어진 것인지 확인하세요.", "Was the booted image built ahead of time?"),
      },
      review: { href: "#real-linux", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: isKo
        ? <>선택 실험에서 미리 빌드해 둔 Linux kernel을 브라우저에서 부팅했습니다. 이 관찰로 이 챕터에서 바로 알 수 있는 것은?</>
        : <>The optional experiment booted a fixed, prebuilt Linux kernel in the browser. What does this observation actually show, for this chapter?</>,
      options: [
        {
          value: "fixed-guest-observation-only",
          label: t(
            "고정된 guest의 실제 kernel, PID 1, mount, shell 표식을 모델과 견줄 수 있지만, 학습자가 만든 파일이나 network 경로를 확인한 것은 아니다",
            "It lets you compare real kernel, PID 1, mount, and shell markers in the fixed guest, but confirms neither a learner-built image nor a network path",
          ),
        },
        {
          value: "v86-builds-student-artifact",
          label: t(
            "브라우저가 학습자의 kernel config로 compile하고 rootfs도 새로 만들었다는 뜻이다",
            "It shows that the browser compiled the learner's kernel config and built a custom rootfs",
          ),
        },
        {
          value: "v86-proves-network-path",
          label: t(
            "guest 안에 interface가 보이니, 실제 NIC와 route를 거쳐 reportd까지 가는 경로가 확인된 것이다",
            "Interfaces are visible inside the guest, so a real NIC, route, and end-to-end path to reportd are confirmed",
          ),
        },
      ],
      correctAnswer: linuxTinySystemQuestions["optional-v86-scope"].correctAnswer,
      answerLabel: t(
        "정답: 고정된 실제 guest를 관찰한 것일 뿐, build나 network를 확인한 것은 아님",
        "Answer: it observes a real, fixed guest; it confirms no build and no network path",
      ),
      correctFeedback: t(
        "맞았습니다. 선택 실험은 실제 kernel 표식을 모델과 견주는 데 쓸모가 있지만, 미리 빌드한 kernel을 부팅하고 guest에 바깥 network를 잇지 않습니다. 그래서 바깥 service까지의 경로는 확인되지 않고, 필수 조립과 챕터 완료는 모델에서 판정합니다.",
        "Right. The optional run is useful for comparing real kernel markers with the model, but it boots a prebuilt kernel and gives the guest no outside network. It confirms no path to an external service; the required assembly and chapter completion are still graded by the model.",
      ),
      incorrectFeedback: t(
        "본 것과, 만들거나 확인한 것을 나누세요. 고정된 kernel을 부팅하면 kernel, PID 1, mount, shell을 볼 수 있지만, 직접 빌드하거나 실제 network service 경로를 만드는 것은 아닙니다.",
        "Separate what you observed from what was built or verified. Booting a fixed kernel shows the kernel, PID 1, mounts, and shell; it does not produce a custom build or a real network path to a service.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "ASSEMBLE ARTIFACT → PID 1 → SERVICE → EVIDENCE",
        title: t(
          "작은 Linux를 만드는 파일과, 준비됐는지 확인하는 규칙을 연결하세요",
          "Connect build artifacts and readiness checks in a tiny Linux system",
        ),
        description: t(
          "다섯 문제와 필수 활동 두 개를 모두 마치면 마지막 챕터를 완료할 수 있습니다.",
          "Finish all five questions and both required activities to complete the final chapter.",
        ),
        correct: t(
          "시스템 조립의 단계를 정확히 연결했습니다",
          "You connected each stage of the system assembly correctly",
        ),
        incorrect: t(
          "만드는 파일, PID 1, 권한, 준비 확인을 다시 나눠 보세요",
          "Sort out build artifacts, PID 1, permissions, and readiness checks again",
        ),
        checkAnswers: t(
          "작은 Linux 규칙 확인하기",
          "Check the tiny-Linux rules",
        ),
        completed: t(
          "이해 확인 완료 — 조립 실습과 사례 진단의 완료 상태를 확인하세요.",
          "Concept check complete — now make sure the assembly lab and the incidents are done.",
        ),
        retry: t(
          "미리 만드는 파일과 실행 중 상태, 또는 표식 하나와 전체 준비가 아직 섞여 있습니다.",
          "Build artifacts and runtime state, or a single marker and end-to-end readiness, are still mixed up.",
        ),
        idle: t(
          "다섯 답을 고른 뒤 kernel image부터 상대의 recv까지 규칙을 확인하세요.",
          "Choose all five answers, then check the rules from the kernel image through remote recv.",
        ),
      }}
    />
  );
}
