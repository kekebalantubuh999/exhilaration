import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Action, Field, useData, useRole } from "../app/ui";
import { add, calendar, dateLabel, today } from "../lib/date";
export default function Calendar() {
  const [params] = useSearchParams(),
    date = params.get("tanggal") || today();
  const [day, set] = useState(
    /^\d{4}-\d{2}-\d{2}$/.test(date) && Date.parse(date) ? date : today(),
  );
  const { days, school, periods } = useData(),
    { admin } = useRole();
  const first = day.slice(0, 7) + "-01",
    next = add(first, 32).slice(0, 7) + "-01",
    month = calendar(first, add(next, -1), days, school);
  const entry = days.find((x) => x.date === day),
    period = periods.find((p) => p.start_date <= day && p.end_date >= day);
  const [csv, update] = useState("");
  return (
    <>
      <h1>Kalender akademik</h1>
      <div className="duo">
        <div className="card">
          <div className="row between">
            <button
              className="icon"
              aria-label="Bulan lalu"
              onClick={() => set(add(first, -1))}
            >
              ‹
            </button>
            <h2>{dateLabel(first, { month: "long", year: "numeric" })}</h2>
            <button
              className="icon"
              aria-label="Bulan berikutnya"
              onClick={() => set(next)}
            >
              ›
            </button>
          </div>
          <div className="month">
            {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
              <small key={d}>{d}</small>
            ))}
            {month.map((w, i) => (
              <button
                key={w.date}
                className={[
                  "calendar-day",
                  !w.counted ? "off" : "",
                  [6, 7].includes(w.weekday) ? "weekend" : "",
                  w.date === today() ? "today" : "",
                  day === w.date ? "now" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={{ gridColumn: i === 0 ? w.weekday : undefined }}
                title={w.title}
                onClick={() => set(w.date)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p>
            {month.filter((d) => d.counted).length} hari efektif · Hari libur
            dan akhir pekan diberi warna kontras.
          </p>
        </div>
        <section className="card" key={day}>
          <h2>{dateLabel(day)}</h2>
          <p>
            {month.find((d) => d.date === day)?.title} ·{" "}
            {month.find((d) => d.date === day)?.counted
              ? "Efektif"
              : "Tidak dihitung"}
          </p>
          {period && (
            <p>
              Tagihan {period.label} tetap memakai kalender saat dibuat.{" "}
              <Link to="/kas/periode">Periksa dan hitung ulang</Link>
            </p>
          )}
          {admin && (
            <>
              <Action
                op="calendar"
                prepare={(v) => ({
                  days: [
                    { ...v, date: day, is_effective: v.effective === "on" },
                  ],
                })}
              >
                <label>
                  Jenis
                  <select name="type" defaultValue={entry?.type || "Libur"}>
                    {[
                      "Efektif",
                      "Libur",
                      "Kegiatan Sekolah",
                      "Ujian",
                      "Pulang Cepat",
                      "Cuti Bersama",
                    ].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <Field name="title" label="Keterangan" value={entry?.title} />
                <label>
                  <input
                    type="checkbox"
                    name="effective"
                    defaultChecked={entry?.is_effective}
                  />{" "}
                  Hitung sebagai hari iuran
                </label>
              </Action>
              <details>
                <summary>Impor CSV</summary>
                <p>
                  Format tanggal,jenis,keterangan. Periksa kembali tagihan
                  setelah impor.
                </p>
                <input
                  type="file"
                  accept=".csv"
                  onChange={async (e) =>
                    update((await e.target.files?.[0]?.text()) || "")
                  }
                />
                <Action
                  op="calendar"
                  label="Impor"
                  confirmText="Terapkan tanggal dari CSV? Tagihan lama tidak berubah."
                  prepare={() => {
                    const days = csv
                      .trim()
                      .split(/\r?\n/)
                      .filter((l) => !l.startsWith("tanggal"))
                      .map((l) => {
                        const [date, type, ...note] = l.split(",");
                        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !note.length)
                          throw Error("Periksa format CSV");
                        return {
                          date,
                          type,
                          title: note.join(","),
                          is_effective: !/libur|cuti|holiday|joint_leave/i.test(
                            type,
                          ),
                        };
                      });
                    if (!days.length) throw Error("Pilih berkas CSV");
                    return { days };
                  }}
                />
              </details>
            </>
          )}
        </section>
      </div>
    </>
  );
}
