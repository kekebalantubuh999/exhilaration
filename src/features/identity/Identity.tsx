import { EditProfile, EditPhoto } from "./Edit";
import { Link, useLocation, useParams } from "react-router-dom";
import { useState } from "react";
import { FeatureArt, Photo, useData, useRole } from "../../app/ui";
import { useQuery } from "@tanstack/react-query";
import { db } from "../../lib/auth";
import type { Student } from "../cash/api";
type Member = Pick<Student, "slug" | "full_name" | "photo_url"> &
  Partial<Student>;
export default function Identity() {
  const { profile: p, staff, students, me } = useData(),
    { role, admin } = useRole(),
    { pathname } = useLocation(),
    { slug } = useParams();
  const [term, set] = useState("");
  const directory = useQuery({
    queryKey: ["public-members"],
    enabled: !me && pathname.startsWith("/anggota"),
    queryFn: async () => {
      if (!db) throw Error("Supabase belum terhubung");
      const { data, error } = await db
        .from("v_public_members")
        .select("slug,full_name,photo_url")
        .order("full_name");
      if (error) throw error;
      return data as Member[];
    },
  });
  const job = (slug: string) =>
    staff.find((o) => o.slug === slug)?.title_label ?? "Anggota";
  if (pathname.startsWith("/admin") && !admin)
    return <h1>403 · Akses ditolak</h1>;
  if (pathname === "/profil")
    return (
      <section className="card">
        <h1>{p.class_name}</h1>
        <p>
          {p.school_name} · {p.academic_year}
        </p>
        <p>
          {p.student_count} siswa · Wali kelas {p.homeroom_teacher}
        </p>
        <img className="cover" src={p.hero_image_url} alt="Foto kelas" />
        {admin && <EditProfile />}
        <p>{p.about}</p>
        <p>{p.jargon}</p>
        <p>{p.vision}</p>
        <p>{p.mission}</p>
        <div className="row wraprow">
          <a href={p.instagram_class}>Instagram kelas</a>
          <a href={p.instagram_school}>Sekolah</a>
          <a href={p.instagram_teacher}>Wali kelas</a>
        </div>
      </section>
    );
  if (pathname.endsWith("struktur"))
    return (
      <>
        <h1>Struktur organisasi</h1>
        <div className="tree">
          {Array.from(new Set(staff.map((s) => s.title_label))).map((job) => (
            <section className="card" key={job}>
              <h3>{job}</h3>
              <div className="row">
                {staff
                  .filter((s) => s.title_label === job)
                  .map((s) => (
                    <div key={s.slug}>
                      <Photo
                        src={s.photo_url}
                        name={s.display_name}
                        job={job}
                      />
                      {s.display_name}
                      {admin && <EditPhoto slug={s.slug} staff />}
                    </div>
                  ))}
              </div>
            </section>
          ))}
        </div>
      </>
    );
  if (!me && directory.isPending)
    return <p role="status">Memuat anggota kelas…</p>;
  if (!me && directory.isError)
    return (
      <p role="alert">
        Daftar anggota gagal dimuat.{" "}
        <button onClick={() => directory.refetch()}>Coba lagi</button>
      </p>
    );
  const members: Member[] = me ? students : (directory.data ?? []);
  const s = members.find((s) => s.slug === slug);
  if (slug)
    return s ? (
      <section className="card">
        <Photo src={s.photo_url} name={s.full_name} job={job(s.slug)} />
        <h1>{s.full_name}</h1>
        <p>
          {job(s.slug)} · {p.class_name}
        </p>
        {(admin || (me && me.student_id === s.id && role !== "observer")) && (
          <EditPhoto slug={s.slug} />
        )}
        {role && (
          <>
            <p>{s.nickname}</p>
            <p>{s.bio}</p>
            <p>{s.hobby}</p>
            <p>{s.quote}</p>
            {s.social?.startsWith("https://") && (
              <a href={s.social}>Media sosial</a>
            )}
          </>
        )}
        <Link className="row" to="/anggota">
          Semua anggota
        </Link>
      </section>
    ) : (
      <p>Profil tidak tersedia.</p>
    );
  const list = members.filter((s) =>
    s.full_name.toLowerCase().includes(term.trim().toLowerCase()),
  );
  return (
    <>
      <h1 className="row feature-title">
        <FeatureArt section="anggota" />
        Anggota kelas
      </h1>
      <input
        type="search"
        aria-label="Cari nama"
        placeholder="Cari nama siswa"
        value={term}
        onChange={(e) => set(e.target.value)}
      />
      <div className="grid">
        {list.map((s) => (
          <Link key={s.slug} className="card row" to={"/anggota/" + s.slug}>
            <Photo src={s.photo_url} name={s.full_name} job={job(s.slug)} />
            <span>
              {s.full_name}
              <br />
              <small>{s.nickname || job(s.slug)}</small>
            </span>
          </Link>
        ))}
      </div>
      {!list.length && <p>Tidak ada anggota yang cocok.</p>}
    </>
  );
}
