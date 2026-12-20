import { drawArt } from "../../app/drawArt";
import { Widget } from "../posts";
import { useState } from "react";
import { Link } from "react-router-dom";
import { FeatureArt, Icon, type IconName, useData } from "../../app/ui";
import { add, calendar, dateLabel, rp, today } from "../../lib/date";
export function Summary() {
  const { summary: s, me } = useData();
  return (
    <section className="card summary">
      <h2>
        <Icon n="wallet" />
        Kas kelas
      </h2>
      {s ? (
        <>
          <small>Saldo saat ini</small>
          <strong className="money">{rp(s.balance)}</strong>
          <p>
            {s.label
              ? s.label + " · " + s.paid + " dari " + s.total + " siswa lunas"
              : "Belum ada periode aktif"}
          </p>
          <progress max={s.total || 1} value={s.paid || 0} />
          <Link className="row" to="/kas/buku">
            Lihat buku kas <Icon n="arrow" />
          </Link>
        </>
      ) : (
        <>
          <img className="cash-art" src="/images/fitur/uang.jpg" onLoad={drawArt} alt="" />
          <h3>Ringkasan kas hanya untuk anggota</h3>
          <p>
            {me
              ? "Akunmu menunggu persetujuan admin."
              : "Masuk untuk melihat saldo, transaksi, dan status iuranmu."}
          </p>
          <Link className="btn" to={me ? "/akun" : "/login"}>
            <Icon n="lock" />
            {me ? "Lihat akun" : "Masuk untuk melihat"}
          </Link>
        </>
      )}
    </section>
  );
}
const quick: [string, string, IconName][] = [
  ["/profil", "Profil kelas", "school"],
  ["/struktur", "Struktur", "org"],
  ["/anggota", "Anggota", "users"],
  ["/piket", "Piket", "users"],
  ["/pengumuman", "Pengumuman", "calendar"],
  ["/jadwal", "Jadwal", "calendar"],
  ["/materi", "Materi", "book"],
  ["/galeri", "Galeri", "instagram"],
];
export default function Home() {
  const { profile: p, days, school, staff, me } = useData();
  const [slide, set] = useState(0),
    [offset, move] = useState(0);
  const now = today(),
    start = add(now, -((new Date(now).getUTCDay() + 6) % 7) + offset * 7);
  const week = calendar(start, add(start, 6), days, school);
  return (
    <>
      <section className="hero">
        <img
          key={slide}
          src={slide ? "/images/kelas/gor.jpg" : p.hero_image_url}
          alt="Foto bersama X PPLG 3"
          fetchPriority="high"
        />
        <div>
          <div className="row">
            <Icon n="school" />
            {p.school_name}
          </div>
          <h1>
            {p.class_name.split(" X ")[0]}
            <br />
            <span>X PPLG 3</span>
          </h1>
          <div className="row">
            <Icon n="users" />
            {p.student_count} siswa <b>·</b> TA {p.academic_year}
          </div>
        </div>
        <div className="controls row">
          {[0, 1].map((i) => (
            <button
              key={i}
              aria-label={"Foto kelas " + (i + 1)}
              aria-pressed={slide === i}
              onClick={() => set(i)}
            />
          ))}
        </div>
      </section>
      <div className="duo">
        <Summary />
        <section className="card week">
          <div className="row between">
            <h2>
              <Icon n="calendar" />
              Kalender akademik
            </h2>
            <Link aria-label="Buka kalender" to="/kalender">
              <Icon n="arrow" />
            </Link>
          </div>
          <div className="row">
            <strong>
              {dateLabel(add(start, 3), { month: "long", year: "numeric" })}
            </strong>
            <button
              className="icon"
              aria-label="Pekan sebelumnya"
              onClick={() => move(offset - 1)}
            >
              <Icon n="left" />
            </button>
            <button
              className="icon"
              aria-label="Pekan berikutnya"
              onClick={() => move(offset + 1)}
            >
              <Icon n="right" />
            </button>
          </div>
          <div className="weekdays">
            {week.map((w) => (
              <Link
                to={"/kalender?tanggal=" + w.date}
                key={w.date}
                className={w.date === now ? "now" : w.counted ? "" : "off"}
              >
                {dateLabel(w.date, { weekday: "short" })}
                <strong>{Number(w.date.slice(-2))}</strong>
              </Link>
            ))}
          </div>
          <small>
            {week.filter((w) => w.counted).length} hari efektif pekan ini
          </small>
        </section>
      </div>
      <h2>Akses cepat</h2>
      <div className="quick">
        {quick.map(([path, name, n]) => (
          <Link className="card row" key={path} to={path}>
            <FeatureArt section={path} fallback={n} />
            {name}
          </Link>
        ))}
      </div>
      <div className="duo">
        <Widget section="pengumuman" />
        {me?.role ? (
          <Widget section="tugas" />
        ) : (
          <section className="card widget">
            <FeatureArt section="tugas" />
            <h2>Tugas terdekat</h2>
            <Link to="/login">Masuk untuk melihat tugas</Link>
          </section>
        )}
      </div>
      <div className="duo">
        <section className="card">
          <h2>Wali kelas</h2>
          <Link to="/struktur" className="row">
            <img
              className="avatar"
              alt={"Foto " + p.homeroom_teacher + ", Wali Kelas"}
              src={staff[0].photo_url}
            />
            {p.homeroom_teacher}
            <Icon n="right" />
          </Link>
        </section>
        <section className="card">
          <h2>Instagram</h2>
          <div className="row wraprow">
            {[p.instagram_class, p.instagram_school, p.instagram_teacher].map(
              (url, i) => (
                <a className="row" href={url} key={url}>
                  <Icon n="instagram" />
                  {["Kelas", "Sekolah", "Wali kelas"][i]}
                </a>
              ),
            )}
          </div>
        </section>
      </div>
    </>
  );
}
