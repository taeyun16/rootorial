import type {
  LinuxCommandResult,
  LinuxFilesystemSnapshot,
} from "./linuxShell";

export const linuxNoteText = "absolute paths start at /";
export const linuxNoteCommand = `echo "${linuxNoteText}" > lab/notes.txt`;

export type LinuxShellObservations = Readonly<{
  relativeDirectory: boolean;
  relativeWrite: boolean;
  currentDirectory: boolean;
  osRelease: boolean;
  protectedFileDenied: boolean;
}>;

export const emptyLinuxShellObservations: LinuxShellObservations = Object.freeze({
  relativeDirectory: false,
  relativeWrite: false,
  currentDirectory: false,
  osRelease: false,
  protectedFileDenied: false,
});

export function recordLinuxShellObservations(
  current: LinuxShellObservations,
  result: LinuxCommandResult,
): LinuxShellObservations {
  const write = result.evidence.find(
    (event) => event.kind === "write-file" && event.path === "/home/student/lab/notes.txt",
  );
  return Object.freeze({
    relativeDirectory: current.relativeDirectory || result.evidence.some(
      (event) => event.kind === "ensure-directory" && event.relative && event.path === "/home/student/lab",
    ),
    relativeWrite: write?.kind === "write-file" ? write.relative : current.relativeWrite,
    currentDirectory:
      current.currentDirectory ||
      result.evidence.some(({ kind }) => kind === "printed-working-directory"),
    osRelease:
      current.osRelease ||
      result.evidence.some(
        (evidence) =>
          evidence.kind === "read-file" &&
          evidence.path === "/etc/os-release",
      ),
    protectedFileDenied:
      current.protectedFileDenied ||
      result.evidence.some(
        (evidence) =>
          evidence.kind === "write-denied" &&
          evidence.path === "/etc/os-release",
      ),
  });
}

export function linuxShellTaskState(
  observations: LinuxShellObservations,
  filesystem: LinuxFilesystemSnapshot,
  chapterMode: boolean,
): readonly boolean[] {
  const labDirectory = filesystem["/home/student/lab"];
  const notes = filesystem["/home/student/lab/notes.txt"];
  const coreTasks = [
    observations.currentDirectory,
    observations.osRelease,
    labDirectory?.type === "directory" && (!chapterMode || observations.relativeDirectory),
    notes?.type === "file" && (!chapterMode || observations.relativeWrite) &&
      notes.content.trim() === linuxNoteText,
  ];

  return chapterMode
    ? [...coreTasks, observations.protectedFileDenied]
    : coreTasks;
}
