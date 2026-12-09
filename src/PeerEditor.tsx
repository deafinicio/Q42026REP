import { t } from "./i18n";
import { useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import {
  featureGalleryIds,
  featurePhotos,
  isFeatureGallery,
} from "./galleries";
import { parseReport, type Report } from "./report";
const localOrigin = Symbol("local"),
  remoteOrigin = Symbol("peer");
function fields(data: Report) {
  const out: Record<string, string> = {};
  for (const k of [
    "conclusions",
    "nextSteps",
    "conclusionsEn",
    "nextStepsEn",
    "slides",
  ] as const)
    out[k] = JSON.stringify(data[k] ?? (k === "slides" ? {} : []));
  for (const id of featureGalleryIds)
    out["gallery." + id] = JSON.stringify(featurePhotos(id, data));
  data.months.forEach((m, i) => {
    for (const [k, v] of Object.entries(m))
      out[i + "." + k] = JSON.stringify(v);
  });
  return out;
}
function merge(doc: Y.Doc, data: Report) {
  const map = doc.getMap<string>("report");
  doc.transact(() => {
    for (const [k, v] of Object.entries(fields(data)))
      if (map.get(k) !== v) map.set(k, v);
  }, localOrigin);
}
function read(doc: Y.Doc, base: Report) {
  const obj = structuredClone(base);
  for (const [k, v] of doc.getMap<string>("report")) {
    if (
      [
        "conclusions",
        "nextSteps",
        "conclusionsEn",
        "nextStepsEn",
        "slides",
      ].includes(k)
    )
      Object.assign(obj, { [k]: JSON.parse(v) });
    else {
      const [idx, key] = k.split(".");
      if (idx === "gallery" && isFeatureGallery(key)) {
        obj.featurePhotos = { ...obj.featurePhotos, [key]: JSON.parse(v) };
        continue;
      }
      if (
        !/^[0-4]$/.test(idx) ||
        ![
          "id",
          "photos",
          "highlight",
          "highlightEn",
          "sessions",
          "participants",
          "communities",
        ].includes(key)
      )
        continue;
      Object.assign(obj.months[Number(idx)], { [key]: JSON.parse(v) });
    }
  }
  return parseReport(obj);
}
const noRoute =
  "Браузер не надав локального мережевого маршруту. Для спільного редагування відкрийте звіт у браузері з доступом до локальної мережі.";
function hasRoute(desc: RTCSessionDescriptionInit | null) {
  return /^a=candidate:/m.test(desc?.sdp ?? "");
}
async function description(pc: RTCPeerConnection, offer: boolean) {
  await pc.setLocalDescription(
    offer ? await pc.createOffer() : await pc.createAnswer(),
  );
  if (pc.iceGatheringState !== "complete")
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        pc.removeEventListener("icegatheringstatechange", onState);
        resolve();
      };
      const onState = () => {
        if (pc.iceGatheringState === "complete") done();
      };
      const timer = setTimeout(done, 5000);
      pc.addEventListener("icegatheringstatechange", onState);
    });
  return JSON.stringify(pc.localDescription?.toJSON());
}
export default function PeerEditor({
  value,
  onData,
}: {
  value: Report;
  onData: (d: Report) => void;
}) {
  const latest = useRef(value),
    apply = useRef(onData);
  latest.current = value;
  apply.current = onData;
  const session = useRef<{
    pc: RTCPeerConnection;
    doc: Y.Doc;
    live: boolean;
  } | null>(null);
  const [signal, write] = useState(""),
    [out, show] = useState(""),
    [status, say] = useState(""),
    [working, busy] = useState(false);
  useEffect(
    () => () => {
      session.current?.pc.close();
      session.current?.doc.destroy();
      session.current = null;
    },
    [],
  );
  useEffect(() => {
    const s = session.current;
    if (s?.live) merge(s.doc, value);
  }, [value]);
  function init(host: boolean) {
    session.current?.pc.close();
    session.current?.doc.destroy();
    const pc = new RTCPeerConnection({ iceServers: [] }),
      doc = new Y.Doc(),
      s = { pc, doc, live: false };
    session.current = s;
    if (host) merge(doc, latest.current);
    const attach = (ch: RTCDataChannel) => {
      const connected = () =>
        say(t("З’єднано. Зміни полів передаються між двома редакторами."));
      ch.binaryType = "arraybuffer";
      let parts: Uint8Array<ArrayBuffer>[] = [],
        length = 0,
        queue = Promise.resolve();
      const send = (u: Uint8Array) => {
        queue = queue
          .then(async () => {
            for (let i = 0; i < u.length; i += 8192) {
              if (ch.readyState !== "open") return;
              while (ch.bufferedAmount > 300000 && ch.readyState === "open")
                await new Promise((r) => setTimeout(r, 12));
              if (ch.readyState !== "open") return;
              ch.send(new Uint8Array(u.subarray(i, i + 8192)));
            }
            if (ch.readyState === "open") ch.send("end");
          })
          .catch(() => say(t("З’єднання перервано.")));
      };
      ch.onopen = () => {
        if (host) {
          merge(doc, latest.current);
          s.live = true;
          send(Y.encodeStateAsUpdate(doc));
          connected();
        }
      };
      ch.onclose = () => {
        s.live = false;
        if (session.current === s) say(t("Сеанс завершено."));
      };
      ch.onmessage = (e) => {
        try {
          if (e.data === "end") {
            const data = new Uint8Array(length);
            let offset = 0;
            parts.forEach((p) => {
              data.set(p, offset);
              offset += p.length;
            });
            parts = [];
            length = 0;
            Y.applyUpdate(doc, data, remoteOrigin);
            const next = read(doc, latest.current);
            latest.current = next;
            apply.current(next);
            if (!s.live) {
              s.live = true;
              connected();
            }
          } else if (e.data instanceof ArrayBuffer) {
            const bytes = new Uint8Array(e.data);
            length += bytes.length;
            if (length > 48e6) throw Error();
            parts.push(bytes);
          }
        } catch {
          ch.close();
          say(t("Отримано несумісні дані."));
        }
      };
      doc.on("update", (u: Uint8Array, origin: unknown) => {
        if (origin === localOrigin && s.live) send(u);
      });
    };
    if (host) attach(pc.createDataChannel("report"));
    else pc.ondatachannel = (e) => attach(e.channel);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed")
        say(t("З’єднання недоступне в цій мережі."));
    };
    return pc;
  }
  async function act(host: boolean) {
    busy(true);
    try {
      if (host) {
        const pc = init(true);
        show(await description(pc, true));
        say(
          hasRoute(pc.localDescription)
            ? t("Передайте запрошення колезі.")
            : noRoute,
        );
      } else {
        const remote = JSON.parse(signal) as RTCSessionDescriptionInit;
        if (remote.type === "offer") {
          const pc = init(false);
          await pc.setRemoteDescription(remote);
          show(await description(pc, false));
          say(
            hasRoute(pc.localDescription) && hasRoute(remote)
              ? t("Поверніть відповідь власнику запрошення.")
              : noRoute,
          );
        } else if (remote.type === "answer" && session.current) {
          await session.current.pc.setRemoteDescription(remote);
          if (
            !hasRoute(session.current.pc.localDescription) ||
            !hasRoute(remote)
          )
            say(noRoute);
          show("");
          write("");
        } else throw Error();
      }
    } catch {
      say(t("Перевірте код і підтримку WebRTC."));
    } finally {
      busy(false);
    }
  }
  return (
    <details className="peer">
      <summary>{t("Спільне редагування в локальній мережі")}</summary>
      <p className="hint">
        {t(
          "Один редактор створює запрошення. Другий вставляє його та повертає відповідь. Після з’єднання обидва працюють із чернеткою автора запрошення. Збереження на кожному пристрої окреме.",
        )}
      </p>
      <div className="studio-tools">
        <button disabled={working} onClick={() => act(true)}>
          {t("Створити запрошення")}
        </button>
      </div>
      <label>
        {t("Запрошення або відповідь колеги")}
        <textarea
          rows={2}
          value={signal}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <div className="studio-tools">
        <button disabled={working || !signal} onClick={() => act(false)}>
          {t("Прийняти код")}
        </button>
      </div>
      {out && (
        <label>
          {t("Код для колеги")}
          <textarea
            rows={2}
            readOnly
            value={out}
            onFocus={(e) => e.target.select()}
          />
        </label>
      )}
      <span role="status" className="hint">
        {t(status)}
      </span>
    </details>
  );
}
