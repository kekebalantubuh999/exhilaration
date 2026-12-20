export type Day = {
  date: string;
  type: string;
  title: string;
  is_effective: boolean;
};
export function today() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );
}
export function add(day: string, n: number) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const dateLabel = (
  s: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: "long" },
) =>
  new Date(s.length === 10 ? s + "T12:00:00Z" : s).toLocaleString("id-ID", {
    ...options,
    timeZone: "Asia/Jakarta",
  });
export const rp = (n: string | number | bigint) =>
  "Rp" + BigInt(n).toLocaleString("id-ID");
export function calendar(
  start: string,
  end: string,
  days: Day[],
  school: number[],
) {
  const list = [];
  for (
    let date = start;
    date && date <= end && list.length < 367;
    date = add(date, 1)
  ) {
    const special = days.find((s) => s.date === date);
    const weekday = new Date(date + "T12:00:00Z").getUTCDay() || 7;
    const on = school.includes(weekday);
    list.push({
      date,
      weekday,
      counted: on && (special?.is_effective ?? true),
      title: special?.title ?? (on ? "Hari sekolah" : "Akhir pekan"),
    });
  }
  return list;
}
