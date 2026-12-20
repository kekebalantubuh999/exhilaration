import { readFileSync, writeFileSync, existsSync } from "node:fs";
const doc = readFileSync("prd-website-kelas.md", "utf8");
const rows = (section) =>
  doc
    .split("### " + section + " ")[1]
    .split("\n#")[0]
    .split("\n")
    .filter((l) => l.startsWith("|"))
    .slice(2)
    .map((l) =>
      l
        .split("|")
        .slice(1, -1)
        .map((s) => s.replaceAll(String.fromCharCode(96), "").trim()),
    );
const profile = Object.fromEntries(rows("17.1"));
profile.student_count = Number(profile.student_count);
profile.hero_image_url = "/images/kelas/hero.jpg";
const staff = rows("17.2").map(([i, , name], j) => ({
  order_index: +i,
  display_name: name,
  title_label:
    rows("17.3")[j][0] === name
      ? doc
          .split("## 3. Struktur")[1]
          .split("\n")
          .find((l) => l.startsWith("| " + i + " |"))
          .split("|")[2]
          .trim()
      : "",
  slug: rows("17.3")[j][1],
  photo_url: "/images/" + rows("17.3")[j][2],
}));
const students = rows("17.4").map(([, nis, full_name, origin, slug, file]) => ({
  nis,
  full_name,
  origin,
  slug,
  photo_url: existsSync("public/images/" + file) ? "/images/" + file : null,
}));
if (
  students.length !== 36 ||
  staff.length !== 12 ||
  students.filter((s) => s.photo_url).length !== 35
)
  throw Error("Cek PRD dan aset");
const insert = (table, data) =>
  "insert into " +
  table +
  " (" +
  Object.keys(data[0]).join(",") +
  ") values\n" +
  data
    .map(
      (row) =>
        "(" +
        Object.values(row)
          .map((x) =>
            x == null ? "null" : "'" + String(x).replaceAll("'", "''") + "'",
          )
          .join(",") +
        ")",
    )
    .join(",\n") +
  ";\n";
writeFileSync(
  "src/lib/identity.json",
  JSON.stringify({ profile, staff }, null, 2),
);
writeFileSync(
  "supabase/migrations/20261220122028_identity.sql",
  insert("class_profile", [profile]) + insert("organizations", staff),
);
writeFileSync(
  "supabase/migrations/20261220122033_private_seed.sql",
  insert("students", students),
);

