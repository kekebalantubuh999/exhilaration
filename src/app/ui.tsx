import { drawArt } from "./drawArt";
import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import { initial, save } from "../features/cash/api";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
export const Data = createContext(initial);
export const useData = () => useContext(Data);
const illustrations = new Set([
  "anggota",
  "pengumuman",
  "tugas",
  "jadwal",
  "piket",
  "materi",
  "saran",
  "bantuan",
]);
export function FeatureArt({
  section,
  fallback,
}: {
  section: string;
  fallback?: IconName;
}) {
  const name = section.replace(/^\//, "");
  if (!illustrations.has(name)) return fallback ? <Icon n={fallback} /> : null;
  return (
    <img
      className={"feature-art" + (name === "anggota" ? " feature-people" : "")}
      src={"/images/fitur/" + name + ".jpg"}
      onLoad={drawArt}
      width="64"
      height="64"
      loading="lazy"
      alt=""
    />
  );
}
export function useRole() {
  const { me } = useData(),
    role = me?.role,
    admin = role === "admin",
    finance = admin || role === "finance";
  return {
    admin,
    finance,
    staff: finance || role === "observer",
    role,
    editor: role === "editor" || admin || role === "finance",
  };
}
const paths = {
  home: "M3 10 12 3l9 7v11h-6v-7H9v7H3Z",
  wallet: "M20 8H5a2 2 0 0 1 0-4h13v4M3 6v13a2 2 0 0 0 2 2h15V8m1 5h-6v4h6z",
  book: "M5 4h14v17H5a2 2 0 0 1 0-4h14M3 19V6a2 2 0 0 1 2-2M8 9h6",
  calendar: "M3 6h18v15H3zM3 10h18M8 3v5m8-5v5M7 14h2m3 0h2m3 0h1M7 17h2m3 0h2",
  users:
    "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 4a4 4 0 0 1 0 7m1 4q5 0 5 6",
  school: "M2 9 12 4l10 5-10 5zM6 12v5q6 5 12 0v-5m4-3v7",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  moon: "M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2",
  menu: "M4 6h16M4 12h16M4 18h16",
  plus: "M5 12h14M12 5v14",
  left: "m15 5-7 7 7 7",
  right: "m9 5 7 7-7 7",
  down: "m6 9 6 6 6-6",
  person: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
  org: "M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 8v4m-6 4v-4h12v4",
  instagram:
    "M8 3h8q5 0 5 5v8q0 5-5 5H8q-5 0-5-5V8q0-5 5-5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0m1-5h.1",
};
export type IconName = keyof typeof paths;
export function Icon({ n }: { n: IconName }) {
  return (
    <svg
      aria-hidden
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[n]} />
    </svg>
  );
}
export function Photo({
  src,
  name,
  job = "Anggota",
}: {
  src?: string | null;
  name: string;
  job?: string;
}) {
  const [bad, set] = useState(false);
  return src && !bad ? (
    <img
      className="avatar"
      loading="lazy"
      alt={"Foto " + name + ", " + job}
      src={src}
      onError={() => set(true)}
    />
  ) : (
    <span className="avatar">
      {name
        .split(" ")
        .slice(0, 2)
        .map((s) => s[0])
        .join("")}
    </span>
  );
}
export function Field({
  label,
  name,
  type = "text",
  value,
  optional = false,
}: {
  label: string;
  name: string;
  type?: string;
  value?: string | number;
  optional?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        required={!optional}
        min={type === "number" ? 0 : undefined}
        defaultValue={value}
      />
    </label>
  );
}
export type Payload = Record<string, unknown>;
export function Action({
  op,
  children,
  label = "Simpan",
  extra = {},
  prepare,
  confirmText,
  onDone,
}: {
  op: string;
  children?: ReactNode;
  label?: string;
  extra?: Payload;
  prepare?: (v: Payload) => Payload;
  confirmText?: string;
  onDone?: () => void;
}) {
  const qc = useQueryClient(),
    [busy, set] = useState(false),
    [msg, setMsg] = useState(""),
    key = useRef(""),
    last = useRef("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    setMsg("");
    try {
      let x: Payload = { ...Object.fromEntries(new FormData(form)), ...extra };
      if (prepare) x = prepare(x);
      if (
        "amount" in x &&
        x.amount !== "" &&
        !z.string().regex(/^\d+$/).safeParse(x.amount).success
      )
        throw Error("Masukkan rupiah utuh.");
      if (confirmText && !confirm(confirmText)) return;
      const fingerprint = JSON.stringify(x);
      if (!key.current || last.current !== fingerprint)
        key.current = crypto.randomUUID();
      last.current = fingerprint;
      set(true);
      await save(op, x, key.current);
      key.current = "";
      await qc.invalidateQueries({ queryKey: ["state"] });
      form.reset();
      setMsg("Tersimpan.");
      onDone?.();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Gagal menyimpan. Coba lagi.");
    } finally {
      set(false);
    }
  }
  return (
    <form onSubmit={submit}>
      {children}
      <button className="btn" disabled={busy}>
        {busy ? "Menyimpan…" : label}
      </button>
      {msg && <small role="status">{msg}</small>}
    </form>
  );
}
