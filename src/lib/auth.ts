import { createClient } from "@supabase/supabase-js";
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = import.meta.env;
export const db = url && key ? createClient(url, key) : null;
export async function login(nis: string, password: string) {
  if (!db) throw Error("Supabase belum terhubung.");
  const { error } = await db.auth.signInWithPassword({
    email: nis.trim() + "@nis.exhilaration.invalid",
    password,
  });
  if (error)
    throw Error(
      "NIS atau kata sandi salah. Hubungi admin jika akun belum aktif.",
    );
}
export async function provision(
  student: string,
  password: string,
  reset: boolean,
) {
  const { error, data } = await db!.functions.invoke("kelas-account", {
    body: { student, password, reset },
  });
  if (error)
    throw Error("Gagal mengelola akun. Coba lagi atau periksa hak akses.");
  return data.message as string;
}
