import { lazy, Suspense, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  NavLink,
  Link,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  Data,
  Icon,
  FeatureArt,
  type IconName,
  useData,
  useRole,
} from "./app/ui";
import { db } from "./lib/auth";
import { readState, initial } from "./features/cash/api";
import Home from "./features/identity/Home";
import "./app/style.css";
const Cash = lazy(() => import("./features/cash/Cash")),
  FirstPassword = lazy(() => import("./features/FirstPassword")),
  Identity = lazy(() => import("./features/identity/Identity")),
  Auth = lazy(() => import("./features/Auth")),
  Calendar = lazy(() => import("./features/Calendar")),
  Community = lazy(() => import("./features/Community"));
const client = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });
const items: [string, string, IconName][] = [
  ["/", "Beranda", "home"],
  ["/kas", "Kas Kelas", "wallet"],
  ["/kalender", "Kalender", "calendar"],
  ["/profil", "Profil Kelas", "school"],
  ["/struktur", "Struktur", "org"],
  ["/anggota", "Anggota", "users"],
  ["/jadwal", "Jadwal", "book"],
  ["/piket", "Piket", "users"],
  ["/tugas", "Tugas", "book"],
  ["/materi", "Materi", "book"],
  ["/galeri", "Galeri", "school"],
  ["/pengumuman", "Pengumuman", "calendar"],
  ["/saran", "Kotak saran", "person"],
];
function Menu() {
  const { admin, role, finance } = useRole();
  return (
    <>
      <h1>Menu kelas</h1>
      <div className="grid">
        {items.map(([to, title, n]) => (
          <Link className="card row" key={to} to={to}>
            <FeatureArt section={to} fallback={n} />
            {title}
          </Link>
        ))}
        {role && (
          <Link className="card" to="/akun">
            Akun saya
          </Link>
        )}
        {finance && (
          <Link className="card" to="/admin/kas">
            Kelola kas
          </Link>
        )}
        {admin && (
          <Link className="card" to="/admin/pengguna">
            Persetujuan akun
          </Link>
        )}
      </div>
    </>
  );
}
function Layout() {
  const [dark, toggle] = useState(() => localStorage.theme === "dark");
  const { me } = useData(),
    { finance } = useRole(),
    { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const mobile: [string, string, IconName][] = finance
    ? [
        ["/kas", "Kas", "wallet"],
        ["/kas/buku", "Buku", "book"],
        ["/kas/bayar", "Bayar", "plus"],
        ["/kas/iuran", "Tagihan", "users"],
        ["/menu", "Menu", "menu"],
      ]
    : [
        items[0],
        ["/kas", "Kas", "wallet"],
        ["/kas/iuran", "Iuran", "book"],
        ["/menu", "Menu", "menu"],
      ];
  return (
    <div className={dark ? "theme dark" : "theme"}>
      <header>
        <div className="wrap row">
          <Link to="/" className="brand row">
            <img width="44" height="44" src="/images/logo.jpg" alt="" />
            Exhilaration
          </Link>
          <nav>
            {[
              ...items.slice(0, 3),
              ["/menu", "Menu Kelas", "down"] as const,
            ].map(([to, title, n]) => (
              <NavLink to={to} key={to}>
                {title}
                {n === "down" && <Icon n={n} />}
              </NavLink>
            ))}
          </nav>
          <button
            aria-label={dark ? "Mode terang" : "Mode gelap"}
            className="icon"
            onClick={() => {
              localStorage.theme = dark ? "light" : "dark";
              toggle(!dark);
            }}
          >
            <Icon n={dark ? "sun" : "moon"} />
          </button>
          <Link className="btn" to={me ? "/akun" : "/login"}>
            <Icon n="person" />
            {me ? "Akun" : "Masuk"}
          </Link>
        </div>
      </header>
      <main className="wrap">
        <Suspense fallback={<p>Memuat halaman…</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/menu" element={<Menu />} />
            {[
              "/profil",
              "/struktur",
              "/anggota",
              "/anggota/:slug",
              "/admin/anggota",
              "/admin/struktur",
            ].map((path) => (
              <Route key={path} path={path} element={<Identity />} />
            ))}
            {["/kas/*", "/admin/kas/*", "/admin"].map((path) => (
              <Route key={path} path={path} element={<Cash key={pathname} />} />
            ))}
            {["/login", "/akun", "/admin/pengguna"].map((path) => (
              <Route key={path} path={path} element={<Auth key={pathname} />} />
            ))}
            {["/kalender", "/admin/kalender"].map((path) => (
              <Route key={path} path={path} element={<Calendar />} />
            ))}
            <Route path="*" element={<Community key={pathname} />} />
          </Routes>
        </Suspense>
      </main>
      <footer className="wrap row">
        <span>Exhilaration · X PPLG 3</span>
        <Link to="/profil">Profil kelas</Link>
        <a className="row" href={initial.profile.instagram_class}>
          <Icon n="instagram" />
          Instagram
        </a>
      </footer>
      <nav className="bottom">
        {mobile.map(([to, title, n]) => (
          <NavLink key={to} end to={to}>
            <Icon n={n} />
            {title}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
function App() {
  const [user, set] = useState<string>();
  useEffect(() => {
    const sub = db?.auth.onAuthStateChange((_, session) => {
      set(session?.user.id ?? "guest");
    });
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  const q = useQuery({
    queryKey: ["state", user],
    queryFn: readState,
    enabled: !db || !!user,
    refetchInterval: 60000,
    gcTime: 0,
  });
  if (q.isError)
    return (
      <div role="alert">
        Data kelas gagal dimuat.{" "}
        <button onClick={() => q.refetch()}>Coba lagi</button>
      </div>
    );
  if (!q.data) return <p role="status">Memuat data kelas…</p>;
  if (q.data.me?.must_change_password)
    return (
      <Suspense fallback={<p role="status">Memeriksa akun…</p>}>
        <FirstPassword />
      </Suspense>
    );
  return (
    <Data.Provider value={q.data}>
      <Layout />
    </Data.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
);
