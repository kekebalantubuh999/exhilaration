import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Content-Type": "application/json",
};
const reply = (status: number, message: string) =>
  new Response(JSON.stringify({ message }), { status, headers });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply(405, "Gunakan POST");
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const token = req.headers.get("Authorization")?.replace(/^Bearer /, "") || "";
  const {
    data: { user },
  } = await admin.auth.getUser(token);
  if (!user) return reply(401, "Login diperlukan");
  const { data: me } = await admin
    .from("profiles")
    .select("role,must_change_password")
    .eq("id", user.id)
    .single();
  if (me?.role !== "admin" || me.must_change_password)
    return reply(403, "Hanya admin dengan kata sandi pribadi");
  const { student, password, reset } = await req.json();
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 72
  )
    return reply(400, "Gunakan 12–72 karakter");
  const { data: s } = await admin
    .from("students")
    .select("id,nis,slug")
    .eq("id", student)
    .eq("active", true)
    .single();
  if (!s || s.slug === "fachri-fadillah")
    return reply(403, "Siswa tidak tersedia");
  if (reset) {
    const { data: p } = await admin
      .from("profiles")
      .select("id")
      .eq("student_id", s.id)
      .single();
    if (!p) return reply(404, "Akun tidak ditemukan");
    const { error } = await admin.auth.admin.updateUserById(p.id, {
      password,
      app_metadata: { class_reset: crypto.randomUUID() },
    });
    return error
      ? reply(400, "Gagal mengubah sandi")
      : reply(200, "Sandi diperbarui");
  }
  const invite = crypto.randomUUID();
  const { error: err } = await admin.from("roster_invites").upsert({
    student_id: s.id,
    token: invite,
    created_at: new Date().toISOString(),
  });
  if (err) return reply(400, "Undangan gagal");
  const { error } = await admin.auth.admin.createUser({
    user_metadata: { invite },
    email: s.nis + "@nis.exhilaration.invalid",
    password,
    email_confirm: true,
    app_metadata: { roster_id: s.id },
  });
  return error
    ? reply(400, "Pembuatan akun gagal. Periksa apakah NIS sudah terdaftar.")
    : reply(200, "Akun dibuat");
});
