import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Action, Field, useData, useRole } from "../../app/ui";
import { dateLabel, rp, today } from "../../lib/date";
import { Summary } from "../identity/Home";
import { Audit, Csv, Periods, Reason, Settings } from "./tools";
import { readState, proof, type Due, type State } from "./api";
type Entry = State["entries"][number];
const sum = (rows: Entry[], kind: string) =>
  rows.reduce((a, t) => a + (t.kind === kind ? BigInt(t.amount) : 0n), 0n);
const remaining = (d: Due) => BigInt(d.amount_due) - BigInt(d.amount_paid);
function Dashboard() {
  const { entries, periods, summary, progress, pending, me } = useData(),
    { finance } = useRole();
  const { dataUpdatedAt } = useQuery({
    queryKey: ["state", me?.id || "guest"],
    queryFn: readState,
    enabled: false,
  });
  const rows = periods
    .slice(0, 6)
    .reverse()
    .map((p) => {
      const list = entries.filter((t) => t.period_id === p.id);
      return {
        name: p.label,
        income: sum(list, "income"),
        expense: sum(list, "expense"),
      };
    });
  const max = rows.reduce(
    (v, r) => [v, r.income, r.expense].reduce((a, b) => (a > b ? a : b)),
    1n,
  );
  const active = progress.find(
    (r) => r.period_id === periods.find((p) => !p.closed_at)?.id,
  );
  return (
    <>
      <div className="duo">
        <Summary />
        {summary && (
          <section className="card">
            <h2>Arus kas</h2>
            <p className="row between">
              Pemasukan <b className="paid">{rp(summary.income)}</b>
            </p>
            <p className="row between">
              Pengeluaran <b className="unpaid">{rp(summary.expense)}</b>
            </p>
            {active && (
              <p>
                Tunggakan {rp(active.arrears)} ·{" "}
                {BigInt(active.billed) === 0n ? 0 : active.total - active.paid}{" "}
                belum lunas
              </p>
            )}
            <small>
              Diperbarui{" "}
              {dateLabel(new Date(dataUpdatedAt).toISOString(), {
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              WIB
            </small>
          </section>
        )}
      </div>
      {finance && (
        <div className="row wraprow">
          <Link className="btn" to="/kas/bayar">
            + Catat pembayaran
          </Link>
          <Link to="/kas/buku">Catat transaksi</Link>
          <Link to="/kas/periode">Buat periode</Link>
        </div>
      )}
      {pending.map((t) => (
        <section className="card" key={t.id}>
          Menunggu verifikasi · {t.description} {rp(t.amount)}
          {finance && me?.id !== t.created_by && (
            <Action
              label="Verifikasi"
              op="verify"
              extra={{ period_id: t.period_id, id: t.id }}
            />
          )}
          {finance && (
            <Reason
              label="Batalkan"
              op="cancel"
              id={t.id}
              period_id={t.period_id}
            />
          )}
        </section>
      ))}
      {me?.role && (
        <>
          <section className="card">
            <h2>Pemasukan dan pengeluaran</h2>
            {!rows.length && <p>Belum ada periode.</p>}
            {rows.map((r) => (
              <div key={r.name}>
                <h3>{r.name}</h3>
                {(["income", "expense"] as const).map((k) => (
                  <div className="bar" key={k}>
                    <span>{k === "income" ? "Masuk" : "Keluar"}</span>
                    <i
                      style={{
                        width: String((r[k] * 100n) / max) + "%",
                        background:
                          k === "income"
                            ? "var(--status-paid)"
                            : "var(--status-unpaid)",
                      }}
                    />
                    <b>{rp(r[k])}</b>
                  </div>
                ))}
              </div>
            ))}
          </section>
          <section className="card">
            <h2>Transaksi terbaru</h2>
            <Entries list={entries.slice(0, 5)} />
            <Link to="/kas/buku">Lihat buku kas lengkap</Link>
          </section>
        </>
      )}
    </>
  );
}
function Entries({ list }: { list: Entry[] }) {
  const { names, proofs } = useData();
  const { finance } = useRole();
  return list.length ? (
    <table>
      <thead>
        <tr>
          {[
            "Tanggal",
            "Keterangan",
            "Kategori",
            "Nominal",
            "Saldo berjalan",
            "Dicatat oleh",
            "",
          ].map((k) => (
            <th key={k}>{k}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {list.map((t, i) => (
          <tr key={t.id || i}>
            <td>{dateLabel(t.date)}</td>
            <td>{t.description}</td>
            <td>{t.category}</td>
            <td className={t.kind === "income" ? "paid" : "unpaid"}>
              {t.kind === "income" ? "+" : "−"}
              {rp(t.amount)}
            </td>
            <td>
              <small>Saldo </small>
              {rp(t.balance)}
            </td>
            <td>
              {names.find((n) => n.id === t.created_by)?.name ||
                (!t.id ? "Iuran harian" : "—")}
              {proofs
                .filter((p) => p.id === t.id)
                .map((p) => (
                  <button
                    key={p.id}
                    className="icon"
                    onClick={() =>
                      proof(p.proof_path).catch(() =>
                        alert("Bukti tidak tersedia"),
                      )
                    }
                  >
                    Bukti
                  </button>
                ))}
            </td>
            <td>
              {finance && t.id && (
                <Reason
                  id={t.id}
                  period_id={t.period_id}
                  op="cancel"
                  label="Batalkan"
                />
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  ) : (
    <p>Belum ada transaksi.</p>
  );
}
function Ledger() {
  const { entries, categories, periods } = useData(),
    { finance } = useRole();
  const [page, setPage] = useState(0),
    [filters, set] = useState<Record<string, string>>({});
  const { q, kind, category, from, to } = filters;
  const rows = entries.filter(
    (t) =>
      (!q || t.description.toLowerCase().includes(q.toLowerCase())) &&
      (!kind || t.kind === kind) &&
      (!category || t.category === category) &&
      (!from || t.date >= from) &&
      (!to || t.date <= to),
  );
  return (
    <section className="card">
      <h2>Buku kas</h2>
      {finance && (
        <details>
          <summary>+ Catat transaksi</summary>
          <Action op="transaction" confirmText="Simpan transaksi ini?">
            <label>
              Periode
              <select required name="period_id">
                {periods
                  .filter((p) => !p.closed_at)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Kategori
              <select name="category">
                {categories
                  .filter((c) => c.name !== "Iuran Kas")
                  .map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.kind === "income" ? "Masuk" : "Keluar"} · {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <Field name="description" label="Keterangan" />
            <Field name="date" type="date" label="Tanggal" value={today()} />
            <Field name="amount" type="number" label="Nominal (Rp)" />
            <label>
              Bukti (opsional)
              <input
                type="file"
                name="file"
                accept="image/jpeg,image/png,application/pdf"
              />
            </label>
          </Action>
        </details>
      )}
      <form
        className="grid"
        onSubmit={(e) => e.preventDefault()}
        onChange={(e) => {
          set(
            Object.fromEntries(new FormData(e.currentTarget)) as Record<
              string,
              string
            >,
          );
          setPage(0);
        }}
      >
        <Field name="q" label="Cari keterangan" type="search" optional />
        <Field name="from" label="Dari" type="date" optional />
        <Field name="to" label="Sampai" type="date" optional />
        <label>
          Jenis
          <select name="kind">
            <option value="">Semua</option>
            <option value="income">Masuk</option>
            <option value="expense">Keluar</option>
          </select>
        </label>
        <label>
          Kategori
          <select name="category">
            <option value="">Semua</option>
            {categories.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
          </select>
        </label>
      </form>
      <p>
        {rows.length} transaksi · Masuk {rp(sum(rows, "income"))} · Keluar{" "}
        {rp(sum(rows, "expense"))}
      </p>
      <Csv
        title="Buku kas"
        rows={[
          ["Tanggal", "Keterangan", "Kategori", "Jenis", "Nominal", "Saldo"],
          ...rows.map((r) => [
            r.date,
            r.description,
            r.category,
            r.kind,
            r.amount,
            r.balance,
          ]),
        ]}
      />
      <Entries list={rows.slice(page * 20, page * 20 + 20)} />
      <div className="row">
        <button
          className="icon"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          Sebelumnya
        </button>
        {page + 1}
        <button
          className="icon"
          disabled={(page + 1) * 20 >= rows.length}
          onClick={() => setPage(page + 1)}
        >
          Berikutnya
        </button>
      </div>
    </section>
  );
}
function Dues({ pay }: { pay: boolean }) {
  const { periods, students, dues, payments, names, proofs, settings } =
      useData(),
    { finance, staff } = useRole();
  const [pid, choose] = useState(""),
    [term, set] = useState(""),
    [filter, status] = useState(""),
    [ids, select] = useState<string[]>([]),
    [msg, show] = useState("");
  const p =
    periods.find((p) => p.id === pid) ||
    periods.find((p) => !p.closed_at) ||
    periods[0];
  if (!p)
    return (
      <p>
        Belum ada periode iuran.{" "}
        {finance && <Link to="/kas/periode">Buat periode</Link>}
      </p>
    );
  const name = (d: Due) =>
    students.find((s) => s.id === d.student_id)?.full_name || "Saya";
  const rows = dues
    .filter(
      (d) =>
        d.period_id === p.id &&
        name(d).toLowerCase().includes(term.toLowerCase()) &&
        (!filter ||
          d.status === filter ||
          (filter === "Tunggakan" && remaining(d) > 0n)),
    )
    .sort((a, b) =>
      remaining(a) > remaining(b)
        ? -1
        : remaining(a) < remaining(b)
          ? 1
          : name(a).localeCompare(name(b)),
    );
  const selected = dues.filter(
    (d) => ids.includes(d.id) && d.period_id === p.id,
  );
  const can = finance && !p.closed_at;
  return (
    <section className="card">
      <h2>{pay ? "Catat pembayaran" : "Iuran kelas"}</h2>
      <div className="grid">
        <label>
          Periode
          <select
            value={p.id}
            onChange={(e) => {
              choose(e.target.value);
              select([]);
            }}
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        {staff && (
          <>
            <label>
              Cari siswa
              <input type="search" onChange={(e) => set(e.target.value)} />
            </label>
            <label>
              Status
              <select onChange={(e) => status(e.target.value)}>
                <option value="">Semua</option>
                {["Lunas", "Sebagian", "Belum", "Libur", "Tunggakan"].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </select>
            </label>
          </>
        )}
      </div>
      <p>
        Jatuh tempo {dateLabel(p.due_date)} ·{" "}
        {p.closed_at ? "Ditutup" : p.effective_days + " hari efektif"}
      </p>
      {staff && (
        <Csv
          title={p.label + " " + filter}
          rows={[
            ["Siswa", "Wajib", "Dibayar", "Sisa", "Status"],
            ...rows.map((d) => [
              name(d),
              d.amount_due,
              d.amount_paid,
              String(remaining(d)),
              d.status,
            ]),
          ]}
        />
      )}
      {can && selected.length > 0 && (
        <div id="payment-form">
          <Action
            key={ids.join()}
            op="pay"
            label="Simpan pembayaran"
            onDone={() => {
              select([]);
              show("Pembayaran tersimpan.");
            }}
            prepare={(x) => {
              const list = selected.map((d) => ({
                id: d.id,
                amount: String(x.amount || remaining(d)),
              }));
              if (
                list.some(
                  (item, i) =>
                    BigInt(item.amount) <= 0n ||
                    BigInt(item.amount) > remaining(selected[i]),
                )
              )
                throw Error("Periksa nominal dan sisa tagihan.");
              if (
                !confirm(
                  "Catat " +
                    rp(list.reduce((a, t) => a + BigInt(t.amount), 0n)) +
                    " untuk " +
                    selected.length +
                    " siswa?",
                )
              )
                throw Error("Pembayaran belum disimpan.");
              return { ...x, period_id: p.id, payments: list };
            }}
          >
            <strong>{selected.map(name).join(", ")}</strong>
            {selected.length === 1 ? (
              <Field
                label="Nominal (Rp)"
                type="number"
                name="amount"
                value={String(remaining(selected[0]))}
              />
            ) : (
              <p>Lunasi semua siswa yang dipilih.</p>
            )}
            <Field
              name="date"
              type="date"
              label="Tanggal bayar"
              value={today()}
            />
            <label>
              Metode
              <select name="method">
                <option value="cash">Tunai</option>
                <option value="transfer">Transfer</option>
              </select>
            </label>
            <Field name="note" label="Catatan" optional />
            <label>
              Bukti{" "}
              {settings?.require_proof
                ? "(wajib untuk transfer)"
                : "(opsional)"}
              <input
                name="file"
                type="file"
                accept="image/jpeg,image/png,application/pdf"
              />
            </label>
          </Action>
        </div>
      )}
      {can && (
        <p>
          Pilih satu siswa untuk mencicil atau beberapa siswa untuk melunasi
          sekaligus.
        </p>
      )}
      {can && selected.length > 0 && (
        <a href="#payment-form" className="btn jump">
          {selected.length} dipilih · Ke pembayaran ↑
        </a>
      )}
      <small role="status">{msg}</small>
      {!rows.length && <p>Tidak ada tagihan yang cocok.</p>}
      {rows.map((d) => (
        <div className="due" key={d.id}>
          <div className="row between">
            <label>
              {can && remaining(d) > 0n && (
                <input
                  type="checkbox"
                  checked={ids.includes(d.id)}
                  onChange={(e) =>
                    select(
                      e.target.checked
                        ? [...ids, d.id]
                        : ids.filter((id) => id !== d.id),
                    )
                  }
                />
              )}
              {name(d)}
            </label>
            <span className={"badge " + d.status}>{d.status}</span>
          </div>
          <p>
            Wajib {rp(d.amount_due)} · Dibayar {rp(d.amount_paid)} · Sisa{" "}
            <b>{rp(remaining(d))}</b>
          </p>
          {staff && remaining(d) > 0n && (
            <button
              className="icon"
              onClick={async () => {
                await navigator.clipboard.writeText(
                  "Halo " +
                    name(d) +
                    ", sisa iuran kelas untuk " +
                    p.label +
                    " sebesar " +
                    rp(remaining(d)) +
                    ". Jatuh tempo " +
                    dateLabel(p.due_date) +
                    ". Terima kasih.",
                );
                show("Pengingat disalin.");
              }}
            >
              Salin teks pengingat
            </button>
          )}
          {payments
            .filter((t) => t.due_id === d.id)
            .map((t) => {
              const file = proofs.find((x) => x.id === t.id);
              return (
                <div key={t.id}>
                  <small>
                    {dateLabel(t.paid_at)} · {rp(t.amount)} ·{" "}
                    {t.method === "cash" ? "Tunai" : "Transfer"} ·{" "}
                    {names.find((n) => n.id === t.recorded_by)?.name} {t.note}
                  </small>
                  {file && (
                    <button
                      className="icon"
                      onClick={() =>
                        proof(file.proof_path).catch(() =>
                          show("Bukti tidak tersedia"),
                        )
                      }
                    >
                      Buka bukti
                    </button>
                  )}
                  {can && (
                    <Reason
                      op="cancel"
                      label="Batalkan pembayaran"
                      period_id={p.id}
                      id={t.id}
                    />
                  )}
                </div>
              );
            })}
        </div>
      ))}
    </section>
  );
}
function Reports() {
  const { profile, progress, periods, students, dues, entries, categories } =
      useData(),
    { staff } = useRole();
  const rows = periods.map((p) => {
    const r = progress.find((r) => r.period_id === p.id);
    return [
      p.label,
      r?.billed || "0",
      r?.collected || "0",
      r?.arrears || "0",
      r && BigInt(r.billed)
        ? String((BigInt(r.collected) * 100n) / BigInt(r.billed)) + "%"
        : "—",
    ];
  });
  const annual = students.map((s) => {
    const list = dues.filter((d) => d.student_id === s.id),
      a = list.reduce((t, d) => t + BigInt(d.amount_due), 0n),
      b = list.reduce((t, d) => t + BigInt(d.amount_paid), 0n);
    return [
      s.full_name,
      String(a),
      String(b),
      String(a - b),
      a === 0n ? "—" : a === b ? "Lunas" : b ? "Sebagian" : "Belum",
    ];
  });
  return (
    <section className="card">
      <h2>{profile.class_name}</h2>
      <p>
        Rekap {profile.academic_year} · {dateLabel(today())}
      </p>
      <button className="btn" onClick={() => print()}>
        Cetak
      </button>
      {[rows, ...(staff ? [annual] : [])].map((list, i) => (
        <div key={i}>
          <h3>{i ? "Rekap siswa" : "Rekap periode"}</h3>
          <Csv
            title={i ? "Rekap siswa" : "Rekap periode"}
            rows={[
              [i ? "Nama" : "Periode", "Wajib", "Terkumpul", "Sisa", "Capaian"],
              ...list,
            ]}
          />
          {list.map(([n, a, b, c, d]) => (
            <p key={n}>
              <b>
                {n} · {d}
              </b>
              <br />
              Ditagih {rp(a)} · Terkumpul {rp(b)} · Sisa {rp(c)}
            </p>
          ))}
        </div>
      ))}
      <h3>Pengeluaran</h3>
      {categories
        .filter((c) => c.kind === "expense")
        .map((c) => (
          <p key={c.name}>
            {c.name} ·{" "}
            {rp(
              sum(
                entries.filter((t) => t.category === c.name),
                "expense",
              ),
            )}
          </p>
        ))}
    </section>
  );
}
export default function Cash() {
  const { role, finance, staff, admin } = useRole(),
    { pathname } = useLocation(),
    page = pathname.split("/").pop();
  if (pathname.startsWith("/admin") && !finance)
    return <h1>403 · Akses ditolak</h1>;
  if (!role)
    return pathname === "/kas" ? (
      <Dashboard />
    ) : (
      <Link className="btn" to="/login">
        Masuk untuk melihat kas
      </Link>
    );
  const tabs = [
    ["kas", "Ringkasan"],
    ["buku", "Buku kas"],
    ["iuran", "Iuran"],
    ["laporan", "Laporan"],
    ...(finance
      ? [
          ["periode", "Periode"],
          ["pengaturan", "Pengaturan"],
        ]
      : []),
    ...(staff ? [["audit", "Riwayat"]] : []),
  ];
  return (
    <>
      <div className="row between">
        <h1>Kas kelas</h1>
        {admin && <Link to="/admin/pengguna">Akun siswa</Link>}
      </div>
      <nav className="tabs">
        {tabs.map(([v, n]) => (
          <NavLink end key={v} to={v === "kas" ? "/kas" : "/kas/" + v}>
            {n}
          </NavLink>
        ))}
      </nav>
      {page === "kas" || page === "admin" ? (
        <Dashboard />
      ) : page === "buku" ? (
        <Ledger />
      ) : page === "iuran" || (page === "bayar" && finance) ? (
        <Dues pay={page === "bayar"} />
      ) : page === "laporan" ? (
        <Reports />
      ) : page === "audit" && staff ? (
        <Audit />
      ) : page === "pengaturan" && finance ? (
        <Settings />
      ) : finance && (page === "periode" || page === "tutup-buku") ? (
        <Periods />
      ) : (
        <h2>403 · Akses ditolak</h2>
      )}
    </>
  );
}
