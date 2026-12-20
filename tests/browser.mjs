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
  await db.query(
    "update auth.users set encrypted_password='personal' where id=$1",
    [uid(1)],
  );
  await login(null);
  const browser = await (
    await import(pathToFileURL(process.argv[3]))
  ).chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 850 },
    });
    page.setDefaultTimeout(6500);
    page.on("pageerror", (e) => console.error(e.message));
    page.on("dialog", (d) => d.accept());
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.hostname === "127.0.0.1") return route.continue();
      if (!url.hostname.endsWith("supabase.co")) return route.abort();
      const headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
        "Content-Type": "application/json",
      };
      let result = null;
      try {
        if (req.method() !== "OPTIONS") {
          if (url.pathname.endsWith("/auth/v1/token")) {
            await login(3);
            result = {
              access_token: "local-test-only",
              refresh_token: "local-test-only",
              expires_in: 3600,
              token_type: "bearer",
              user: { id: uid(3), aud: "authenticated" },
            };
          } else if (url.pathname.endsWith("/auth/v1/user")) {
            if (req.method() === "PUT") {
              if (req.postDataJSON().password === "temporary-pass")
                return route.fulfill({
                  headers,
                  status: 422,
                  body: JSON.stringify({
                    error_code: "same_password",
                    message: "same password",
                  }),
                });
              await db.exec(
                "reset role;update auth.users set encrypted_password='changed' where id=auth.uid()",
              );
              await login(3);
            }
            result = { id: uid(3), aud: "authenticated" };
          } else if (url.pathname.endsWith("/class_state"))
            result = (await sql("select class_state() result")).result;
          else if (url.pathname.endsWith("/cash_action")) {
            const { op, x, request_id } = req.postDataJSON();
            await act(op, x, request_id);
            console.log(op, "OK");
          } else result = [];
        }
        await route.fulfill({
          headers,
          status: 200,
          body: JSON.stringify(result),
        });
      } catch (e) {
        console.error(e.message);
        await route.fulfill({
          headers,
          status: 400,
          body: JSON.stringify({ message: e.message }),
        });
      }
    });
    const go = async (path) => {
      await page.goto("http://127.0.0.1:5173/kas/" + path);
      await page.locator("h1").waitFor();
    };
    await page.goto("http://127.0.0.1:5173/login");
    await page.locator("[name=nis]").fill("0000000000");
    await page.locator("[name=password]").fill("temporary-pass");
    await page.locator("form button").click();
    await page.locator(".password-gate").waitFor();
    await go("periode");
    await page.locator(".password-gate").waitFor();
    assert.equal(await page.locator("nav").count(), 0);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.locator("[name=password]").fill("temporary-pass");
    await page.locator("[name=confirm]").fill("another-password");
    await page.locator("form button").click();
    await page.getByText(/belum sama/).waitFor();
    await page.locator("[name=confirm]").fill("temporary-pass");
    await page.locator("form button").click();
    await page.getByText(/harus berbeda/).waitFor();
    await page.locator("[name=password]").fill("another-password");
    await page.locator("[name=confirm]").fill("another-password");
    await page.locator("form button").click();
    await page.locator("nav.bottom").waitFor();
    console.log("first password OK");
    await go("periode");
    await page.locator("[name=label]").fill("Januari 2027");
    await page.locator("form select").first().selectOption("manual");
    await page.getByLabel("Mulai").fill("2027-01-01");
    await page.getByLabel("Selesai").fill("2027-01-31");
    await page.locator("[name=due_date]").fill("2027-01-10");
    await page.locator("[name=amount]").fill("10000");
    await page.locator("form button").first().click();
    await page.locator("summary").filter({ hasText: "Tutup buku" }).waitFor();
    await go("bayar");
    await page.locator(".due input").first().check();
    await page.locator("[name=amount]").fill("4000");
    await page.locator("[name=date]").fill("2027-01-05");
    await page.getByText("Simpan pembayaran").click();
    await page.locator(".badge.Sebagian").waitFor();
    console.log("partial", await page.locator(".due").count());
    await page.locator(".due summary").first().click();
    await page.locator("[name=reason]").fill("uji");
    await page.locator(".due form button").first().click();
    await page.waitForFunction(
      () => document.querySelectorAll(".badge.Belum").length === 36,
    );
    await page.locator(".due input").nth(0).check();
    await page.locator(".due input").nth(1).check();
    await page.getByText("Simpan pembayaran").click();
    await page.waitForFunction(
      () => document.querySelectorAll(".badge.Lunas").length === 2,
    );
    await go("buku");
    await page.locator("tbody tr").first().waitFor();
    console.log("ledger", await page.locator("tbody tr").innerText());
    await login(1);
    await go("iuran");
    await page.locator(".due").first().waitFor();
    assert.equal(await page.locator(".due").count(), 1);
    console.log("member OK");
  } finally {
    await browser.close();
  }
} catch (e) {
  console.error(e.stack);
  process.exitCode = 1;
}
await db.close();
