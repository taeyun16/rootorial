import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useLocale } from "../../features/localization/localization";
import { CommandBuilder } from "./CommandBuilder";
import { ChapterStartLink } from "../ChapterStartLink";
import "./shell-guidance.css";
import { useTerminalOutput } from "./useTerminalOutput";
import { useShellHistory } from "./useShellHistory";
import {
  createLinuxShellState,
  runLinuxCommand,
  snapshotFilesystem,
  type LinuxShellState,
} from "../../features/linux-shell/linuxShell";
import {
  emptyLinuxShellObservations,
  linuxNoteCommand,
  linuxNoteText,
  linuxShellTaskState,
  recordLinuxShellObservations,
} from "../../features/linux-shell/linuxShellMastery";

type TranscriptEntry = {
  id: number;
  cwd: string;
  command: string;
  output: string;
  exitCode: number;
  observedDenial: boolean;
  effect: string;
  path?: string;
};

type LinuxShellWorkspaceProps = {
  id?: string;
  variant?: "experiment" | "chapter";
  onCompletionChange?: (complete: boolean) => void;
};

const copy = {
  ko: {
    simulatorEyebrow: "GUIDED SHELL · DETERMINISTIC MODEL",
    simulatorTitle: "경로가 움직이는 규칙부터 익히기",
    chapterTitle: "명령 다섯 개로 시작하는 셸",
    simulatorSummary: "이 터미널은 실제 커널이 아니라 수업을 위해 만든 인메모리 모델입니다. 명령 결과는 Linux와 닮았지만, 현재 디렉터리와 파일 트리가 어떻게 변하는지 즉시 나란히 볼 수 있습니다.",
    chapterSummary: "명령의 출력과 종료 상태, 그리고 실제로 바뀐 파일 트리를 함께 확인합니다. 마지막에는 보호된 시스템 파일에 쓰기를 시도해 오류도 중요한 관찰 결과라는 사실을 확인합니다.",
    simulatorBadge: "교육용 시뮬레이터 · 실제 Linux 아님",
    reset: "처음 상태로",
    promptLabel: "교육용 Linux 명령 입력",
    run: "실행",
    placeholder: "명령을 입력하세요",
    welcome: "Rootorial 셸 시뮬레이터\n지원되는 학습 명령은 `help`로 확인하세요.",
    commandCompleted: "명령 완료",
    commandFailed: "명령 실패",
    examples: "명령 예시",
    tasks: "첫 번째 실습",
    chapterTasks: "필수 실습",
    taskSummary: "경로를 확인하고, 설정 파일을 읽고, 내 디렉터리와 메모를 만드세요.",
    chapterTaskSummary: "다섯 관찰을 모두 마치면 이 챕터의 실습 조건을 통과합니다. 명령 버튼은 입력만 채우므로 직접 실행해야 합니다.",
    taskItems: [
      ["현재 위치 확인", "pwd"],
      ["배포판 정보 읽기", "cat /etc/os-release"],
      ["실습 디렉터리 만들기", "mkdir -p /home/student/lab"],
      ["경로 규칙 기록하기", "echo \"absolute paths start at /\" > /home/student/lab/notes.txt"],
    ],
    reasons: [
      "pwd는 지금 작업하는 폴더의 전체 경로를 보여 줘요.",
      "cat으로 파일 내용을 읽어요. 첫 줄에서 운영체제 이름을 찾아보세요.",
      "mkdir로 현재 폴더 아래에 lab을 만들어요. 이미 있어도 -p를 쓰면 괜찮아요.",
      "echo로 쓴 문장을 > 오른쪽의 파일에 저장해요. 파일이 있으면 내용을 덮어써요.",
      "일반 사용자는 이 파일에 쓸 수 없어요. Permission denied가 나오면 성공이에요.",
    ],
    chapterTaskItems: [
      ["현재 위치 확인", "pwd"],
      ["배포판 정보 읽기", "cat /etc/os-release"],
      ["상대 경로로 실습 디렉터리 만들기", "mkdir -p lab"],
      ["상대 경로에 규칙 기록하기", linuxNoteCommand],
    ],
    permissionTask: ["보호된 파일의 권한 오류 관찰", "echo \"change\" > /etc/os-release"],
    completed: "완료",
    taskProgress: "개 과제 완료",
    filesystem: "가상 파일시스템",
    filesystemSummary: "읽거나 쓴 파일과 현재 위치를 확인해요.",
    file: "파일",
    directory: "디렉터리",
    emptyFile: "빈 파일",
    selectEntry: "파일을 선택하면 내용을 볼 수 있습니다.",
  },
  en: {
    simulatorEyebrow: "GUIDED SHELL · DETERMINISTIC MODEL",
    simulatorTitle: "Learn the rules that move paths first",
    chapterTitle: "Your first five shell commands",
    simulatorSummary: "This terminal is an in-memory teaching model, not a real kernel. Its commands resemble Linux, while the current directory and file tree remain visible beside every change.",
    chapterSummary: "Inspect command output and exit status alongside the file tree that actually changed. Finish by trying to write to a protected system file and treating the error as useful evidence.",
    simulatorBadge: "Teaching simulator · not real Linux",
    reset: "Reset state",
    promptLabel: "Teaching Linux command",
    run: "Run",
    placeholder: "Enter a command",
    welcome: "Rootorial shell simulator\nType `help` to see the supported learning commands.",
    commandCompleted: "Command completed",
    commandFailed: "Command failed",
    examples: "Command examples",
    tasks: "First lab",
    chapterTasks: "REQUIRED LAB",
    taskSummary: "Inspect your path, read system information, then create a directory and a note.",
    chapterTaskSummary: "Complete all five observations to pass this chapter lab. A command button only fills the prompt; you still run it yourself.",
    taskItems: [
      ["Check the current path", "pwd"],
      ["Read distribution info", "cat /etc/os-release"],
      ["Create a lab directory", "mkdir -p /home/student/lab"],
      ["Record the path rule", "echo \"absolute paths start at /\" > /home/student/lab/notes.txt"],
    ],
    reasons: [
      "Use pwd to print the full path of your working directory.",
      "Use cat to read a file. Look for the OS name in its first line.",
      "Use mkdir to create lab here. With -p it is fine if the directory already exists.",
      "echo prints the message. > saves it to the file on the right, replacing any existing content.",
      "Regular users cannot write here. Getting Permission denied is the goal.",
    ],
    chapterTaskItems: [
      ["Check the current path", "pwd"],
      ["Read distribution info", "cat /etc/os-release"],
      ["Create a lab directory with a relative path", "mkdir -p lab"],
      ["Record the rule at a relative path", linuxNoteCommand],
    ],
    permissionTask: ["Observe a permission error on a protected file", "echo \"change\" > /etc/os-release"],
    completed: "Done",
    taskProgress: "tasks complete",
    filesystem: "Virtual filesystem",
    filesystemSummary: "Inspect files and your working directory.",
    file: "File",
    directory: "Directory",
    emptyFile: "Empty file",
    selectEntry: "Select a file to inspect its contents.",
  },
} as const;

