import { useEffect, useState } from "react";
import { api } from "./api.ts";
import { tomorrow, type Search } from "./format.ts";
import type { Hotel } from "./hotels.ts";
import Admin from "./pages/Admin.tsx";
import Detail from "./pages/Detail.tsx";
import Home from "./pages/Home.tsx";

export default function App() {
  const [page, setPage] = useState(location.hash.slice(1));
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [error, setError] = useState("");
  const [search, setSearch] = useState<Search>(() => ({
    airport: "SIN", arrival: `${tomorrow()}T09:00`, departure: `${tomorrow()}T21:00`,
  }));
  useEffect(() => {
    const on = () => { setPage(location.hash.slice(1)); scrollTo(0, 0); };
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  useEffect(() => {
    api<Hotel[]>("/api/hotels").then(setHotels).catch(() => setError("サーバーに接続できません。"));
  }, []);
  const hotel = hotels.find((h) => page === `hotel/${h.id}`);

  return (
    <>
      <div className="note">ポートフォリオ用のデモです。ホテル・料金は架空で、支払いはできません。</div>
      <header>
        <a className="logo" href="#">のりつぎステイ</a>
        <nav><a href="#">ホテルを探す</a><a href="#admin">予約管理</a></nav>
      </header>
      <main>
        {error ? <p className="warn">{error}</p>
          : !hotels.length ? <p>読み込み中…</p>
          : page === "admin" ? <Admin hotels={hotels} />
          : hotel ? <Detail key={hotel.id} hotel={hotel} search={search} />
          : <Home hotels={hotels} search={search} setSearch={setSearch} />}
      </main>
    </>
  );
}
