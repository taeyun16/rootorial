import { PredictionPair, type PredictionTask } from "../interactive/PredictionPair";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  LINUX_CURRICULUM_SLUG,
  linuxChaptersEn,
  linuxChaptersKo,
} from "../../data/curriculum";
import { useLocale } from "../../features/localization/localization";
import { canCompleteStorageChapter } from "../../features/linux-runtime/storage-and-filesystems";
import { AuthControls } from "../AuthControls";
import { ChapterToc } from "../ChapterToc";
import { CitationSection } from "../CitationSection";
import { CompleteChapter } from "../CompleteChapter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PublicLearningProof } from "../PublicLearningProof";
import { RootorialMark } from "../RootorialMark";
import { LinuxStorageConceptCheck } from "./LinuxStorageConceptCheck";
import { LinuxStorageIncidentLab } from "./LinuxStorageIncidentLab";
import { LinuxStoragePathLab } from "./LinuxStoragePathLab";
import { PreviousChapterLink } from "../ChapterSequenceNavigation";
import { ChapterCompassSlot, ChapterStartSlot } from "../CurriculumChapterCompass";
import { BreakableTitle } from "../BreakableTitle";

const tocItems = {
  ko: [
    { id: "namespace", label: "이름에서 inode까지" },
    { id: "mounts", label: "mount 경계" },
    { id: "blocks", label: "offset에서 block까지" },
    { id: "lifetime", label: "link와 열린 파일 수명" },
    { id: "durability", label: "cache와 영속성" },
    { id: "storage-lab", label: "필수 경로·저장 실습" },
    { id: "incidents", label: "파일시스템 사례 진단" },
    { id: "real-linux", label: "실제 Linux 관찰" },
    { id: "transfer", label: "네트워크로 전이" },
    { id: "check", label: "이해 확인" },
  ],
  en: [
    { id: "namespace", label: "From names to inodes" },
    { id: "mounts", label: "Mount boundaries" },
    { id: "blocks", label: "From offsets to blocks" },
    { id: "lifetime", label: "Links and open-file lifetime" },
    { id: "durability", label: "Cache and durability" },
    { id: "storage-lab", label: "Required path and storage lab" },
    { id: "incidents", label: "Diagnose filesystem incidents" },
    { id: "real-linux", label: "Observe real Linux" },
    { id: "transfer", label: "Transfer to networking" },
    { id: "check", label: "Concept check" },
  ],
} as const;

