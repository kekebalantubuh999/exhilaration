import { readFileSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { strict as assert } from "node:assert";
const { PGlite } = await import(pathToFileURL(process.argv[2]));
const db = new PGlite();
const sql = async (q) => {
  try {
    return (await db.query(q)).rows[0];
  } catch (e) {
    console.error(e.message, e.where);
    throw e;
  }
};
const uid = (i) => "00000000-0000-4000-8000-" + String(i).padStart(12, "0");
try {
  for (const file of [
    "tests/database.sql",
    ...readdirSync("supabase/migrations")
      .sort()
      .map((n) => "supabase/migrations/" + n),
  ])
    await db.exec(readFileSync(file, "utf8"));
  for (const [i, role] of [
    "admin",
    "member",
    "member",
    "finance",
    "observer",
    null,
  ].entries()) {
    const roster = await sql(
      "select id,nis from students order by nis offset " +
        [7, 1, 2, 18, 4, 5][i] +
        " limit 1",
    );
    const invite = crypto.randomUUID();
    await db.query(
      "insert into roster_invites(student_id,token) values($1,$2)",
      [roster.id, invite],
    );
    await db.query(
      "insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)",
      [uid(i), roster.nis + "@nis.exhilaration.invalid", { invite }],
    );
    if (i >= 4)
      await db.query("update profiles set role=$1 where id=$2", [role, uid(i)]);
    assert.equal(
      (await sql("select role from profiles where id='" + uid(i) + "'")).role,
      role,
    );
  }
  const login = async (i) =>
    db.exec(
      "reset role;set role " +
        (i === null ? "anon" : "authenticated") +
        "; set test.uid='" +
        (i === null ? "" : uid(i)) +
        "'",
    );
  const act = (op, x, key = crypto.randomUUID()) =>
    db.query("select cash_action($1,$2,$3)", [op, x, key]);
  for (const i of [0, 1, 2, 3, 4, 5]) {
    await login(i);
    const locked = (await sql("select class_state() s")).s;
    assert.deepEqual(locked, {
      me: { id: uid(i), must_change_password: true },
    });
    assert.equal((await sql("select approved() ok")).ok, false);
    assert.equal(
      (await sql("select has_role(auth.uid(),'admin','finance','member') ok"))
        .ok,
      false,
    );
    assert.equal((await db.query("select id from students")).rows.length, 0);
    await assert.rejects(act("period", {}), /ditolak/);
    await assert.rejects(
      db.query("select send_feedback('a','b','c',true,'')"),
      /kata sandi/,
    );
    await assert.rejects(
      db.query("update profiles set must_change_password=false"),
      /permission/,
    );
    await db.exec("reset role");
    await db.query("update auth.users set raw_user_meta_data=$1 where id=$2", [
      { must_change_password: false },
      uid(i),
    ]);
    assert.equal(
      (
        await sql(
          "select must_change_password from profiles where id=auth.uid()",
        )
      ).must_change_password,
      true,
    );
    await db.query(
      "update auth.users set encrypted_password='personal' where id=$1",
      [uid(i)],
    );
    await login(i);
    assert.equal(
      (await sql("select class_state() s")).s.me.must_change_password,
      false,
    );
  }
  await db.exec("reset role");
  await db.query(
    "update auth.users set raw_app_meta_data=$1,encrypted_password='reset' where id=$2",
    [{ class_reset: crypto.randomUUID() }, uid(3)],
  );
  await login(3);
  assert.equal(
    (await sql("select class_state() s")).s.me.must_change_password,
    true,
  );
  await db.exec(
    "reset role;update auth.users set encrypted_password='personal2' where id=auth.uid()",
  );
  await login(3);
  await act("period", {
    label: "Januari 2027",
    start_date: "2027-01-01",
    end_date: "2027-01-31",
    due_date: "2027-01-10",
    period_type: "manual",
    amount: 10000,
  });
  const { id: period_id } = await sql("select id from cash_periods");
  const dues = (await db.query("select * from cash_dues")).rows;
  assert.equal(dues.length, 36);
  const pay = {
    period_id,
    date: "2027-01-08",
    method: "cash",
    payments: [
      { id: dues[0].id, amount: 10000 },
      { id: dues[1].id, amount: 4000 },
    ],
  };
  const key = crypto.randomUUID();
  await act("pay", pay, key);
  await act("pay", pay, key);
  const balance = async () =>
    Number((await sql("select balance from v_cash_public_summary")).balance);
  assert.equal(await balance(), 14000);
  assert.equal(
    (await sql("select status from cash_dues where amount_paid=10000")).status,
    "Lunas",
  );
  assert.equal(
    (
      await sql(
        "select status from cash_dues where amount_due-amount_paid=6000",
      )
    ).status,
    "Sebagian",
  );
  await assert.rejects(act("pay", pay), /melebihi/);
  const { id } = await sql("select id from cash_payments where amount=4000");
  await act("cancel", { id, period_id, reason: "uji" });
  assert.equal(await balance(), 10000);
  assert.equal(
    (await sql("select status from cash_dues where id='" + dues[1].id + "'"))
      .status,
    "Belum",
  );
  await act("close", { period_id, reason: "uji" });
  await assert.rejects(act("pay", pay), /ditutup/);
  await db.exec(`reset role;
    insert into class_posts(section,title,weekday) values ('piket','Petugas uji',2),('tugas','Privat',null);
    insert into class_posts(section,title,weekday,starts,ends,subject,body)
      values ('jadwal','Mapel uji',1,'07:00','07:45','Guru dan ruang uji','1');
    update students set is_public=false where slug='cahyanti';`);
  await login(null);
  const directory = await db.query("select * from v_public_members");
  assert.equal(directory.rows.length, 35);
  assert.deepEqual(Object.keys(directory.rows[0]), [
    "slug",
    "full_name",
    "photo_url",
  ]);
  assert.ok(directory.rows.every((s) => s.slug !== "cahyanti"));
  assert.deepEqual((await db.query("select * from v_public_pickets")).rows, [
    { weekday: 2, title: "Petugas uji", subject: null, body: null },
  ]);
  assert.equal((await db.query("select * from class_posts")).rows.length, 0);
  assert.deepEqual((await db.query("select * from v_public_lessons")).rows, [
    {
      weekday: 1,
      starts: "07:00:00",
      ends: "07:45:00",
      title: "Mapel uji",
      subject: "Guru dan ruang uji",
      body: "1",
    },
  ]);
  await assert.rejects(
    db.query("update v_public_lessons set title='test'"),
    /permission/,
  );
  await assert.rejects(
    db.query("update v_public_members set full_name='test'"),
    /permission/,
  );
  await sql("select class_state()");
  assert.equal(await sql("select * from v_cash_public_summary"), undefined);
  for (const table of [
    "students",
    "cash_dues",
    "cash_payments",
    "cash_transactions",
    "activity_logs",
  ])
    await assert.rejects(db.query("select * from " + table), /permission/);
  let prev;
  for (const i of [1, 2, 4, 5]) {
    await login(i);
    await sql("select class_state()");
    const rows = (await db.query("select * from cash_dues")).rows;
    assert.equal(rows.length, i === 4 ? 36 : i === 5 ? 0 : 1);
    if (i < 3) {
      assert.notEqual(prev, rows[0].id);
      prev = rows[0].id;
    }
    await assert.rejects(act("period", {}), /ditolak/);
  }
  await login(0);
  await assert.rejects(
    act("approve", {
      id: uid(1),
      student_id: (
        await sql("select student_id from profiles where id='" + uid(1) + "'")
      ).student_id,
      role: "admin",
    }),
    /Hanya Fachri/,
  );
  await act("settings", {
    daily_rate: 1000,
    weekly_rate: 5000,
    period_unit: "weekly",
    due_day: 7,
    dual_approval_threshold: 1000,
    require_proof: "on",
    public_summary: "on",
  });
  await login(null);
  assert.equal(await balance(), 10000);
  assert.equal((await sql("select class_state() s")).s.dues, undefined);
  await db.exec("set request.headers='{}'");
  for (let i = 0; i < 5; i++)
    await db.query("select send_feedback('uji','kelas','isi',true,'')");
  await assert.rejects(
    db.query("select send_feedback('uji','kelas','isi',true,'')"),
    /Maksimal/,
  );
  await assert.rejects(db.query("select * from feedback"), /permission/);
  await login(0);
  assert.equal((await db.query("select * from feedback")).rows.length, 5);
  await assert.rejects(db.query("delete from activity_logs"), /permission/);
  await act("calendar", {
    days: ["02", "03"].map((day) => ({
      date: "2027-02-" + day,
      is_effective: false,
      type: "holiday",
      title: "Libur",
    })),
  });
  await act("period", {
    label: "Pekan",
    start_date: "2027-02-01",
    end_date: "2027-02-07",
    due_date: "2027-02-10",
    period_type: "weekly",
  });
  assert.equal(
    Number(
      (await sql("select amount_due from cash_periods where label='Pekan'"))
        .amount_due,
    ),
    3000,
  );
  const pid = (await sql("select id from cash_periods where label='Pekan'")).id;
  await act("transaction", {
    category: "Konsumsi",
    amount: 2000,
    date: "2027-02-02",
    period_id: pid,
    description: "Uji",
  });
  assert.equal(await balance(), 10000);
  const pending = (await sql("select id from cash_transactions where pending"))
    .id;
  await assert.rejects(
    act("verify", { period_id: pid, id: pending }),
    /petugas lain/,
  );
  await login(3);
  await act("verify", { period_id: pid, id: pending });
  assert.equal(await balance(), 8000);
  await assert.rejects(
    act("pay", { period_id: pid, method: "transfer", payments: [] }),
    /Bukti wajib/,
  );
  await login(1);
  await assert.rejects(
    db.query("insert into class_posts(section,title) values ('tugas','tes')"),
    /row-level/,
  );
  console.log("OK: 36 dues, payments, retry, reversal, closing, RLS, calendar");
} catch (e) {
  console.error(
    e.message,
    e.detail,
    e.where,
    e.position,
    e.stack?.slice(0, 500),
  );
  process.exitCode = 1;
}
await db.close();
