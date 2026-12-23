import { useState } from "react";
import { Experiment, Switch, useText } from "./Experiment";

export function Permissions() {
  const t = useText();
  const [cross, setCross] = useState(false);
  const [read, setRead] = useState(true);
  const allowed = cross && read;
  return (
    <Experiment
      kind="permissions"
      challenge={{
        goal: t("방문자가 Hello!를 읽게 하기", "Let the visitor read Hello!"),
        reached: allowed,
        show: () => { setCross(true); setRead(true); },
        reset: () => { setCross(false); setRead(true); },
      }}
      question={t("파일을 읽으려면 어떤 권한이 필요할까요?", "What lets a visitor read the file?")}
      action={t(
        "방문자는 소유자가 아니고 소유 그룹에도 속하지 않아요. 두 권한을 하나씩 바꿔 보세요.",
        "A visitor is outside the owner and group. Change the folder and file permissions one at a time.",
      )}
      result={
        allowed
          ? t("파일 열림 · Hello!", "File opened · Hello!")
          : cross
            ? t("파일에서 거부됨", "Blocked at the file")
            : t("폴더에서 거부됨", "Blocked at the folder")
      }
      explanation={
        allowed
          ? t(
              "폴더를 지나 note.txt를 열었어요. 701의 끝자리 1은 폴더 통과를, 644의 끝자리 4는 파일 읽기를 허용해요.",
              "The visitor can reach and read the named file. The final digit 1 allows traversal, 4 allows reading.",
            )
          : cross
            ? t(
                "폴더를 지났지만 파일의 마지막 숫자가 0이에요. 읽기를 허용해 보세요.",
                "The folder is open, but the file's last digit is 0. Allow reading.",
              )
            : t(
                "먼저 폴더를 통과할 권한이 필요해요. 이 단계에서 멈추면 파일의 읽기 권한까지 확인하지 못해요.",
                "The visitor needs permission to cross the folder first. The file permissions are never checked if that fails.",
              )
      }
    >
      <div className="primer-access">
        <div data-pass={cross}>
          <strong>lab/</strong>
          <b>70{cross ? 1 : 0}</b>
          <Switch active={cross} onChange={setCross}>
            {t("폴더 통과", "Traverse folder")}
          </Switch>
        </div>
        <div data-pass={allowed}>
          <strong>note.txt</strong>
          <b>64{read ? 4 : 0}</b>
          <Switch active={read} onChange={setRead}>
            {t("파일 읽기", "Read file")}
          </Switch>
        </div>
        <code>{allowed ? "Hello!" : "Permission denied"}</code>
      </div>
    </Experiment>
  );
}

export function ReceiveQueue() {
  const t = useText();
  const [count, setCount] = useState(0);
  const message = "HELLO";
  return (
    <Experiment
      kind="receive"
      challenge={{
        goal: t("앱에서 HELLO를 전부 읽기", "Read all of HELLO in the app"),
        reached: count === message.length,
        show: () => setCount(message.length),
        reset: () => setCount(0),
      }}
      question={t("도착한 글을 앱이 읽었을까요?", "Has the app read the message?")}
      action={t(
        "컴퓨터가 HELLO 다섯 글자를 받았어요. 한 번에 한 글자씩 앱으로 옮겨 보세요.",
        "The computer received HELLO. Let the app read one letter at a time.",
      )}
      controls={
        <>
          <button
            className="primer-change"
            type="button"
            disabled={count === message.length}
            onClick={() => setCount(count + 1)}
          >
            {t("한 글자 읽기", "Read one letter")} ↓
          </button>
          <button type="button" disabled={!count} onClick={() => setCount(0)}>
            {t("처음으로", "Reset")}
          </button>
        </>
      }
      result={t(`앱이 읽은 양 ${count} / 5바이트`, `App read ${count} of 5 bytes`)}
      explanation={
        count === 0
          ? t(
              "상대 TCP에 도착했다는 응답이 와도, 앱이 읽기 전까지는 다섯 글자가 모두 수신 큐에서 기다려요.",
              "TCP can acknowledge delivery while all five bytes are still waiting in the receive queue.",
            )
          : count === 5
            ? t(
                "앱이 다 읽어서 수신 큐가 비었어요. 이 예시에서 영문자 한 개는 1바이트예요.",
                "The queue is empty because the app read all five letters. Each letter is one byte here.",
              )
            : t(
                `지금까지 읽은 글자는 ‘${message.slice(0, count)}’예요. ‘${message.slice(count)}’ ${5 - count}바이트는 큐에 남아 있어요.`,
                `The app has read “${message.slice(0, count)}”. The last ${5 - count} bytes are still queued.`,
              )
      }
    >
      <div className="primer-bytes">
        {[false, true].map((app) => (
          <div key={app ? "app" : "queue"}>
            <strong>
              {app
                ? t("앱이 읽은 글자", "Read by the app")
                : t("도착해서 기다리는 곳 · 수신 큐", "Waiting in the receive queue")}
            </strong>
            {Array.from(message, (letter, i) => (
              <b key={message.slice(0, i + 1)} data-read={app}>
                {i < count === app ? letter : ""}
              </b>
            ))}
          </div>
        ))}
      </div>
    </Experiment>
  );
}

