import { useEffect, useState } from "react";
import { api } from "../api.ts";
import { label, price, stayWindow, toMin } from "../booking.ts";
import { yen, type Search } from "../format.ts";
import { airports, type Hotel } from "../hotels.ts";

export default function Home({ hotels, search, setSearch }: {
  hotels: Hotel[]; search: Search; setSearch: (s: Search) => void;
}) {
  const [sort, setSort] = useState<"price" | "rating">("price");
  const [open, setOpen] = useState<Record<string, Record<string, number>>>({});
  const set = (k: keyof Search, v: string) => setSearch({ ...search, [k]: v });
  const span = toMin(search.departure) - toMin(search.arrival);
  const valid = span > 0 && span <= 72 * 60;
  const list = hotels.filter((h) => h.airport === search.airport).map((h) => ({
    h, w: valid ? stayWindow(search.arrival, search.departure, h.travelMin) : null,
  }));

  useEffect(() => {
    let stale = false;
    setOpen({});
    Promise.all(list.filter((x) => x.w).map(async ({ h, w }) =>
      [h.id, await api<Record<string, number>>(`/api/hotels/${h.id}/availability?start=${w!.start}&end=${w!.end}`)] as const,
    )).then((r) => { if (!stale) setOpen(Object.fromEntries(r)); }).catch(() => {});
    return () => { stale = true; };
  }, [search.airport, search.arrival, search.departure]);

  const results = list.map(({ h, w }) => {
    const rooms = w && open[h.id] ? h.rooms.filter((r) => open[h.id][r.id] > 0) : [];
    const from = rooms.length ? Math.min(...rooms.map((r) => price(r.hourly, w!.start, w!.end))) : null;
    return { h, w, from };
  }).sort((a, b) => sort === "rating" ? b.h.rating - a.h.rating : (a.from ?? Infinity) - (b.from ?? Infinity));

  return (
    <>
      <section className="hero">
        <h1>乗り継ぎの空き時間を、休む時間に</h1>
        <p>到着と出発の時刻を入れると、使える時間帯と料金がわかります</p>
        <form className="search" onSubmit={(e) => e.preventDefault()}>
          <label>乗り継ぎ空港
            <select value={search.airport} onChange={(e) => set("airport", e.target.value)}>
              {Object.entries(airports).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
          </label>
          <label>到着（現地時刻）
            <input type="datetime-local" value={search.arrival} onChange={(e) => set("arrival", e.target.value)} />
          </label>
          <label>次の便の出発（現地時刻）
            <input type="datetime-local" value={search.departure} onChange={(e) => set("departure", e.target.value)} />
          </label>
        </form>
      </section>
      <div className="bar">
        <h2>{airports[search.airport]}のホテル</h2>
        <select aria-label="並び順" value={sort} onChange={(e) => setSort(e.target.value as "price" | "rating")}>
          <option value="price">料金が安い順</option>
          <option value="rating">評価が高い順</option>
        </select>
      </div>
      {!valid && <p className="warn">出発は、到着より後で72時間以内の時刻を入力してください。</p>}
      {results.map(({ h, w, from }) => (
        <article className="card" key={h.id}>
          <div className="ph" style={{ background: h.color }}>写真（仮）</div>
          <div>
            <h3>{h.name} <small>★{h.rating}</small></h3>
            <p>{h.text}</p>
            <p>{h.tags.map((t) => <span className="tag" key={t}>{t}</span>)}
              <span className="tag">{h.travelMin ? `空港から${h.travelMin}分` : "空港内"}</span></p>
            {w && <p className="time">滞在できる時間帯：{label(w.start)} 〜 {label(w.end)}</p>}
          </div>
          <div className="side">
            {from !== null ? (
              <><strong>{yen(from)}〜</strong><a className="btn" href={`#hotel/${h.id}`}>部屋を選ぶ</a></>
            ) : <span className="warn">{!w ? "時間が足りません" : open[h.id] ? "満室です" : "確認中…"}</span>}
          </div>
        </article>
      ))}
    </>
  );
}
