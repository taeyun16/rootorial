import { useLocale } from "../../features/localization/localization";

// Only split the fixed lesson examples. User input belongs to the shell.
function describe(token: string, ko: boolean) {
  switch (token) {
    case "pwd": return ko ? "현재 폴더의 전체 경로를 출력해요." : "Print the full path of the current folder.";
    case "cd": return ko ? "작업할 폴더를 바꿔요." : "Change the working directory.";
    case "~": return ko ? "내 홈 폴더를 가리켜요." : "Your home directory.";
    case "cat": return ko ? "뒤에 지정한 파일의 내용을 보여 줘요." : "Display the contents of the following file.";
    case "mkdir": return ko ? "폴더를 만들어요." : "Create a directory.";
    case "-p": return ko ? "빠진 상위 폴더도 만들고, 폴더가 이미 있어도 계속해요." : "Create missing parents and accept existing directories.";
    case "lab": return ko ? "지금 위치에 만들 폴더 이름이에요." : "The name of the folder to create here.";
    case "echo": return ko ? "뒤에 오는 글을 출력해요." : "Print the text that follows.";
    case ">": return ko ? "출력을 파일로 보내요. 쓰기 권한이 있으면 기존 내용이 바뀌어요." : "Send output to a file, replacing its contents if allowed.";
    case "/etc/os-release": return ko ? "운영체제 정보 파일이에요. 여기서는 읽기만 가능해요." : "The OS information file. You can only read it here.";
    case "lab/notes.txt": return ko ? "현재 폴더 아래 lab에 있는 메모 파일이에요." : "The notes file in the lab subfolder.";
    default: return ko ? "큰따옴표 안의 글을 한 덩어리로 전달해요." : "The quotes keep the text together.";
  }
}

export function CommandBuilder({ example, draft, onFill, inputId }: {
  example: string;
  draft: string;
  onFill: (command: string, ready: boolean) => void;
  inputId: string;
}) {
  const ko = useLocale().locale === "ko";
  const parts = example.match(/"[^"]*"|\S+/g) ?? [];
  const prefix = (n: number) => parts.slice(0,n).join(" ");
  const at = draft.trim() ? parts.findIndex((_,i) => prefix(i+1) === draft.trim()) : -1;
  const custom = !!draft.trim() && at < 0;
  const done = draft.trim() === example;
  return (
    <details className="command-builder">
      <summary>{ko ? "명령어를 한 조각씩 조립하기" : "Build this command step by step"}</summary>
      <ol>
        {parts.map((part,i) => (
          <li key={part} data-added={i <= at}>
            <code>{part}</code><span>{describe(part,ko)}</span>
          </li>
        ))}
      </ol>
      {custom ? <p>{ko ? "작성 중인 명령을 그대로 두었어요. 입력칸을 비우면 다시 조립할 수 있어요." : "Your draft is intact. Clear the prompt to start building."}</p>
        : done ? <p>{ko ? "조립 끝. 아래 입력칸에서 Enter를 눌러 결과를 확인하세요." : "Ready. Press Enter in the prompt below to see the result."}</p>
        : <button type="button" aria-controls={inputId} onClick={() => onFill(prefix(at + 2), at + 2 === parts.length)}>
            {ko ? "추가" : "Add"} <code>{parts[at+1]}</code> · {at+2}/{parts.length}
          </button>}
    </details>
  );
}
