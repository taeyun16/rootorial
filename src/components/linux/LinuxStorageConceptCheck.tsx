import { linuxStorageQuestions } from "../../features/chapters/chapter-registry";
import { useLocale } from "../../features/localization/localization";
import { useLearningAnalytics } from "../LearningAnalyticsProvider";
import {
  ConceptCheckRenderer,
  type ConceptQuestionSpec,
} from "../interactive/ConceptCheckRenderer";

type QuestionId = keyof typeof linuxStorageQuestions;

export function LinuxStorageConceptCheck({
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
      id: "path-resolution",
      hints: {
        "path-points-directly-to-block": t("같은 이름이 마운트에 따라 달라지는 경우를 생각하세요.", "What if a mount changes what the same name resolves to?"),
        "inode-stores-name-and-path": t("한 inode를 두 이름으로 가리킬 수 있나요?", "Can two names refer to one inode?"),
      },
      review: { href: "#namespace", label: t("관련 내용 복습", "Review this topic") },
      index: "01",
      prompt: isKo
        ? <><code>/srv/data</code>에 다른 파일시스템이 마운트되어 있습니다. 프로세스가 <code>/srv/data/report.bin</code>의 바이트를 읽을 때 올바른 탐색 순서는?</>
        : <>Another filesystem is mounted at <code>/srv/data</code>. Which lookup sequence reaches the bytes of <code>/srv/data/report.bin</code>?</>,
      options: [
        {
          value: "path-points-directly-to-block",
          label: t(
            "경로 문자열이 directory와 inode를 거치지 않고 data block을 바로 가리킨다",
            "The path string skips the directory and inode and points directly to a data block",
          ),
        },
        {
          value: "inode-stores-name-and-path",
          label: t(
            "inode 안에 /srv/data/report.bin이라는 전체 경로와 이름이 저장돼 있다",
            "The inode stores the full /srv/data/report.bin path and name directly",
          ),
        },
        {
          value: "mount-root-dentry-inode-block",
          label: t(
            "mount된 filesystem의 root → report.bin directory entry → inode → data block",
            "Mounted root → report.bin directory entry → inode → data block",
          ),
        },
      ],
      correctAnswer: linuxStorageQuestions["path-resolution"].correctAnswer,
      answerLabel: t(
        "정답: mount → dentry → inode → block",
        "Answer: mount → dentry → inode → block",
      ),
      correctFeedback: t(
        "맞았습니다. mount 지점에서 그 filesystem의 root로 넘어간 뒤, directory entry가 이름을 inode 번호에 잇고, inode가 파일의 data block 위치를 가리킵니다.",
        "Right. Lookup crosses the mount into that filesystem's root, the directory entry maps the name to an inode number, and the inode points to the file's data blocks.",
      ),
      incorrectFeedback: t(
        "이름과 파일 자체를 나누세요. directory entry가 이름을 inode에 잇고, inode에는 metadata와 block 위치가 있습니다. 전체 경로는 inode에 저장되지 않습니다.",
        "Separate the name from the file object. A directory entry maps the name to an inode, while the inode holds metadata and block locations. The full path is not stored in the inode.",
      ),
    },
    {
      id: "mount-namespace",
      hints: {
        "mount-deletes-underlay": t("마운트를 해제하면 어떤 내용이 다시 보이나요?", "What reappears after unmounting?"),
        "mount-merges-directories": t("새 파일시스템의 루트에서 원래 이름도 보이나요?", "Are the original names visible under the mounted root?"),
      },
      review: { href: "#mounts", label: t("관련 내용 복습", "Review this topic") },
      index: "02",
      prompt: isKo
        ? <>root 파일시스템의 <code>/srv/data</code> 안에 <code>README.local</code>이 있는데, 다른 파일시스템을 그 경로에 마운트했습니다. 이제 <code>/srv/data</code>를 조회하면?</>
        : <>The root filesystem has <code>README.local</code> beneath <code>/srv/data</code>, then another filesystem is mounted there. What does lookup at <code>/srv/data</code> see now?</>,
      options: [
        {
          value: "mounted-root-shadows-underlay",
          label: t(
            "기존 내용은 가려지고 새 루트가 보임", "The new root hides the old contents",
          ),
        },
        {
          value: "mount-deletes-underlay",
          label: t(
            "mount하는 순간 README.local과 원래 directory 내용이 지워진다",
            "Mounting deletes README.local and the previous directory contents",
          ),
        },
        {
          value: "mount-merges-directories",
          label: t(
            "두 directory의 항목이 하나의 목록으로 저절로 합쳐진다",
            "Entries from both directories are automatically merged into one listing",
          ),
        },
      ],
      correctAnswer: linuxStorageQuestions["mount-namespace"].correctAnswer,
      answerLabel: t(
        "정답: 새 root가 원래 내용을 가림",
        "Answer: the new root hides the old contents",
      ),
      correctFeedback: t(
        "맞았습니다. mount하면 경로를 찾다가 그 자리에서 다른 filesystem의 root로 넘어갑니다. 원래 /srv/data 내용은 합쳐지지도 지워지지도 않고, unmount하면 다시 보입니다.",
        "Right. A mount makes path lookup cross into another filesystem root. The old /srv/data contents are neither merged nor erased and become visible again after unmounting.",
      ),
      incorrectFeedback: t(
        "mount는 파일을 복사하거나 directory를 합치는 것이 아닙니다. 그 경로에서 어느 filesystem의 root로 넘어갈지만 바뀝니다.",
        "A mount does not copy files or merge directories. It only changes which filesystem root lookup moves into at that path.",
      ),
    },
    {
      id: "link-lifetime",
      hints: {
        "hard-link-copies-blocks": t("두 경로의 inode 번호를 비교하세요.", "Compare inode numbers for both paths."),
        "first-unlink-reclaims-data": t("남은 링크와 아직 열려 있는 파일을 세세요.", "Count remaining names and open references."),
      },
      review: { href: "#lifetime", label: t("관련 내용 복습", "Review this topic") },
      index: "03",
      prompt: isKo
        ? <><code>report.txt</code>와 <code>latest.txt</code>가 같은 inode를 가리키는 hard link입니다. <code>report.txt</code>를 unlink한 뒤에도 <code>latest.txt</code>와 열린 fd가 남아 있다면?</>
        : <><code>report.txt</code> and <code>latest.txt</code> are hard links to the same inode. After unlinking <code>report.txt</code>, <code>latest.txt</code> and an open fd remain. What follows?</>,
      options: [
        {
          value: "hard-link-copies-blocks",
          label: t(
            "hard link를 만들 때 inode와 data block이 복사되므로 두 파일은 처음부터 따로다",
            "Creating a hard link copies the inode and data blocks, so the files are immediately independent",
          ),
        },
        {
          value: "first-unlink-reclaims-data",
          label: t(
            "이름 하나를 unlink하면 바로 inode와 block이 회수되어 남은 이름과 fd도 끊긴다",
            "Unlinking one name immediately reclaims the inode and blocks, breaking the remaining link and fd",
          ),
        },
        {
          value: "same-inode-reclaim-after-zero-links-and-opens",
          label: t(
            "두 참조 모두 유효, 마지막 참조 뒤 회수", "Both references survive until released",
          ),
        },
      ],
      correctAnswer: linuxStorageQuestions["link-lifetime"].correctAnswer,
      answerLabel: t(
        "정답: 이름은 같은 inode를 가리킬 뿐이고, 마지막 참조가 사라져야 회수",
        "Answer: names point to a shared inode, which is reclaimed after the last reference goes",
      ),
      correctFeedback: t(
        "맞았습니다. hard link는 파일 복사본이 아니라 같은 inode를 가리키는 directory entry가 하나 더 생긴 것입니다. 마지막 이름이 사라져도 열린 fd가 있으면 파일과 block은 남습니다.",
        "Right. A hard link is another directory entry for the same inode, not a copied file. Even after the last name disappears, an open fd keeps the object and its blocks alive.",
      ),
      incorrectFeedback: t(
        "unlink는 directory entry 하나를 지울 뿐입니다. 같은 inode를 가리키는 다른 이름이나 열린 fd가 남아 있으면 파일 데이터는 사라지지 않습니다.",
        "unlink removes one directory entry. The file data stays as long as another name or an open fd still points to the same inode.",
      ),
    },
    {
      id: "inode-capacity",
      hints: {
        "touch-needs-data-block-first": t("빈 파일도 새로 받아야 하는 번호는 무엇인가요?", "Which identifier does even an empty file need?"),
        "page-cache-needs-emptying": t("디스크의 메타데이터와 메모리 캐시를 구분하세요.", "Separate on-disk metadata from the memory cache."),
      },
      review: { href: "#blocks", label: t("관련 내용 복습", "Review this topic") },
      index: "04",
      prompt: isKo
        ? <><code>df -h</code>에는 data block 여유가 있지만 빈 파일을 만드는 <code>touch</code>가 <code>ENOSPC</code>로 실패하고 <code>df -i</code>는 inode 100% 사용을 보입니다. 원인은?</>
        : <><code>df -h</code> shows free data blocks, but <code>touch</code> fails with <code>ENOSPC</code> and <code>df -i</code> shows 100% inode use. What is the cause?</>,
      options: [
        {
          value: "touch-needs-data-block-first",
          label: t(
            "빈 파일도 먼저 큰 data block을 받아야 하므로 block 표시가 틀렸다",
            "Even an empty file must allocate a large data block first, so the block report is wrong",
          ),
        },
        {
          value: "free-blocks-zero-free-inodes",
          label: t(
            "내용을 담을 공간은 남았지만, 새 파일에 줄 inode가 남아 있지 않다",
            "There is room for contents, but no free inode is left for a new file",
          ),
        },
        {
          value: "page-cache-needs-emptying",
          label: t(
            "page cache가 가득 찼으니 sync만 하면 새 inode가 생긴다",
            "The page cache is full, so running sync will free up an inode",
          ),
        },
      ],
      correctAnswer: linuxStorageQuestions["inode-capacity"].correctAnswer,
      answerLabel: t(
        "정답: 남은 block과 남은 inode는 따로 센다",
        "Answer: free blocks and free inodes are counted separately",
      ),
      correctFeedback: t(
        "맞았습니다. 새 파일은 내용을 쓰기 전부터 inode가 있어야 합니다. 필요 없는 파일을 지워 inode를 되찾거나, inode를 더 많이 둔 filesystem을 써야 합니다.",
        "Right. A new file needs an inode before it stores any content. Free one by deleting a file you no longer need, or use a filesystem created with more inodes.",
      ),
      incorrectFeedback: t(
        "용량을 숫자 하나로 보지 말고, df -h의 block과 df -i의 inode를 따로 읽으세요. sync는 dirty cache를 디스크에 쓸 뿐 inode 수를 늘리지 않습니다.",
        "Capacity is not one number: read blocks in df -h and inodes in df -i separately. sync writes dirty cache to disk but does not add inodes.",
      ),
    },
    {
      id: "crash-durability",
      hints: {
        "write-visible-means-durable": t("방금 읽은 바이트가 캐시에만 있다면요?", "Could the bytes you read still be in cache?"),
        "rename-alone-persists-everything": t("이름 변경과 전원 손실 뒤의 보존은 어떤 차이가 있나요?", "Distinguish an atomic rename from persistence after power loss."),
      },
      review: { href: "#durability", label: t("관련 내용 복습", "Review this topic") },
      index: "05",
      prompt: isKo
        ? <>전원이 나가도 <code>config</code>에 온전한 새 내용이나 온전한 이전 내용 중 하나가 남게 하려 합니다. 임시 파일은 <code>config</code>와 같은 directory에 만들고, page cache에 있는 새 파일은 이미 읽힐 수 있습니다. 올바른 교체 순서는?</>
        : <>After a power loss, <code>config</code> must name either the complete new contents or the complete old contents. The temporary file is created in the same directory as <code>config</code>, and its page-cache copy may already be readable. Which replacement order survives a crash?</>,
      options: [
        {
          value: "write-visible-means-durable",
          label: t(
            "새 내용이 read로 보이면 이미 디스크에 저장된 것이니 바로 rename한다",
            "If a read returns the new contents, they are already on disk, so rename right away",
          ),
        },
        {
          value: "fsync-file-rename-fsync-parent",
          label: t(
            "같은 directory에 임시 파일 쓰기 → 임시 파일 fsync → config로 rename → 그 directory fsync",
            "Write a temporary file in the same directory → fsync the file → rename it to config → fsync the directory",
          ),
        },
        {
          value: "rename-alone-persists-everything",
          label: t(
            "rename 하나로 파일 data와 directory entry가 모두 디스크에 남는다",
            "rename alone puts both the file data and the directory entry on disk",
          ),
        },
      ],
      correctAnswer: linuxStorageQuestions["crash-durability"].correctAnswer,
      answerLabel: t(
        "정답: 파일 fsync → rename → directory fsync",
        "Answer: fsync the file → rename → fsync the directory",
      ),
      correctFeedback: t(
        "맞았습니다. read로 보이는 cache의 내용과, 전원이 나가도 남는 내용은 다릅니다. 같은 directory의 임시 파일을 먼저 디스크에 쓰고, rename으로 이름을 한 번에 바꾼 뒤 그 directory를 fsync해야 이름 변경까지 남습니다.",
        "Right. Being readable from the cache is not the same as surviving a power loss. Get the temporary file onto disk first, then rename atomically and fsync the directory so the name change is on disk too.",
      ),
      incorrectFeedback: t(
        "읽히는 것, 파일 data가 디스크에 남는 것, directory entry가 디스크에 남는 것을 나눠 보세요. rename은 이름을 한 번에 바꿔 주지만, cache에 있는 data와 directory 변경을 디스크에 쓰지는 않습니다.",
        "Separate three things: being readable, the file data reaching disk, and the directory entry reaching disk. rename swaps the name atomically, but it does not write the cached data or the directory change to disk.",
      ),
    },
  ];

  return (
    <ConceptCheckRenderer locale={locale}
      questions={questions}
      onMasteryChange={onMasteryChange}
      onSubmitAttempt={recordAnswers}
      copy={{
        kicker: "TRACE PATH → INODE → BLOCK",
        title: t(
          "이름, 파일, 디스크에 남는 상태를 연결하세요",
          "Connect names, files, and what reaches disk",
        ),
        description: t(
          "다섯 문제와 필수 활동 두 개를 모두 마치면 챕터를 완료할 수 있습니다.",
          "Finish all five questions and both required activities to complete the chapter.",
        ),
        correct: t("저장의 단계를 정확히 읽었습니다", "You read each storage step correctly"),
        incorrect: t("경로와, 디스크에 남는 것을 다시 확인하세요", "Recheck the path and what reaches disk"),
        checkAnswers: t("파일시스템 판단 확인하기", "Check the filesystem decisions"),
        completed: t(
          "이해 확인 완료 — 두 활동의 완료 상태를 확인하세요.",
          "Concept check complete — now make sure both activities are done.",
        ),
        retry: t(
          "mount, dentry, inode, block을 차례로 따라가고, 읽히는 것과 디스크에 남는 것을 나누세요.",
          "Follow mount, dentry, inode, and block in order, then separate what is readable from what is on disk.",
        ),
        idle: t(
          "다섯 답을 고른 뒤 경로와 crash 규칙을 확인하세요.",
          "Choose all five answers, then check the path and crash rules.",
        ),
      }}
    />
  );
}