export function LinuxStorageChapter({ learnerCount = 0 }: { learnerCount?: number }) {
  const { locale } = useLocale();
  const isKo = locale === "ko";
  const t = (ko: string, en: string) => isKo ? ko : en;
  const chapters = isKo ? linuxChaptersKo : linuxChaptersEn;
  const chapterIndex = chapters.findIndex(({ slug }) => slug === "storage-and-filesystems");
  const chapter = chapters[chapterIndex];
  const chapterNumber = chapterIndex + 1;
  const [pathLabComplete, setPathLabComplete] = useState(false);
  const [incidentsComplete, setIncidentsComplete] = useState(false);
  const [conceptsMastered, setConceptsMastered] = useState(false);
  const canComplete = canCompleteStorageChapter({
    pathLabComplete,
    incidentsComplete,
    conceptsMastered,
  });

  return (
    <main className="chapter-shell linux-chapter-shell linux-storage-chapter-shell">
      <header className="chapter-topbar">
        <Link className="wordmark" to="/" search={isKo ? {} : { lang: "en" }} aria-label={t("Rootorial 홈", "Rootorial home")}>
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
          <header className="lesson-hero linux-lesson-hero linux-storage-hero">
            <p className="eyebrow">{isKo ? "같은 경로에서 다른 파일이 보이는 이유" : "Why the same path can show different files"} · {isKo ? `약 ${chapter.estimatedMinutes}분` : `ABOUT ${chapter.estimatedMinutes} MIN`}</p>
            <div className="lesson-number">06</div>
            <h1><BreakableTitle text={chapter.title} /></h1>
            <ChapterStartSlot />
            <p className="lesson-deck">{t(
              "파일 이름을 바꾸면 이미 열어 둔 프로그램은 어떤 내용을 읽을까요? 이름으로 파일을 찾고, 파일 안의 위치가 캐시와 저장장치의 어느 블록으로 이어지는지 따라갑니다.",
              "What can a program read from an open file after a rename? Follow a name to its file and an offset to the corresponding data in the cache and on the device.",
            )}</p>
            <PublicLearningProof count={learnerCount} locale={locale} scope="chapter" />
            <details className="lesson-objectives"><summary>{t("학습 목표", "LEARNING OBJECTIVES")}</summary>
              <ul>
                <li>{t("경로를 한 칸씩 따라가며, mount를 넘어간 뒤 어느 filesystem의 어느 directory entry와 inode에 닿는지 정확히 짚을 수 있다.", "Walk a pathname component by component and identify the filesystem, directory entry, and inode after crossing a mount.")}</li>
                <li>{t("파일 offset을 logical block과 block 안 offset으로 나누고, extent를 따라 device block과 device byte 주소를 계산할 수 있다.", "Split a valid file offset into a logical block and in-block offset, then map it through an extent to a device block and byte.")}</li>
                <li>{t("hard link가 파일 복사가 아니라 같은 filesystem의 같은 inode를 가리키는 또 하나의 이름임을 보이고, unlink와 열린 fd에 따라 파일이 언제까지 남는지 따라갈 수 있다.", "Show that a hard link is another name for the same inode on one filesystem, not a copy, and follow how long the file lives through unlink and open fds.")}</li>
                <li>{t("block이 바닥난 것과 inode가 바닥난 것을 나누고, page cache에만 있는 dirty 바이트와 디스크에 저장된 바이트를 구분할 수 있다.", "Distinguish free-block exhaustion from free-inode exhaustion, and dirty page-cache bytes from persisted bytes.")}</li>
                <li>{t("같은 directory에 임시 파일을 만들어 write → fsync(file) → rename → fsync(directory) 순서를 짜고, 이름이 한 번에 바뀌는 것과 crash 뒤에도 남는 것을 구분할 수 있다.", "Create a temporary file in the same directory, put write → fsync(file) → rename → fsync(directory) in order, and tell an atomic name swap apart from surviving a crash.")}</li>
              </ul>
            </details>
          </header>
          <ChapterCompassSlot />

          <section className="article-section" id="namespace">
            <div className="margin-label">01 — NAMESPACE → INODE</div>
            <h2>{t("파일 이름은 inode 안이 아니라 부모 디렉터리에 있습니다", "A filename lives in its parent directory, not in the inode")}</h2>
            <p>{t("kernel은 /srv/data/report.bin을 한 번에 inode로 바꾸지 않습니다. root directory에서 srv entry를 찾고, 그 directory에서 data entry를 찾고, 마지막으로 report.bin entry가 가리키는 inode를 얻습니다. inode에는 종류, 크기, 권한, data 위치가 있지만 이름은 없습니다. 그래서 여러 directory entry가 같은 inode를 가리킬 수 있습니다.", "The kernel does not turn /srv/data/report.bin into an inode in one step. It finds the srv entry in the root directory, then data in that directory, then the inode that report.bin points to. An inode holds the type, size, permissions, and data mappings, but no name. That is why several directory entries can point to one inode.")}</p>
            <div className="storage-path-strip" role="group" aria-label={t("경로를 inode로 해석하는 순서", "Order for resolving a path to an inode")}>
              <span><small>pathname</small><strong>/srv/data/report.bin</strong></span>
              <span aria-hidden="true">→</span>
              <span><small>directory entries</small><strong>/ · srv · data · report.bin</strong></span>
              <span aria-hidden="true">→</span>
              <span><small>identity</small><strong>datafs:inode 17</strong></span>
            </div>
            <div className="concept-callout storage-prerequisite">
              <span className="callout-mark">↩</span>
              <div>
                <strong>{t("선행 개념", "Prerequisites")}</strong>
                <p>{t("절대 경로, directory의 search 권한, 프로세스의 file descriptor, 파일을 memory에 mapping할 때의 file offset만 기억하면 충분합니다. memory page와 filesystem block은 크기도 상태도 다를 수 있습니다.", "You only need absolute paths, search permission on directories, file descriptors, and the file offset of a file-backed mapping. Memory pages and filesystem blocks can differ in size and state.")}</p>
                <PreviousChapterLink />
              </div>
            </div>
          </section>

          <section className="article-section" id="mounts">
            <div className="margin-label">02 — MOUNT NAMESPACE</div>
            <h2>{t("mount point부터는 다른 filesystem의 root에서 이름을 찾습니다", "Below a mount point, names are looked up in another filesystem's root")}</h2>
            <p>{t("이 장의 예시에서 rootfs의 /srv/data는 datafs의 root로 넘어가는 자리입니다. mount돼 있는 동안 원래 rootfs의 data 아래에 있던 README.local은 지워지지도 합쳐지지도 않고 잠시 가려집니다. unmount하면 다시 보입니다. 두 filesystem에 모두 inode 2가 있어도 서로 다른 것이므로, 파일은 filesystem(실제로는 device)과 inode 번호를 짝으로 읽어야 합니다.", "In this chapter's example, /srv/data on rootfs is where lookup crosses into the root of datafs. While datafs is mounted, README.local in the original rootfs directory is hidden, not deleted or merged, and it reappears after unmount. Both filesystems may have an inode 2, but they are different files, so a file is identified by its filesystem (in practice, its device) plus its inode number.")}</p>
            <details className="storage-prediction-answer">
              <summary>{t("예측: /srv/data 위에 datafs를 mount하면 rootfs의 README.local이 datafs로 복사될까요?", "Predict: does mounting datafs on /srv/data copy the rootfs README.local into datafs?")}</summary>
              <p>{t("아닙니다. 경로를 따라가다 mount table에 걸리면 datafs의 root로 넘어가므로, 원래 있던 entry는 가려질 뿐입니다. unmount하면 원래 모습이 다시 보입니다.", "No. When the path walk hits the mount table, it moves to the datafs root, so the original entry is only hidden. Unmounting brings it back into view.")}</p>
            </details>
          </section>

          <section className="article-section" id="blocks">
            <div className="margin-label">03 — FILE OFFSET → DEVICE BLOCK</div>
            <h2>{t("offset은 먼저 파일 안의 logical block으로 나뉩니다", "An offset first splits into a logical block within the file")}</h2>
            <p>{t("block이 4 KiB인 이 예시에서 offset 0x1340은 logical block 1, block 안 offset 0x340입니다. inode 17의 extent가 logical block 1을 /dev/vdb1의 block 44에 잇기 때문에 device의 byte 주소는 44×0x1000+0x340=0x2c340입니다. 이 값은 학습용 block 주소일 뿐 SSD 셀의 물리적 위치가 아닙니다. 이 예시에서는 extent 밖을 읽으면 범위 오류로 봅니다. 실제 파일에서는 크기 안에 있지만 mapping이 없는 구간(sparse hole)이 있을 수 있고, 0으로 읽히지만 device block 0을 읽는 것은 아닙니다.", "With this example's 4 KiB filesystem blocks, offset 0x1340 becomes logical block 1 plus in-block offset 0x340. Inode 17's extent maps logical block 1 to /dev/vdb1 block 44, so the device byte offset is 44×0x1000+0x340=0x2c340. This is a teaching block address, not an SSD cell location. This example grades access outside its extents as out of range. In a real file, an unmapped range within the file size can be a sparse hole that reads as zeros; it still does not mean reading device block zero.")}</p>
            <div className="storage-block-equation" aria-label={t("파일 offset에서 device byte 주소까지 계산", "From file offset to device byte address")}>
              <span><small>file offset</small><strong>0x1340</strong></span><span aria-hidden="true">→</span>
              <span><small>logical + inner</small><strong>LBN 1 + 0x340</strong></span><span aria-hidden="true">→</span>
              <span><small>extent</small><strong>block 44</strong></span><span aria-hidden="true">→</span>
              <span><small>device byte</small><strong>0x2c340</strong></span>
            </div>
          </section>

          <section className="article-section" id="lifetime">
            <div className="margin-label">04 — LINK · OPEN REF · RECLAIM</div>
            <h2>{t("unlink는 파일 객체가 아니라 이름 하나를 제거합니다", "unlink removes one name, not necessarily the file object")}</h2>
            <ol className="storage-lifetime-pipeline">
              <li><span>01</span><strong>link</strong><p>{t("같은 filesystem에 이름(dentry)을 하나 더 만들어 같은 inode를 가리키게 합니다. data는 복사하지 않습니다.", "Create another dentry on the same filesystem pointing to the same inode. No data bytes are copied.")}</p></li>
              <li><span>02</span><strong>open</strong><p>{t("프로세스의 fd가 열린 파일 설명을 통해 inode를 참조합니다. pathname을 나중에 지워도 이 참조는 유지됩니다.", "A process fd references the inode through an open-file description. This reference survives a later pathname removal.")}</p></li>
              <li><span>03</span><strong>unlink</strong><p>{t("directory entry 하나를 지우고 link count를 하나 줄입니다. 다른 이름이나 열린 fd가 있으면 block은 남습니다.", "Remove one directory entry and decrement the link count. The blocks stay while another name or an open fd remains.")}</p></li>
              <li><span>04</span><strong>reclaim</strong><p>{t("이 모델은 link count와 open refs가 모두 0일 때만 inode와 data block을 회수합니다.", "This model reclaims the inode and data blocks only when both the link count and open refs are 0.")}</p></li>
            </ol>
          </section>

          <section className="article-section" id="durability">
            <div className="margin-label">05 — PAGE CACHE ≠ DURABLE STORAGE</div>
            <h2>{t("write 성공, 다른 프로세스의 관찰과 crash 뒤 생존은 서로 다른 보장입니다", "A successful write, visibility, and survival after a crash are different guarantees")}</h2>
            <p>{t("write가 반환되면 새 바이트를 page cache에서 읽을 수 있지만, 아직 디스크에 쓰이지 않은(dirty) 상태일 수 있습니다. fsync(file)을 해야 그 파일의 data와 필요한 metadata가 디스크에 남습니다. 이 예시처럼 최종 파일과 같은 directory에 임시 파일을 만들면, rename은 같은 filesystem 안에서 이름을 한 번에 바꿉니다. 다른 directory로 rename하면 두 directory가 디스크에 남는지를 함께 따져야 하므로 여기서는 다루지 않습니다.", "After write returns, other readers may see the new bytes through the page cache even though they are still dirty. fsync(file) is what makes the file's data, and the metadata it needs, persistent. When the temporary file sits in the same directory as the destination, as here, rename swaps the name atomically within one filesystem. Renaming across directories means reasoning about both directories reaching disk, which this example leaves out.")}</p>
            <div className="storage-durability-sequence" role="group" aria-label={t("crash-safe 파일 교체 순서", "Crash-safe file replacement sequence")}>
              <span><strong>1</strong> write same-dir temp</span><span><strong>2</strong> fsync(temp)</span><span><strong>3</strong> rename</span><span><strong>4</strong> fsync(parent)</span>
            </div>
            <details className="storage-prediction-answer">
              <summary>{t("예측: rename이 성공했으니 전원 장애 뒤에도 새 이름과 새 data가 반드시 남을까요?", "Predict: because rename succeeded, must the new name and data survive power loss?")}</summary>
              <p>{t("이 예시의 temp는 최종 파일과 같은 부모 디렉터리에 있습니다. rename은 관찰 가능한 namespace 전환을 원자적으로 만들지만 곧바로 durability를 뜻하지 않습니다. temp file을 fsync하고 rename한 뒤 그 parent directory도 fsync하는 순서를 분리해 검증합니다.", "The temporary file in this example shares the destination's parent directory. Rename makes the visible namespace switch atomic, but that does not itself establish durability. Verify the separate order: fsync the temporary file, rename it, then fsync that parent directory.")}</p>
            </details>
          </section>

          <div id="storage-lab" className="lab-entry"><LinuxStoragePathLab onCompletionChange={setPathLabComplete} /></div>

          <section className="article-section" id="incidents">
            <div className="margin-label">07 — DEBUG FILESYSTEM INCIDENTS</div>
            <h2>{t("용량 숫자나 파일 이름 하나 대신 수명과 영속성의 조건을 수리합니다", "Repair lifetime and durability conditions, not a single capacity number or filename")}</h2>
            <p>{t("다음 활동은 네 가지를 다룹니다: 파일을 가리는 mount, inode가 바닥난 경우, 지웠지만 아직 열려 있는 파일, crash에도 안전한 파일 교체. 답은 계산한 상태로 채점합니다. 모든 계산은 브라우저 안에서 돌아가므로 따로 VM이나 network가 필요하지 않습니다.", "The next activity covers a mount that hides files, running out of inodes, a file that is deleted but still open, and replacing a file safely across a crash. Each answer is checked against the computed state. Everything runs in the page; no external VM or network is needed.")}</p>
            <LinuxStorageIncidentLab onCompletionChange={setIncidentsComplete} />
          </section>

          <section className="article-section" id="real-linux">
            <div className="margin-label">08 — OPTIONAL REAL LINUX OBSERVATION</div>
            <h2>{t("실제 명령으로 모델을 견줘 보되, 챕터 완료와는 상관없습니다", "Real commands let you compare with the model, but they do not count toward completion")}</h2>
            <p>{t("Linux를 쓸 수 있다면 아래 명령으로 경로의 mount, device와 inode 번호, block과 inode의 남은 양을 견줘 보세요. /path/to/file은 접근할 수 있는 실제 파일로 바꾸세요. 최소 환경에는 findmnt가 없거나 df가 개별 경로의 mount를 찾지 못할 수 있습니다. 그때는 df -h와 df -i를 인자 없이 실행해 마운트별 값을 확인하세요. inode 집계 방식은 파일시스템마다 다릅니다. 모두 일반 계정으로 읽기만 하는 명령입니다.", "If you have a Linux machine, use these commands to compare a path's mount, its device and inode number, and remaining block versus inode capacity. Replace /path/to/file with an accessible file. Minimal systems may lack findmnt or fail to map a file to a mount in df. In that case, run df -h and df -i without a path to compare mounts. Inode accounting varies by filesystem. All of these commands only read, and run as a regular user.")}</p>
            <pre className="storage-observation-command">{`findmnt -T /path/to/file
stat /path/to/file
ls -li /path/to/file
df -h /path/to/file
df -i /path/to/file`}</pre>
          </section>

          <section className="article-section" id="transfer">
            <div className="margin-label">09 — TRANSFER TO NETWORKING</div>
            <h2>{t("파일 fd에서 읽은 바이트를 socket fd에 쓰면 다음 층이 시작됩니다", "The next layer begins when bytes read from a file fd are written to a socket fd")}</h2>
            <div className="storage-transfer-task">
              <strong>{t("전이 과제", "TRANSFER TASK")}</strong>
              <p>{t("프로세스가 /srv/data/report.link를 open하고 offset 0x1340에서 읽어 socket fd 4에 쓰는 과정을 경로 → mount → inode → 열린 파일과 fd → read → page cache와 block → user buffer → socket fd 순서로 적으세요. 다음 장에서는 fd 4 다음을 socket buffer → TCP → IP → interface로 이어 갑니다.", "Trace a process that opens /srv/data/report.link, reads at offset 0x1340, and writes the bytes to socket fd 4: path → mount → inode → open file description and fd → read → page cache and block → user buffer → socket fd. The next chapter continues past fd 4 through the socket buffer → TCP → IP → interface.")}</p>
            </div>
          </section>

          <section className="article-section concept-check" id="check">
            <div className="margin-label">10 — CONCEPT CHECK</div>
            <LinuxStorageConceptCheck onMasteryChange={setConceptsMastered} />
            <PredictionPair task={predictionTask} />
            <div className="storage-completion-checklist" role="status" aria-live="polite">
              <span className={pathLabComplete ? "is-complete" : undefined}>{pathLabComplete ? "✓" : "○"} {t("필수 경로·저장 실습", "Required path and storage lab")}</span>
              <span className={incidentsComplete ? "is-complete" : undefined}>{incidentsComplete ? "✓" : "○"} {t("파일시스템 사례 진단", "Filesystem incident diagnosis")}</span>
              <span className={conceptsMastered ? "is-complete" : undefined}>{conceptsMastered ? "✓" : "○"} {t("개념 확인", "Concept check")}</span>
            </div>
            <CompleteChapter
              steps={{ lab: pathLabComplete, followUp: incidentsComplete, quiz: conceptsMastered }}
              curriculumSlug={LINUX_CURRICULUM_SLUG}
              slug="storage-and-filesystems"
              canComplete={canComplete}
              lockedMessage={t("필수 실습, 사례 진단과 다섯 개념 확인을 모두 완료하세요.", "Complete the required lab, incident diagnosis, and all five concept checks.")}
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
      href: "#lifetime",
      topic: ["하드 링크와 열린 파일", "hard links and open files"],
      example: ["같은 파일에 이름 셋이 있습니다. 파일을 두 번 열어도 이름은 셋입니다. 이름을 하나 지우면 둘이 남습니다. 열어 둔 횟수와 이름 수를 따로 세세요.", "A file has three names. Opening it twice leaves three names. Removing a name leaves two. Count open handles and names separately."],
    },
    prompt: ["일반 파일에 하드 링크가 하나뿐입니다. 프로세스가 파일을 연 채 마지막 이름을 지웠습니다. 남은 하드 링크는 몇 개인가요?", "A regular file has one hard link. Its last name is removed while a process still has the file open. How many hard links remain?"],
    answer: 0,
    reasons: [
      ["열린 파일은 디렉터리 이름으로 세지 않는다.", "An open file descriptor does not count as a directory name."],
      ["파일을 열면 하드 링크가 하나 더 생긴다.", "Opening a file creates one more hard link."],
    ],
    correct: 0,
    hint: ["프로세스가 파일을 여는 순간 새 이름이 생기나요?", "Does opening the file create another name?"],
    explanation: ["마지막 이름이 사라져 0개입니다. 이미 연 파일은 계속 사용할 수 있습니다.", "Removing the last name leaves 0 hard links. The existing descriptor still works."],
  },
  title: ["이름을 지우면 링크가 몇 개 남을까요?", "How many names remain after unlinking?"],
  prompt: ["같은 일반 파일을 가리키는 하드 링크가 아래만큼 있습니다. 이름 하나를 지운 직후 그 파일을 가리키는 하드 링크 수를 적으세요.", "A regular file starts with the hard links shown. How many hard links to it remain after removing one name?"],
  scenarios: [
    { condition: ["이름 a, b", "Names a, b"], answer: 1 },
    { condition: ["이름 a, b, c", "Names a, b, c"], answer: 2 },
  ],
  example: {
    question: ["같은 파일에 하드 링크가 5개 있습니다. 이름 두 개를 지우면 링크가 몇 개 남을까요?", "A file has five hard links. How many remain after two names are removed?"],
    choices: ["3", "0"],
    correct: 0,
    hint: ["두 이름을 지우는 작업이 다른 세 이름에도 적용될까요?", "Does removing two names also remove the other three?"],
    explanation: ["이름마다 링크 하나를 셉니다. 두 이름만 사라져 5 − 2 = 3개가 남습니다.", "Each name counts as one link. Removing two names leaves 5 − 2 = 3 links."],
  },
  commonMistake: {
    values: [0, 0],
    hint: ["지운 이름만 사라집니다. 같은 inode에 연결된 다른 이름에도 삭제 요청이 있었나요?", "Only the selected name was removed. Did any other name pointing to the same inode get unlinked?"],
  },
  hint: ["지운 이름 외에 같은 inode를 가리키는 이름을 세세요.", "Count the other names that still point to the same inode."],
  explanation: ["이름 하나를 지우면 링크 수가 하나씩 줄어듭니다. 두 경우 모두 다른 이름으로 같은 파일을 열 수 있습니다.", "Removing one name reduces the count by one. Both cases still have a name that opens the same file."],
} satisfies PredictionTask;
