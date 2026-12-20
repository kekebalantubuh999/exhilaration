import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FeatureArt, Field, useData, useRole } from "../app/ui";
import { db } from "../lib/auth";
import { dateLabel, today } from "../lib/date";
import {
  titles,
  weekdays,
  type Post,
  jakarta,
  isGallery,
  usePosts,
} from "./posts";
function Editor({
  section: s,
  post,
  close,
}: {
  section: string;
  post?: Post;
  close: () => void;
}) {
  const [msg, show] = useState(""),
    [busy, set] = useState(false),
    client = useQueryClient();
  const timed = ["galeri", "pengumuman", "tugas"].includes(s);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    set(true);
    const f = new FormData(e.currentTarget);
    const v = (n: string) => String(f.get(n) || "").trim() || null;
    let asset = post?.asset,
      bytes = post?.bytes;
    try {
      const file = f.get("file");
      if (file instanceof File && file.size) {
        if (file.size > 26214400) throw Error("Maksimal 25 MB");
        const path =
          crypto.randomUUID() +
          "." +
          file.name
            .split(".")
            .pop()
            ?.toLowerCase()
            .replace(/[^a-z0-9]/g, "");
        const { error } = await db!.storage
          .from(isGallery(s) ? "gallery" : "materials")
          .upload(path, file);
        if (error) throw error;
        asset = path;
        bytes = file.size;
      }
      const payload = {
        section: s,
        title: v("title"),
        subject: v("subject"),
        body: v("body"),
        weekday: v("weekday"),
        starts: v("starts"),
        ends: v("ends"),
        deadline: v("deadline") ? v("deadline") + ":00+07:00" : null,
        is_public: f.has("public"),
        pinned: f.has("pinned"),
        video: v("video"),
        asset,
        bytes,
      };
      const table = db!.from("class_posts");
      const { error } = await (post
        ? table.update(payload).eq("id", post.id)
        : table.insert(payload));
      if (error) throw error;
      await client.invalidateQueries({ queryKey: ["posts"] });
      close();
    } catch (err) {
      show((err as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <form className="card" onSubmit={submit}>
      <h2>
        {post ? "Ubah" : "Tambah"} {titles[s]}
      </h2>
      {s === "piket" && (
        <p>
          Nama petugas, kelompok, hari, dan keterangan akan terlihat oleh semua
          pengunjung.
        </p>
      )}
      {s === "jadwal" && (
        <p>
          Semua pengunjung bisa melihat mata pelajaran, guru, ruang, hari, dan
          jam pelajaran.
        </p>
      )}
      <Field
        name="title"
        label={
          s === "piket"
            ? "Nama petugas"
            : s === "jadwal"
              ? "Mata pelajaran"
              : "Judul"
        }
        value={post?.title}
      />
      <Field
        name="subject"
        label={
          s === "galeri"
            ? "Album"
            : s === "jadwal"
              ? "Guru dan ruang"
              : s === "pengumuman"
                ? "Kategori"
                : "Mata pelajaran atau kelompok"
        }
        value={post?.subject}
        optional
      />
      <label>
        {s === "jadwal" ? "Jam ke-" : "Keterangan"}
        <textarea name="body" defaultValue={post?.body} />
      </label>
      {["jadwal", "piket"].includes(s) && (
        <label>
          Hari
          <select name="weekday" defaultValue={post?.weekday}>
            {weekdays.slice(1).map((d, i) => (
              <option value={i + 1} key={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
      )}
      {s === "jadwal" && (
        <>
          <Field
            name="starts"
            label="Mulai (WIB)"
            type="time"
            value={post?.starts?.slice(0, 5)}
          />
          <Field
            name="ends"
            label="Selesai (WIB)"
            type="time"
            value={post?.ends?.slice(0, 5)}
          />
        </>
      )}
      {timed && (
        <Field
          name="deadline"
          type="datetime-local"
          label={
            s === "tugas"
              ? "Tenggat (WIB)"
              : s === "galeri"
                ? "Tanggal kegiatan"
                : "Kedaluwarsa (WIB)"
          }
          value={
            post?.deadline
              ? new Date(Date.parse(post.deadline) + 25200000)
                  .toISOString()
                  .slice(0, 16)
              : ""
          }
          optional={s !== "tugas"}
        />
      )}
      {isGallery(s) && (
        <label>
          <input
            name="public"
            type="checkbox"
            defaultChecked={post?.is_public}
          />{" "}
          Tampilkan ke publik
        </label>
      )}
      {s === "galeri" && (
        <Field
          name="video"
          label="ID video YouTube"
          value={post?.video}
          optional
        />
      )}
      {s === "pengumuman" && (
        <label>
          <input type="checkbox" name="pinned" defaultChecked={post?.pinned} />{" "}
          Sematkan
        </label>
      )}
      {(timed || s === "materi") && (
        <label>
          Lampiran · maks. 25 MB
          <input
            type="file"
            name="file"
            required={s === "materi" && !post?.asset}
            accept={
              isGallery(s)
                ? "image/png,image/jpeg,image/webp,video/mp4"
                : ".pdf,.docx,.pptx,.jpg,.png,.zip"
            }
          />
        </label>
      )}
      <div className="row">
        <button className="btn" disabled={busy}>
          Simpan
        </button>
        <button type="button" onClick={close}>
          Batal
        </button>
      </div>
      <small role="alert">{msg}</small>
    </form>
  );
}
function Attachment({ post: p }: { post: Post }) {
  const dialog = useRef<HTMLDialogElement>(null),
    touch = useRef(0),
    { me } = useData();
  const gallery = isGallery(p.section);
  const { data, error } = useQuery({
    queryKey: ["file", p.asset, me?.id],
    queryFn: async () => {
      const { data, error } = await db!.storage
        .from(gallery ? "gallery" : "materials")
        .createSignedUrl(p.asset, 600);
      if (error) throw error;
      return data.signedUrl;
    },
    refetchInterval: 540000,
    gcTime: 0,
  });
  if (error) return <p>Lampiran tidak tersedia.</p>;
  if (!data) return <small>Memuat…</small>;
  if (!gallery)
    return (
      <a href={data} target="_blank" rel="noreferrer">
        Unduh {p.asset.split(".").pop()} · {Math.ceil(p.bytes / 1024)} KB
      </a>
    );
  if (p.asset.endsWith(".mp4"))
    return <video controls className="cover" src={data} />;
  return (
    <>
      <button onClick={() => dialog.current?.showModal()}>
        <img loading="lazy" alt={p.title} className="cover" src={data} />
      </button>
      <dialog
        ref={dialog}
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (Math.abs(e.changedTouches[0].clientX - touch.current) > 70)
            dialog.current?.close();
        }}
      >
        <button onClick={() => dialog.current?.close()}>Tutup</button>
        <img className="cover" src={data} alt={p.title} />
      </dialog>
    </>
  );
}
function Feedback() {
  const { admin, role } = useRole(),
    [msg, show] = useState(""),
    [busy, set] = useState(false);
  const q = useQuery({
    queryKey: ["inbox"],
    enabled: admin,
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await db!
        .from("feedback")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  if (role === "observer") return <p>Akses baca saja.</p>;
  return (
    <>
      <h1 className="row feature-title">
        <FeatureArt section="saran" />
        Kotak saran
      </h1>
      <form
        className="card"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          set(true);
          const f = new FormData(form);
          const { error } = await db!.rpc("send_feedback", {
            ...Object.fromEntries(f),
            anonymous: f.has("anonymous") || !role,
          });
          show(error?.message || "Pesan diterima admin.");
          if (!error) {
            form.reset();
            if (admin) await q.refetch();
          }
          set(false);
        }}
      >
        <Field name="category" label="Kategori" />
        <Field name="recipient" label="Tujuan" />
        <label>
          Pesan
          <textarea name="message" required maxLength={2000} />
        </label>
        <input hidden name="website" autoComplete="off" />
        <label>
          <input
            type="checkbox"
            defaultChecked
            disabled={!role}
            name="anonymous"
          />{" "}
          Kirim anonim
        </label>
        <button disabled={busy || !db} className="btn">
          Kirim ke admin
        </button>
        <small role="status">{msg}</small>
      </form>
      {admin && (
        <>
          <h2>Pesan masuk</h2>
          {!q.data?.length && (
            <p>{q.error ? "Gagal memuat pesan." : "Belum ada pesan."}</p>
          )}
          {q.data?.map((f) => (
            <article className="card" key={f.id}>
              <h3>
                {f.category} · {f.recipient}
              </h3>
              <p>{f.message}</p>
              <small>
                {f.sender || "Anonim"} · {jakarta(f.created_at)}
              </small>
              <select
                aria-label="Status pesan"
                defaultValue={f.status}
                onChange={async (e) => {
                  const { error } = await db!
                    .from("feedback")
                    .update({ status: e.target.value })
                    .eq("id", f.id);
                  if (error) show(error.message);
                  await q.refetch();
                }}
              >
                {["Baru", "Dibaca", "Ditindaklanjuti"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <button
                onClick={async () => {
                  if (confirm("Hapus pesan ini?")) {
                    await db!.from("feedback").delete().eq("id", f.id);
                    await q.refetch();
                  }
                }}
              >
                Hapus
              </button>
            </article>
          ))}
        </>
      )}
    </>
  );
}
type PublicRow = Pick<Post, "weekday" | "title" | "subject" | "body"> &
  Partial<Pick<Post, "starts" | "ends">>;
function PublicSchedule({ section }: { section: "jadwal" | "piket" }) {
  const lessons = section === "jadwal";
  const dow = new Date(today()).getUTCDay();
  const time = new Date().toLocaleTimeString("en-GB", {
    timeZone: "Asia/Jakarta",
  });
  const q = useQuery({
    queryKey: ["public-schedule", section],
    refetchInterval: 60000,
    queryFn: async () => {
      if (!db) throw Error("Supabase belum terhubung");
      const { data, error } = lessons
        ? await db
            .from("v_public_lessons")
            .select("weekday,starts,ends,title,subject,body")
            .order("starts")
        : await db
            .from("v_public_pickets")
            .select("weekday,title,subject,body")
            .order("title");
      if (error) throw error;
      return data as PublicRow[];
    },
  });
  return (
    <>
      <h1 className="row feature-title">
        <FeatureArt section={section} />
        {titles[section]}
      </h1>
      {q.isPending ? (
        <p role="status">Memuat jadwal…</p>
      ) : q.isError ? (
        <p role="alert">
          Jadwal gagal dimuat.{" "}
          <button onClick={() => q.refetch()}>Coba lagi</button>
        </p>
      ) : (
        <section className="card roster">
          {weekdays.slice(1).map((day, index) => {
            const rows = q.data.filter((p) => p.weekday === index + 1);
            const active = dow === index + 1;
            return (
              <div key={day} aria-current={active ? "date" : undefined}>
                <h2>
                  {day}
                  {active && <small>Hari ini</small>}
                </h2>
                <div>
                  {rows.length ? (
                    rows.map((p, i) => (
                      <div key={i} className="schedule-entry">
                        {p.starts && p.ends && (
                          <p>
                            <b>
                              {p.starts.slice(0, 5)}–{p.ends.slice(0, 5)} WIB
                            </b>
                            {p.body && <> · Jam ke-{p.body}</>}
                            {active && p.starts <= time && time < p.ends && (
                              <strong className="paid">
                                {" "}
                                · Sedang berlangsung
                              </strong>
                            )}
                          </p>
                        )}
                        <strong>{p.title}</strong>
                        {p.subject && <small> · {p.subject}</small>}
                        {!lessons && p.body && <p>{p.body}</p>}
                      </div>
                    ))
                  ) : (
                    <p>
                      {lessons
                        ? "Belum ada jadwal pelajaran."
                        : "Petugas belum ditentukan."}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
function Posts({ section: s }: { section: string }) {
  const q = usePosts(s),
    { me } = useData(),
    { editor, role } = useRole(),
    dow = new Date(today()).getUTCDay(),
    [day, choose] = useState(dow || 1),
    [term, setTerm] = useState(""),
    [status, setStatus] = useState(""),
    [edit, set] = useState<Post | null>(),
    [msg, show] = useState("");
  const done = useQuery({
    queryKey: ["done", me?.id],
    enabled: s === "tugas",
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await db!
        .from("assignment_completions")
        .select("post_id");
      if (error) throw error;
      return data.map((d) => d.post_id);
    },
  });
  const scheduled = ["jadwal", "piket"].includes(s),
    time = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Jakarta" });
  const list = q.data?.filter(
    (p) =>
      (!scheduled || p.weekday === day) &&
      [p.title, p.subject, p.body]
        .join(" ")
        .toLowerCase()
        .includes(term.toLowerCase()) &&
      (!status || !!done.data?.includes(p.id) === (status === "done")) &&
      (editor ||
        s !== "pengumuman" ||
        !p.deadline ||
        Date.parse(p.deadline) > Date.now()),
  );
  return (
    <>
      <div className="row between">
        <h1 className="row feature-title">
          <FeatureArt section={s} />
          {titles[s]}
        </h1>
        {editor && (
          <button className="btn" onClick={() => set(null)}>
            Tambah
          </button>
        )}
      </div>
      {edit !== undefined && (
        <Editor
          key={edit?.id}
          section={s}
          post={edit || undefined}
          close={() => set(undefined)}
        />
      )}
      {scheduled ? (
        <nav className="tabs">
          {weekdays.slice(1).map((d, i) => (
            <button
              key={d}
              className={day === i + 1 ? "btn" : "icon"}
              onClick={() => choose(i + 1)}
            >
              {d}
              {i + 1 === dow ? " · hari ini" : ""}
            </button>
          ))}
        </nav>
      ) : (
        <input
          aria-label="Cari konten"
          placeholder="Cari judul, kategori, atau mata pelajaran"
          type="search"
          onChange={(e) => setTerm(e.target.value)}
        />
      )}
      {s === "tugas" && (
        <select
          aria-label="Status tugas"
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Semua tugas</option>
          <option value="todo">Belum selesai</option>
          <option value="done">Selesai</option>
        </select>
      )}
      <p role="status">{msg}</p>
      {q.isLoading ? (
        "Memuat…"
      ) : q.isError ? (
        "Gagal memuat konten."
      ) : !list?.length ? (
        <p>Belum ada {titles[s].toLowerCase()} yang sesuai.</p>
      ) : (
        <div className="grid">
          {list.map((p) => {
            const completed = done.data?.includes(p.id),
              remaining = Date.parse(p.deadline) - Date.now();
            return (
              <article className="card" key={p.id}>
                {p.asset && <Attachment post={p} />}
                {p.video && /^[\w-]{11}$/.test(p.video) && (
                  <iframe
                    className="cover"
                    title={p.title}
                    src={"https://www.youtube-nocookie.com/embed/" + p.video}
                  />
                )}
                <small>
                  {p.pinned ? "Disematkan · " : ""}
                  {p.subject}{" "}
                  {p.starts &&
                    p.starts.slice(0, 5) + " – " + p.ends.slice(0, 5)}{" "}
                  {p.weekday === dow &&
                    p.starts <= time &&
                    p.ends > time &&
                    "Sedang berlangsung"}
                </small>
                <h2>{p.title}</h2>
                <p style={{ whiteSpace: "pre-wrap" }}>{p.body}</p>
                {p.deadline && (
                  <p>
                    {jakarta(p.deadline)}{" "}
                    {s === "tugas" &&
                      !completed &&
                      (remaining < 0
                        ? "· Terlambat"
                        : remaining < 86400000
                          ? "· Segera jatuh tempo"
                          : "")}
                  </p>
                )}
                <small>
                  {p.author_name} · {dateLabel(p.created_at)}
                </small>
                {s === "tugas" && role !== "observer" && (
                  <button
                    className="icon"
                    onClick={async () => {
                      const table = db!.from("assignment_completions");
                      const { error } = await (completed
                        ? table.delete().eq("post_id", p.id)
                        : table.insert({ post_id: p.id }));
                      if (error) show(error.message);
                      await done.refetch();
                    }}
                  >
                    {completed ? "Selesai · Batalkan" : "Tandai selesai"}
                  </button>
                )}
                {editor && (
                  <div className="row">
                    <button
                      className="icon"
                      onClick={() => {
                        set(p);
                        window.scrollTo(0, 0);
                      }}
                    >
                      Ubah
                    </button>
                    <button
                      onClick={async () => {
                        if (confirm("Hapus " + p.title + "?")) {
                          const { error } = await db!
                            .from("class_posts")
                            .delete()
                            .eq("id", p.id);
                          if (error) show(error.message);
                          await q.refetch();
                        }
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
export default function Community() {
  const { pathname } = useLocation(),
    s = pathname.split("/").pop() || "",
    { admin, editor, role } = useRole();
  if (pathname.startsWith("/admin") && (!editor || (s === "menfess" && !admin)))
    return <h1>403 · Akses ditolak</h1>;
  if (s === "saran" || s === "menfess") return <Feedback />;
  if ((s === "piket" || s === "jadwal") && !role)
    return <PublicSchedule section={s} />;
  if (!Object.hasOwn(titles, s))
    return <Link to="/">Halaman tidak ditemukan · Beranda</Link>;
  if (!role && !isGallery(s))
    return (
      <Link className="btn" to="/login">
        Masuk untuk melihat {titles[s]}
      </Link>
    );
  return <Posts section={s} />;
}
