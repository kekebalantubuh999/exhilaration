import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { db } from "../lib/auth";
import { Icon } from "../app/ui";

export default function FirstPassword() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  const [saved, setSaved] = useState(false);
  const client = useQueryClient();
  const go = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !db) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get("password") || "");
    if (password !== data.get("confirm"))
      return setError("Kedua kata sandi belum sama. Periksa kembali.");
    if (
      password.trim().length < 12 ||
      new TextEncoder().encode(password).length > 72
    )
      return setError("Gunakan minimal 12 karakter dan maksimal 72 byte.");
    setBusy(true);
    setError("");
    try {
      const { error } = await db.auth.updateUser({ password });
      if (error) {
        setError(
          error.code === "same_password"
            ? "Kata sandi baru harus berbeda dari sandi awal."
            : error.code === "weak_password"
              ? "Pilih kata sandi yang lebih kuat."
              : "Kata sandi belum diperbarui. Coba lagi atau keluar dan masuk kembali.",
        );
        return;
      }
      form.reset();
      setSaved(true);
      go("/kas", { replace: true });
      await client.invalidateQueries({ queryKey: ["state"] });
    } catch {
      setError("Gagal terhubung. Periksa koneksi dan coba lagi.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className={
        localStorage.theme === "dark"
          ? "theme dark password-gate"
          : "theme password-gate"
      }
    >
      <main className="card narrow">
        <div className="brand row">
          <img src="/images/logo.jpg" width="44" height="44" alt="" />
          Exhilaration
        </div>
        <h1>Ganti kata sandi</h1>
        {saved ? (
          <>
            <p role="status">Kata sandi tersimpan. Memeriksa akses akun…</p>
            <button className="btn" onClick={() => location.reload()}>
              Periksa lagi
            </button>
          </>
        ) : (
          <>
            <p>
              Sebelum masuk ke kelas, ganti sandi awal dari admin dengan sandi
              pribadi yang hanya kamu tahu.
            </p>
            <form onSubmit={submit}>
              <label>
                Kata sandi baru
                <input
                  type={visible ? "text" : "password"}
                  name="password"
                  required
                  minLength={12}
                  maxLength={72}
                  autoComplete="new-password"
                  aria-describedby="hint"
                />
              </label>
              <small id="hint">
                Minimal 12 karakter dan berbeda dari sandi awal.
              </small>
              <label>
                Ulangi kata sandi baru
                <input
                  type={visible ? "text" : "password"}
                  name="confirm"
                  required
                  minLength={12}
                  maxLength={72}
                  autoComplete="new-password"
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={(e) => setVisible(e.target.checked)}
                />{" "}
                Tampilkan kata sandi
              </label>
              {error && <small role="alert">{error}</small>}
              <button className="btn" disabled={busy}>
                <Icon n="lock" />
                {busy ? "Menyimpan…" : "Simpan dan lanjutkan"}
              </button>
            </form>
          </>
        )}
        <button
          className="icon"
          disabled={busy}
          onClick={async () => {
            const result = await db?.auth.signOut({ scope: "local" });
            if (result?.error) {
              setError("Gagal keluar. Coba lagi.");
              return;
            }
            client.clear();
            go("/login", { replace: true });
          }}
        >
          Keluar
        </button>
      </main>
    </div>
  );
}
