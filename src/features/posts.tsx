import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FeatureArt, useData } from "../app/ui";
import { db } from "../lib/auth";
import { dateLabel } from "../lib/date";
export const titles: Record<string, string> = {
  jadwal: "Jadwal pelajaran",
  piket: "Piket kelas",
  galeri: "Galeri",
  tugas: "Tugas",
  materi: "Bank materi",
  pengumuman: "Pengumuman",
};
export const weekdays = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];
export type Post = {
  id: string;
  section: string;
  title: string;
  subject: string;
  body: string;
  weekday: number;
  starts: string;
  ends: string;
  deadline: string;
  asset: string;
  video: string;
  bytes: number;
  author_name: string;
  is_public: boolean;
  pinned: boolean;
  created_at: string;
};
export const jakarta = (iso: string) =>
  dateLabel(iso, { dateStyle: "medium", timeStyle: "short" });
export const isGallery = (s: string) => ["galeri", "pengumuman"].includes(s);
export function usePosts(section: string) {
  const { me } = useData();
  return useQuery({
    queryKey: ["posts", section, me?.id, me?.role],
    queryFn: async () => {
      if (!db) return [];
      const { data, error } = await db
        .from("class_posts")
        .select("*")
        .eq("section", section)
        .order("pinned", { ascending: false })
        .order(
          section === "jadwal"
            ? "starts"
            : section === "tugas"
              ? "deadline"
              : "created_at",
          { ascending: ["jadwal", "tugas"].includes(section) },
        );
      if (error) throw error;
      return data as Post[];
    },
    gcTime: 0,
  });
}
export function Widget({ section }: { section: string }) {
  const q = usePosts(section);
  const list = q.data
    ?.filter((p) => !p.deadline || Date.parse(p.deadline) > Date.now())
    .slice(0, 3);
  return (
    <section className="card widget">
      <FeatureArt section={section} />
      <h2>
        <Link to={"/" + section}>{titles[section]}</Link>
      </h2>
      {q.isLoading ? (
        "Memuat…"
      ) : q.error ? (
        "Data tidak tersedia."
      ) : list?.length ? (
        list.map((p) => (
          <p key={p.id}>
            {p.title} · {jakarta(p.deadline || p.created_at)}
          </p>
        ))
      ) : (
        <p>Belum ada {section} baru.</p>
      )}
    </section>
  );
}