const experimentCommands = [
  "pwd",
  "ls -la",
  "cat /etc/os-release",
  "mkdir -p /home/student/lab",
  'echo "absolute paths start at /" > /home/student/lab/notes.txt',
  "tree /home/student",
] as const;

function promptPath(state: LinuxShellState) {
  if (state.cwd === state.home) return "~";
  if (state.cwd.startsWith(`${state.home}/`)) return `~${state.cwd.slice(state.home.length)}`;
  return state.cwd;
}

function fileName(path: string) {
  return path === "/" ? "/" : path.slice(path.lastIndexOf("/") + 1);
}

function compactPromptPath(state: LinuxShellState) {
  return state.cwd === state.home ? "~" : fileName(state.cwd);
}

export function LinuxShellWorkspace({
  id = "shell-lab",
  variant = "experiment",
  onCompletionChange,
}: LinuxShellWorkspaceProps) {
  const { locale } = useLocale();
  const c = copy[locale];
  const exampleCommands = variant === "chapter"
    ? ["pwd", "ls -la", "cat /etc/os-release", c.chapterTaskItems[2][1], c.chapterTaskItems[3][1], "tree /home/student"]
    : experimentCommands;
  const [shellState, setShellState] = useState(() => createLinuxShellState(locale));
  const [observations, setObservations] = useState(emptyLinuxShellObservations);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [command, setCommand] = useState("");
  const [clipped, setClipped] = useState(false);
  const [filled, setFilled] = useState(false);
  const history = useShellHistory();
  const treeRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [selectedPath, setSelectedPath] = useState("/home/student/readme.txt");
  const inputRef = useRef<HTMLInputElement>(null);
  const transcriptId = useRef(0);
  const inputId = `${id}-command`;
  const previewId = `${id}-file-preview`;

  const terminalRef = useTerminalOutput<HTMLDivElement>(transcript.length);

  const filesystem = useMemo(() => snapshotFilesystem(shellState), [shellState]);
  const filesystemEntries = useMemo(
    () => Object.entries(filesystem).sort(([left], [right]) => left.localeCompare(right)),
    [filesystem],
  );
  const selectedEntry = filesystem[selectedPath];
  const lastTranscript = transcript.at(-1);
  const chapter = variant === "chapter";
  useEffect(() => {
    if (!chapter) return;
    const tree = treeRef.current;
    const node = tree?.querySelector(`button[data-path="${CSS.escape(selectedPath)}"]`);
    if (tree && node) {
      const bounds = tree.getBoundingClientRect();
      const box = node.getBoundingClientRect();
      if (box.top < bounds.top || box.bottom > bounds.bottom) {
        tree.scrollTop += box.top - bounds.top - (bounds.height - box.height) / 2;
      }
    }
    previewRef.current?.scrollTo(0, 0);
  }, [chapter, selectedPath]);
  const ko = locale === "ko";
  // Keep native single-line editing, Enter and history navigation. Mirror only
  // text that scrolls out of view, including after a window or font resize.
  useEffect(() => {
    const input = inputRef.current;
    if (!chapter || !input || !command) {
      setClipped(false);
      return;
    }
    const measure = () => setClipped(input.scrollWidth > input.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(input);
    return () => observer.disconnect();
  }, [chapter, command]);
  const guidance = chapter && lastTranscript && lastTranscript.exitCode !== 0
    ? lastTranscript.observedDenial
      ? (ko ? "예상한 권한 오류입니다. 보호된 파일에 쓸 수 없음을 확인했습니다." : "Expected permission error. You confirmed that the protected file cannot be changed.")
      : lastTranscript.exitCode === 127
        ? (ko ? "명령을 찾지 못했어요. 철자를 확인하거나 help로 명령 목록을 보세요." : "Command not found. Check the spelling or run help to list commands.")
        : (ko ? "명령을 실행하지 못했어요. pwd로 현재 폴더를 확인하고 명령과 경로를 다시 살펴보세요." : "The command failed. Run pwd to check your folder, then review the command and path.")
    : "";
  const terminalAnnouncement = lastTranscript
    ? `${lastTranscript.command}. ${lastTranscript.effect} ${lastTranscript.path ?? ""}. exit ${lastTranscript.exitCode}. ${lastTranscript.exitCode === 0 ? c.commandCompleted : c.commandFailed}${lastTranscript.output ? `: ${lastTranscript.output}` : ""}`
    : "";

  const taskState = useMemo(() => {
    return linuxShellTaskState(observations, filesystem, variant === "chapter");
  }, [filesystem, observations, variant]);

  const isComplete = taskState.every(Boolean);
  const notes = filesystem["/home/student/lab/notes.txt"];
  const showNoteHelp = variant === "chapter" && filesystem["/home/student/lab"]?.type === "directory" && !taskState[3];
  const wrongNote = notes?.type === "file" && notes.content.trim() !== linuxNoteText;

  useEffect(() => {
    onCompletionChange?.(isComplete);
  }, [isComplete, onCompletionChange]);

  const executeCommand = (source: string) => {
    const line = source.trim();
    if (!line) return;
    const result = runLinuxCommand(shellState, line);
    const event = result.evidence.at(-1);
    const changedDirectory = result.state.cwd !== shellState.cwd;
    const path = changedDirectory ? result.state.cwd : event?.path;
    const effects = {
      "ensure-directory": path && shellState.filesystem[path]
        ? (ko ? "이미 있는 폴더" : "Directory exists") : (ko ? "폴더 생성" : "Directory created"),
      "write-file": ko ? "파일 저장" : "File saved",
      "write-denied": ko ? "쓰기 거부" : "Write denied",
      "read-file": ko ? "파일 읽기" : "File read",
      "printed-working-directory": ko ? "현재 위치" : "Working directory",
    };
    const effect = changedDirectory ? (ko ? "위치 이동" : "Changed directory") : event ? effects[event.kind] : "";
    if (chapter && path && result.state.filesystem[path]) setSelectedPath(path);
    const entry: TranscriptEntry = {
      path,
      effect,
      id: transcriptId.current++,
      cwd: shellState.cwd,
      command: line,
      output: result.output,
      exitCode: result.exitCode,
      observedDenial: result.evidence.some((event) => event.kind === "write-denied" && event.path === "/etc/os-release"),
    };
    setShellState(result.state);
    setObservations((current) => recordLinuxShellObservations(current, result));
    setTranscript((current) => result.clearScreen ? [] : [...current, entry]);
    history.remember(line);
    setCommand("");
    setFilled(false);
  };

  function fillCommand(example: string) {
    setCommand(example);
    history.leave();
    setFilled(true);
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.scrollIntoView({ block: "center", behavior: "instant" });
  }

  const submitCommand = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    executeCommand(command);
  };

  const resetShell = () => {
    setFilled(false);
    setShellState(createLinuxShellState(locale));
    setObservations(emptyLinuxShellObservations);
    setTranscript([]);
    history.reset();
    setCommand("");
    setSelectedPath("/home/student/readme.txt");
    inputRef.current?.focus();
  };

  const taskItems = variant === "chapter"
    ? [...c.chapterTaskItems, c.permissionTask]
    : c.taskItems;
  const nextIndex = taskState.findIndex((done) => !done);
  const returnHome = (nextIndex === 2 || nextIndex === 3) && shellState.cwd !== shellState.home;
  const nextTask = returnHome
    ? [ko ? "상대 경로를 쓰기 전에 홈 폴더로 돌아가기" : "Return home before using a relative path", "cd ~"]
    : taskItems[nextIndex];
  const purpose = returnHome
    ? (ko ? "~는 내 홈 폴더를 가리켜요. cd는 작업할 폴더를 바꿔요." : "~ means home. Use cd to change the working directory.")
    : c.reasons[nextIndex];
  const progress = `${taskState.filter(Boolean).length}/${taskState.length}`;

  return (
    <section
      className={`linux-shell-section${variant === "chapter" ? " linux-shell-lesson-section" : ""}`}
      id={id}
      aria-labelledby={`${id}-title`}
    >
      <div className="linux-runtime-heading">
        <div>
          {!chapter && <p className="section-index">{c.simulatorEyebrow}</p>}
          <h2 id={`${id}-title`}>{variant === "chapter" ? c.chapterTitle : c.simulatorTitle}</h2>
          {!chapter && <p>{c.simulatorSummary}</p>}
        </div>
        <span className="linux-simulator-badge">{c.simulatorBadge}</span>
      </div>

      <div className="linux-shell-workspace">
        <div className="linux-sim-terminal">
          {chapter && <div className="shell-instructions">
            <div className="shell-task-guide">
              <div className="shell-steps" aria-hidden="true">
                {taskItems.map(([title], index) => <span key={title} data-complete={taskState[index]} />)}
              </div>
              {guidance && <p className={lastTranscript?.observedDenial ? "shell-expected" : "shell-correction"}>{guidance}</p>}
              <p id={`${id}-next`} role="status" aria-atomic="true">
                <b>{progress} {ko ? "완료" : "done"}</b>{" "}
                {nextTask ? nextTask[0] : (ko ? "필수 실습을 마쳤습니다." : "Required lab complete.")}
              </p>
              {nextTask && <p className="shell-purpose">{purpose}</p>}
              {nextTask ? (
                <button type="button" onClick={() => fillCommand(nextTask[1])} aria-controls={inputId}>
                  <code>{nextTask[1]}</code> <span>{ko ? "입력하기" : "Fill in"}</span>
                </button>
              ) : (
                <ChapterStartLink href="#check" className="shell-to-check">
                  {ko ? "이해 확인으로 이동" : "Go to the concept check"} →
                </ChapterStartLink>
              )}
            </div>
            {nextTask && <CommandBuilder key={nextTask[1]} example={nextTask[1]} draft={command} inputId={inputId}
              onFill={(line, ready) => {
                if (ready) fillCommand(line);
                else { history.leave(); setCommand(line); setFilled(false); }
              }} />}
          </div>}
          <div className="linux-terminal-toolbar">
            <div aria-hidden="true"><span /><span /><span /></div>
            <strong>
              {!chapter && <>student@rootorial:{promptPath(shellState)}</>}
              <span className="shell-location">
                <span>{locale === "ko" ? "현재 위치" : "Working directory"}</span>
                <code>/</code>
                {shellState.cwd.split("/").filter(Boolean).map((part, index, parts) =>
                  <code key={parts.slice(0, index + 1).join("/")}>{part}</code>)}
              </span>
            </strong>
          </div>
          <div className="linux-terminal-scroll" ref={terminalRef}>
            {chapter && transcript.length === 0 ? (
              <div className="shell-welcome">
                <b>{ko ? "명령을 기다리는 중" : "Waiting for a command"}</b>
                <span>{ko ? "위의 입력하기를 누르고 실행해 보세요. 여기에 결과가 표시돼요." : "Select Fill in above, then Run. The result will appear here."}</span>
              </div>
            ) : !chapter && <pre className="linux-terminal-welcome">{c.welcome}</pre>}
            {transcript.map((entry) => (
              <div className="linux-terminal-entry" key={entry.id}>
                <div><span>student@rootorial:{promptPath({ ...shellState, cwd: entry.cwd })}$</span> {entry.command}</div>
                {entry.output ? <pre className={entry.exitCode === 0 ? undefined : "is-error"}>{entry.output}</pre> : null}
                {chapter && <div className="shell-effect" data-failed={entry.exitCode !== 0}>
                  <b>exit {entry.exitCode}</b>
                  <span>{entry.observedDenial ? (ko ? "예상한 거부" : "Expected denial")
                    : entry.exitCode === 0 ? (ko ? "성공" : "Success") : (ko ? "실패" : "Failed")}</span>
                  {entry.effect && <span>{entry.effect} <code>{entry.path}</code></span>}
                </div>}
              </div>
            ))}
          </div>
          <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{terminalAnnouncement} {guidance}</p>
          <form className="linux-terminal-form" onSubmit={submitCommand}>
            <label className={chapter ? "shell-prompt-label" : "sr-only"} htmlFor={inputId}>{c.promptLabel}</label>
            <span aria-hidden="true">{compactPromptPath(shellState)}$</span>
            <input
              id={inputId}
              ref={inputRef}
              value={command}
              onChange={(event) => { history.leave(); setCommand(event.target.value); setFilled(false); }}
              onKeyDown={(event) => {
                const line = history.recall(event);
                if (line === undefined) return;
                setFilled(false);
                setCommand(line);
              }}
              placeholder={c.placeholder}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              enterKeyHint="go"
              aria-describedby={chapter ? `${id}-next ${id}-run-hint` : undefined}
              spellCheck={false}
            />
            <button type="submit" disabled={!command.trim()}>{c.run}</button>
            {chapter && clipped && command && (
              <div className="command-preview" aria-hidden="true">
                {command === nextTask?.[1]
                  ? (ko ? "✓ 입력한 명령이 위 예시와 일치합니다." : "✓ Your command matches the example above.")
                  : <>{ko ? "입력 중인 전체 명령" : "Full command before running"}<code>{command}</code></>}
              </div>
            )}
            {chapter && <small id={`${id}-run-hint`} role="status" aria-atomic="true">
              {filled
                ? (ko ? "입력만 했어요. 실행 또는 Enter를 누르세요." : "Command filled in. Press Run or Enter to execute it.")
                : (ko ? "명령을 입력한 뒤 실행 또는 Enter를 누르세요." : "Type a command, then press Run or Enter.")}
            </small>}
          </form>
          <div className="shell-tools">
            {chapter && <span>{ko ? "↑ ↓ 명령 기록 · help 명령 목록" : "↑ ↓ History · help lists commands"}</span>}
            <button className="shell-reset" type="button" onClick={resetShell}>{c.reset}</button>
          </div>
          {variant === "chapter" && (
            <div className="linux-note-help" role="status" aria-atomic="true">
              {showNoteHelp && <>
                {wrongNote && <p>
                  {locale === "ko" ? "저장된 내용이 예문과 달라요. 현재 내용" : "The saved text differs from the example. Current text"}
                  {" “"}{notes.content.trim().slice(0, 80)}{"”"}
                </p>}
                {shellState.cwd !== shellState.home && <p>{locale === "ko"
                  ? "먼저 cd ~ 명령으로 홈 폴더로 돌아오세요."
                  : "First run cd ~ to return to your home directory."}</p>}
                <p>{locale === "ko"
                  ? "따옴표 안의 문장까지 그대로 입력하세요."
                  : "Enter the full command including the text in quotes."}</p>
                <code>{linuxNoteCommand}</code>
              </>}
            </div>
          )}
        </div>

        <aside className="linux-filesystem-panel">
          <div className="linux-panel-heading"><div><p>{c.filesystem}</p><span>{c.filesystemSummary}</span></div><code>{shellState.cwd}</code></div>
          <div className="shell-inspection">
            <span>{locale === "ko" ? "실행 위치" : "Working directory"} <b>{shellState.cwd}</b></span>
            <span>{locale === "ko" ? "탐색기 선택" : "Inspected path"} <b>{selectedPath}</b></span>
            <strong>{locale === "ko" ? "선택해도 셸 위치는 유지됩니다. 이동은 cd로 합니다." : "Selecting a path keeps the shell here. Use cd to move."}</strong>
          </div>
          <div className="linux-filesystem-content">
            <div ref={treeRef} className="linux-file-tree" role="list" aria-label={c.filesystem}>
              {filesystemEntries.map(([path, entry]) => {
                const depth = path === "/" ? 0 : Math.max(0, path.split("/").length - 2);
                return (
                  <div role="listitem" key={path}>
                    <button
                      type="button"
                      data-path={path}
                      aria-current={selectedPath === path ? "true" : undefined}
                      aria-controls={previewId}
                      aria-label={`${entry.type === "directory" ? c.directory : c.file}: ${path}`}
                      className={selectedPath === path ? "is-selected" : undefined}
                      style={{ paddingInlineStart: `${12 + depth * 14}px` }}
                      onClick={() => setSelectedPath(path)}
                    >
                      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                        <path d={entry.type === "directory" ? "M2 5h8l3 3h9v12H2z M2 11h20" : "M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6m-6 4h4"} />
                      </svg>
                      {fileName(path)}
                    </button>
                  </div>
                );
              })}
            </div>
            <div
              aria-label={locale === "ko" ? "선택한 파일 정보" : "Selected file details"}
              aria-live="polite"
              ref={previewRef}
              className="linux-file-preview"
              id={previewId}
              role="region"
            >
              {selectedEntry ? (
                <>
                  <div><span>{selectedEntry.type === "file" ? c.file : c.directory}</span><code>{selectedPath}</code></div>
                  {chapter && <code className="shell-mode">{selectedEntry.mode} · {selectedEntry.owner}</code>}
                  {selectedEntry.type === "file" ? <pre>{selectedEntry.content || c.emptyFile}</pre> : <p>{c.selectEntry}</p>}
                </>
              ) : <p>{c.selectEntry}</p>}
            </div>
          </div>
        </aside>
      </div>

      {chapter && <p className="shell-task-summary">{c.chapterSummary}</p>}
      <div className="linux-practice-rail">
        <div className="linux-command-examples"><span>{c.examples}</span><div>{exampleCommands.map((example) => <button type="button" key={example} aria-controls={inputId} onClick={() => fillCommand(example)}>{example}</button>)}</div></div>
        <aside className="linux-task-card">
          <div><p className="section-index">{variant === "chapter" ? c.chapterTasks : c.tasks}</p><strong role="status" aria-live="polite" aria-atomic="true" aria-label={`${taskState.filter(Boolean).length}/${taskState.length} ${c.taskProgress}`}>{taskState.filter(Boolean).length}/{taskState.length}</strong></div>
          <p>{variant === "chapter" ? c.chapterTaskSummary : c.taskSummary}</p>
          {variant === "chapter" && (
            (filesystem["/home/student/lab"] && !observations.relativeDirectory) ||
            (filesystem["/home/student/lab/notes.txt"] && !observations.relativeWrite)
          ) && <p role="status">{locale === "ko"
            ? "경로가 이미 있어도 다시 연습할 수 있어요. cd ~ 로 홈에 돌아와 lab으로 시작하는 상대 경로로 남은 과제를 실행하세요."
            : "You can retry even if the path exists. Return home with cd ~ and run the remaining tasks with paths starting at lab."}</p>}
          <ol>
            {taskItems.map(([title, commandText], index) => (
              <li className={taskState[index] ? "is-complete" : undefined} key={title}>
                <span aria-hidden="true">{taskState[index] ? "✓" : index + 1}</span>
                <div><strong>{title}</strong><button type="button" aria-controls={inputId} onClick={() => fillCommand(commandText)}>{commandText}</button></div>
                {taskState[index] ? <small>{c.completed}</small> : null}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  );
}
