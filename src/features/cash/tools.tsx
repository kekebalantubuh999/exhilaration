import { useState } from "react";
import { Action, Field, useData, useRole } from "../../app/ui";
import { add, calendar, dateLabel, rp, today } from "../../lib/date";
import type { State } from "./api";
import { db } from "../../lib/auth";
export function Csv({
  title,
  rows,
}: {
  title: string;
  rows: (string | number)[][];
}) {
  return (
    <button
      className="icon"
      onClick={() => {
        const csv = [
          ["Exhilaration X PPLG 3", title, dateLabel(today())],
          ...rows,
        ]
          .map((row) =>
            row
              .map(
                (v) =>
                  '"' +
                  (/^[=+@\-\t\r]/.test(String(v)) ? "'" : "") +
                  String(v).replaceAll('"', '""') +
                  '"',
              )
              .join(","),
          )
          .join("\r\n");
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
        );
        link.download = title + ".csv";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      }}
    >
      Ekspor CSV
    </button>
  );
}
export function Reason({
  id,
  period_id,
  op,
  label,
}: {
  id?: string;
  period_id: string;
  op: string;
  label: string;
}) {
  return (
    <details>
      <summary>{label}</summary>
      <Action
        op={op}
        label={label}
        extra={{ id, period_id }}
        confirmText={label + "? Tindakan ini akan dicatat."}
      >
        <Field name="reason" label="Alasan atau keputusan" />
      </Action>
    </details>
  );
}
const modes = {
  daily: "Harian",
  weekly: "Mingguan",
  monthly: "Bulanan",
  manual: "Manual",
};
function Modes() {
  return Object.entries(modes).map(([v, t]) => (
    <option key={v} value={v}>
      {t}
    </option>
  ));
}
export function Settings() {
  const { settings: s } = useData(),
    { admin } = useRole();
  if (!s) return null;
  return (
    <section className="card">
      <h2>Pengaturan kas</h2>
      <Action key={JSON.stringify(s)} op="settings">
        <Field
          label="Tarif harian (Rp)"
          name="daily_rate"
          type="number"
          value={s.daily_rate}
        />
        <Field
          label="Acuan mingguan (Rp)"
          name="weekly_rate"
          type="number"
          value={s.weekly_rate}
        />
        <label>
          Periode awal
          <select name="period_unit" defaultValue={s.period_unit}>
            <Modes />
          </select>
        </label>
        <Field
          label="Jatuh tempo setelah periode (hari)"
          name="due_day"
          type="number"
          value={s.due_day}
        />
        <Field
          label="Ambang verifikasi transaksi (Rp, 0 untuk nonaktif)"
          name="dual_approval_threshold"
          type="number"
          value={s.dual_approval_threshold}
        />
        <label>
          <input
            type="checkbox"
            name="saturday"
            defaultChecked={s.school_days.includes(6)}
          />{" "}
          Sabtu masuk sekolah
        </label>
        <label>
          <input
            type="checkbox"
            name="require_proof"
            defaultChecked={s.require_proof}
          />{" "}
          Wajib bukti transfer
        </label>
        {admin && (
          <label>
            <input
              type="checkbox"
              name="public_summary"
              defaultChecked={s.public_summary}
            />{" "}
            Publikasikan ringkasan agregat
          </label>
        )}
      </Action>
      <h3>Tambah kategori</h3>
      <Action op="category">
        <Field label="Nama kategori" name="name" />
        <label>
          Jenis
          <select name="kind">
            <option value="income">Pemasukan</option>
            <option value="expense">Pengeluaran</option>
          </select>
        </label>
      </Action>
    </section>
  );
}
export function Periods() {
  const { settings, days, school, periods } = useData(),
    { admin } = useRole(),
    s = settings!;
  const [mode, setMode] = useState(s.period_unit),
    [start, setStart] = useState(today()),
    [custom, setEnd] = useState("");
  const end =
    custom ||
    (start
      ? mode === "weekly"
        ? add(start, 6)
        : mode === "monthly"
          ? add(add(start.slice(0, 7) + "-01", 32).slice(0, 7) + "-01", -1)
          : start
      : "");
  const dates = calendar(start, end, days, school),
    count = dates.filter((d) => d.counted).length;
  const conflict = periods.find(
    (p) => p.start_date <= end && p.end_date >= start,
  );
  return (
    <>
      <section className="card">
        <h2>Buat periode</h2>
        <Action
          op="period"
          confirmText="Buat tagihan untuk semua siswa aktif?"
          extra={{ start_date: start, end_date: end, period_type: mode }}
        >
          <Field name="label" label="Nama periode" />
          <label>
            Mode
            <select
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                setEnd("");
              }}
            >
              <Modes />
            </select>
          </label>
          <div className="grid">
            <label>
              Mulai
              <input
                type="date"
                required
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  setEnd("");
                }}
              />
            </label>
            <label>
              Selesai
              <input
                type="date"
                required
                min={start}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
            <Field
              key={end}
              name="due_date"
              label="Jatuh tempo"
              type="date"
              value={end ? add(end, s.due_day) : ""}
            />
          </div>
          {mode === "manual" ? (
            <Field name="amount" label="Tagihan per siswa (Rp)" type="number" />
          ) : (
            <strong>
              {count} hari × {rp(s.daily_rate)} ={" "}
              {rp(BigInt(count) * BigInt(s.daily_rate))}
            </strong>
          )}
          {conflict && (
            <p role="alert">Bertumpang tindih dengan {conflict.label}.</p>
          )}
          <details>
            <summary>Rincian tanggal</summary>
            {dates.map((d) => (
              <p key={d.date}>
                {dateLabel(d.date)} · {d.title} ·{" "}
                {d.counted ? "Dihitung" : "Libur"}
              </p>
            ))}
          </details>
        </Action>
      </section>
      {periods.map((p) => (
        <section className="card" key={p.id}>
          <h2>{p.label}</h2>
          <p>
            {dateLabel(p.start_date)} – {dateLabel(p.end_date)} ·{" "}
            {p.effective_days} hari efektif · {rp(p.amount_due)} per siswa
          </p>
          <Snapshot id={p.id} />
          {p.closed_at ? (
            <>
              <p>Ditutup · Saldo akhir {rp(p.closing_balance)}</p>
              {admin && (
                <Reason op="reopen" label="Buka kembali" period_id={p.id} />
              )}
            </>
          ) : (
            <>
              {p.period_type !== "manual" && (
                <Action
                  op="recalculate"
                  extra={{ period_id: p.id }}
                  label="Hitung ulang"
                  confirmText="Hitung ulang semua tagihan dengan kalender dan tarif terkini?"
                />
              )}
              <Reason label="Tutup buku" op="close" period_id={p.id} />
            </>
          )}
        </section>
      ))}
    </>
  );
}
function Snapshot({ id }: { id: string }) {
  const [list, set] = useState<string[]>([]);
  return (
    <details
      onToggle={async (e) => {
        if (!e.currentTarget.open) return;
        const { data, error } = await db!
          .from("v_period_calculation")
          .select("*")
          .eq("period_id", id)
          .order("date");
        set(
          error
            ? [error.message]
            : data.map(
                (d) =>
                  dateLabel(d.date) +
                  " · " +
                  d.reason +
                  " · " +
                  (d.is_counted ? "Dihitung" : "Libur"),
              ),
        );
      }}
    >
      <summary>Rincian tersimpan</summary>
      {list.map((d) => (
        <p key={d}>{d}</p>
      ))}
    </details>
  );
}
export function Audit() {
  const { names } = useData();
  const [actor, setActor] = useState(""),
    [entity, setEntity] = useState(""),
    [logs, set] = useState<State["logs"]>([]),
    [msg, show] = useState("");
  return (
    <section className="card">
      <h2>Riwayat perubahan</h2>
      <label>
        Pelaku
        <select value={actor} onChange={(e) => setActor(e.target.value)}>
          <option value="">Semua</option>
          {names.map((n) => (
            <option value={n.id} key={n.id}>
              {n.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Entitas
        <input
          placeholder="cash_dues"
          value={entity}
          onChange={(e) => setEntity(e.target.value)}
        />
      </label>
      <button
        className="btn"
        onClick={async () => {
          let q = db!
            .from("activity_logs")
            .select("*")
            .order("id", { ascending: false })
            .limit(100);
          if (actor) q = q.eq("actor_id", actor);
          if (entity) q = q.eq("entity", entity);
          const { data, error } = await q;
          set(data || []);
          show(
            error?.message ||
              (!data?.length ? "Riwayat kosong" : "100 perubahan terbaru"),
          );
        }}
      >
        Tampilkan
      </button>
      <p>{msg}</p>
      {logs.map((l) => (
        <details key={l.id}>
          <summary>
            {dateLabel(l.created_at, {
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            · {names.find((n) => n.id === l.actor_id)?.name || "Sistem"} ·{" "}
            {l.action} {l.entity}
          </summary>
          <pre>{JSON.stringify([l.old_value, l.new_value], null, 2)}</pre>
        </details>
      ))}
    </section>
  );
}
