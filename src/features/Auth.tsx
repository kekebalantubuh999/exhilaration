import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { login, db, provision } from "../lib/auth";
import { Action, Field, FeatureArt, useData, useRole } from "../app/ui";
import { rp } from "../lib/date";
import { useQueryClient } from "@tanstack/react-query";
function Password({
  student,
  reset = false,
}: {
  student?: string;
  reset?: boolean;
}) {
  const { students } = useData();
  const [msg, show] = useState(""),
    client = useQueryClient(),
    [temporary, setTemporary] = useState(""),
    [copied, setCopied] = useState(false);
  const {
    register,
    handleSubmit,
    formState,
    reset: clear,
  } = useForm<{ password: string }>();
  const studentsName = student
    ? students.find((s) => s.id === student)?.full_name
    : "";
  async function generateTemporary() {
    if (!student || !reset || formState.isSubmitting) return;
    setTemporary("");
    setCopied(false);
    const alphabet =
      "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#%_";
    const values = new Uint8Array(24);
    crypto.getRandomValues(values);
    const password = Array.from(
      values,
      (v) => alphabet[v % alphabet.length],
    ).join("");
    if (
      !confirm(
        "Reset sandi " +
          (studentsName || "siswa") +
          "? Sandi saat ini langsung tidak berlaku. Siswa wajib mengganti sandi setelah masuk.",
      )
    )
      return;
    try {
      show(await provision(student, password, true));
      setTemporary(password);
      clear();
      await client.invalidateQueries({ queryKey: ["state"] });
    } catch (e) {
      show(e instanceof Error ? e.message : "Gagal mengatur ulang sandi.");
    }
  }
  const title = student
    ? reset
      ? "Atur ulang sandi"
      : "Buat akun NIS"
    : "Ganti kata sandi";
  return (
    <>
      {reset && student && (
        <button
          type="button"
          className="btn"
          onClick={generateTemporary}
          disabled={formState.isSubmitting}
        >
          Buat sandi sementara & reset
        </button>
      )}
      {temporary && (
        <section className="temporary-password" aria-live="polite">
          <strong>Sandi sementara siap disalin</strong>
          <p>Kirim secara pribadi. Sandi siswa sebelumnya sudah diganti.</p>
          <div className="row">
            <output className="temporary-secret">{temporary}</output>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(temporary);
                  setCopied(true);
                } catch {
                  show(
                    "Clipboard tidak tersedia. Pilih teks sandi untuk menyalinnya.",
                  );
                }
              }}
            >
              {copied ? "Tersalin" : "Salin"}
            </button>
          </div>
        </section>
      )}
      <form
        onSubmit={handleSubmit(async ({ password }) => {
          if (reset && !confirm("Atur ulang kata sandi siswa ini?")) return;
          try {
            if (student) show(await provision(student, password, reset));
            else {
              const { error } = await db!.auth.updateUser({ password });
              if (error) throw error;
              show("Kata sandi diperbarui.");
            }
            clear();
          if(reset){
            setTemporary("");
            setCopied(false);
          }
            await client.invalidateQueries({ queryKey: ["state"] });
          } catch (e) {
            show(e instanceof Error ? e.message : "Gagal menyimpan");
          }
        })}
      >
        <label>
          Sandi baru (minimal 12 karakter)
          <input
            required
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            {...register("password")}
          />
        </label>
        <button className="btn" disabled={formState.isSubmitting}>
          {title}
        </button>
        <small role="status">{msg}</small>
      </form>
    </>
  );
}
export default function Auth() {
  const { me, profiles, students, dues } = useData(),
    { admin, role } = useRole(),
    { pathname } = useLocation(),
    go = useNavigate();
  const [msg, show] = useState("");
  const { register, handleSubmit, formState } = useForm<{
    nis: string;
    password: string;
  }>();
  if (pathname === "/admin/pengguna")
    return admin ? (
      <>
        <h1>Akun siswa</h1>
        <p className="row">
          Buat akun siswa dan reset sandi dengan kata sandi sementara acak.
          Sampaikan sandi secara pribadi.
        </p>
        {students
          .filter((s) => s.id !== me?.student_id)
          .map((s) => {
            const p = profiles.find((p) => p.student_id === s.id);
            return (
              <details className="card" key={s.id}>
                <summary>
                  {s.full_name} · {p ? p.role || "Nonaktif" : "Belum terdaftar"}
                  {p?.must_change_password && " · Wajib ganti sandi"}
                </summary>
                <Password student={s.id} reset={!!p} />
                {p && (
                  <Action
                    op="approve"
                    extra={{ id: p.id, student_id: s.id }}
                    confirmText="Ubah hak akses siswa ini?"
                  >
                    <label>
                      Peran
                      <select name="role" defaultValue={p.role || ""}>
                        <option value="">Nonaktif</option>
                        {["member", "editor", "finance", "observer"].map(
                          (r) => (
                            <option key={r}>{r}</option>
                          ),
                        )}
                      </select>
                    </label>
                  </Action>
                )}
              </details>
            );
          })}
      </>
    ) : (
      <h1>403 · Akses ditolak</h1>
    );
  const student = students.find((s) => s.id === me?.student_id);
  if (me)
    return (
      <section className="card narrow">
        <h1>{student?.full_name || "Akun saya"}</h1>
        <p>
          NIS {me.email.split("@")[0]} · {role || "Nonaktif"}
        </p>
        {role && (
          <Link to="/kas/iuran">
            Sisa iuran saya{" "}
            {rp(
              dues
                .filter((d) => d.student_id === me.student_id)
                .reduce(
                  (v, d) => v + BigInt(d.amount_due) - BigInt(d.amount_paid),
                  0n,
                ),
            )}
          </Link>
        )}
        {admin && (
          <p>
            <Link to="/admin/pengguna">Kelola akun siswa</Link>
          </p>
        )}
        <Password />
        {student && role !== "observer" && (
          <details>
            <summary>Profil anggota</summary>
            <Link to={"/anggota/" + student.slug}>
              Lihat profil dan ubah foto
            </Link>
            <Action op="profile">
              <Field
                name="nickname"
                label="Nama panggilan"
                value={student.nickname}
                optional
              />
              <Field name="bio" label="Bio" value={student.bio} optional />
              <Field name="hobby" label="Hobi" value={student.hobby} optional />
              <Field
                name="quote"
                label="Kutipan"
                value={student.quote}
                optional
              />
              <Field
                name="social"
                label="Media sosial (https)"
                type="url"
                value={student.social}
                optional
              />
              <label>
                <input
                  type="checkbox"
                  name="is_public"
                  defaultChecked={student.is_public}
                />{" "}
                Tampilkan nama dan foto di direktori publik
              </label>
            </Action>
          </details>
        )}
        <button
          className="icon"
          onClick={async () => {
            await db?.auth.signOut();
            go("/");
          }}
        >
          Keluar
        </button>
      </section>
    );
  return (
    <section className="card narrow">
      <h1>Masuk ke kelas</h1>
      <p>Gunakan NIS dan kata sandi dari admin kelas.</p>
      <form
        onSubmit={handleSubmit(async (v) => {
          try {
            await login(v.nis, v.password);
            go("/kas");
          } catch (e) {
            show(e instanceof Error ? e.message : "Gagal masuk.");
          }
        })}
      >
        <label>
          Nomor Induk Siswa (NIS)
          <input
            required
            inputMode="numeric"
            pattern="[0-9]{10}"
            autoComplete="username"
            {...register("nis")}
          />
        </label>
        <label>
          Kata sandi
          <input
            autoComplete="current-password"
            required
            type="password"
            {...register("password")}
          />
        </label>
        <button disabled={formState.isSubmitting || !db} className="btn">
          Masuk
        </button>
        <small role="status">{!db ? "Supabase belum terhubung" : msg}</small>
      </form>
        <p className="row login-help">
        <FeatureArt section="bantuan" />
        Lupa kata sandi? Hubungi admin untuk mengatur ulang.
      </p>
    </section>
  );
}