export function Balancer() {
  const t = useText();
  const [online, setOnline] = useState(true);
  const [last, setLast] = useState("B");
  const [counts, setCounts] = useState([0, 0]);
  const [whileOffline, setWhileOffline] = useState(0);
  const next = online && last === "B" ? "A" : "B";
  const total = counts[0] + counts[1];
  return (
    <Experiment
      kind="balancer"
      challenge={{
        goal: t("A 없이 두 요청을 B로 보내기", "Send two requests to B with A offline"),
        reached: !online && whileOffline >= 2,
        show: () => { setOnline(false); setLast("B"); setCounts([0, 2]); setWhileOffline(2); },
        reset: () => { setOnline(true); setLast("B"); setCounts([0, 0]); setWhileOffline(0); },
      }}
      question={t("서버 하나가 멈추면 어디로 보낼까요?", "Which server gets the next request?")}
      action={t(
        "A를 끄고 요청을 두 번 보내세요. 어느 서버의 숫자가 늘어날까요?",
        "Turn off A and send two requests. Which server’s count goes up?",
      )}
      controls={
        <>
          <Switch active={online} onChange={value => { setOnline(value); setWhileOffline(0); }}>
            {t("A 작동", "A online")}
          </Switch>
          <button
            type="button"
            className="primer-change"
            onClick={() => {
              setCounts([counts[0] + Number(next === "A"), counts[1] + Number(next === "B")]);
              if (!online) setWhileOffline(n => n + 1);
              setLast(next);
            }}
          >
            {t("요청 보내기", "Send request")} →
          </button>
          <button
            type="button"
            disabled={!total && online}
            onClick={() => {
              setOnline(true);
              setLast("B");
              setCounts([0, 0]); setWhileOffline(0);
            }}
          >
            {t("처음으로", "Reset")}
          </button>
        </>
      }
      result={t(`다음 요청 → 서버 ${next}`, `Next request → Server ${next}`)}
      explanation={
        online
          ? t(
              "이 예시에서는 두 서버가 정상이면 새 연결을 한 번씩 번갈아 맡아요.",
              "In this example the load balancer alternates new connections between the two healthy servers.",
            )
          : t(
              "상태 검사에서 A가 빠졌어요. 이전 기록은 유지되고 새 연결은 모두 B가 받아요.",
              "A failed its health check. Its old count stays the same while B takes every new connection.",
            )
      }
    >
      <div className="primer-bars">
        <strong>{t(`보낸 요청 ${total}건`, `Requests sent · ${total}`)}</strong>
        {counts.map((n, i) => (
          <div key={i ? "B" : "A"} data-off={!i && !online}>
            <span>{i ? "B" : online ? "A" : t("A 꺼짐", "A off")}</span>
            <i>
              <i style={{ width: (100 * n) / Math.max(total, 1) + "%" }} />
            </i>
            <b>{n}</b>
          </div>
        ))}
      </div>
    </Experiment>
  );
}
