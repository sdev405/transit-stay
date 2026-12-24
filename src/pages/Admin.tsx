import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError, api } from "../api.ts";
import { CLEANING_MIN, label, toMin, type Booking } from "../booking.ts";
import { tomorrow, yen } from "../format.ts";
import type { Hotel } from "../hotels.ts";

const KEY = "transit-stay-token";

export default function Admin({ hotels }: { hotels: Hotel[] }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(KEY) ?? "");
  const [password, setPassword] = useState("");
  const [hotelId, setHotelId] = useState(hotels[0].id);
  const [date, setDate] = useState(tomorrow);
  const [list, setList] = useState<Booking[]>([]);
  const [error, setError] = useState("");

  const logout = () => { sessionStorage.removeItem(KEY); setToken(""); setList([]); };
  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.status === 401) logout();
    setError((e as Error).message);
  };
  const reload = useCallback(() => {
    if (!token || !date) return;
    api<Booking[]>(`/api/admin/bookings?hotelId=${hotelId}&date=${date}`, undefined, token)
      .then((r) => { setList(r); setError(""); })
      .catch(fail);
  }, [token, hotelId, date]);
  useEffect(reload, [reload]);

  const login = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const r = await api<{ token: string }>("/api/admin/login", { password });
      sessionStorage.setItem(KEY, r.token);
      setToken(r.token);
      setPassword("");
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!token) {
    return (
      <form className="panel" onSubmit={login}>
        <h2>管理者ログイン</h2>
        <div className="search">
          <label>パスワード
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
        </div>
        {error && <p className="warn">{error}</p>}
        <button className="btn">ログイン</button>
      </form>
    );
  }

  const hotel = hotels.find((h) => h.id === hotelId)!;
  const dayStart = date ? toMin(`${date}T00:00`) : 0;
  const pct = (min: number) => (Math.min(1440, Math.max(0, min - dayStart)) / 1440) * 100;
  const cancel = async (b: Booking) => {
    if (!confirm(`予約 ${b.id} をキャンセルしますか？`)) return;
    try {
      await api(`/api/admin/bookings/${b.id}/cancel`, {}, token);
      reload();
    } catch (e) {
      fail(e);
    }
  };

  return (
    <>
      <div className="bar"><h2>時間帯の予約管理</h2><button onClick={logout}>ログアウト</button></div>
      <div className="search">
        <label>ホテル
          <select value={hotelId} onChange={(e) => setHotelId(e.target.value)}>
            {hotels.map((h) => <option key={h.id} value={h.id}>{h.name}（{h.airport}）</option>)}
          </select>
        </label>
        <label>日付<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      {error && <p className="warn">{error}</p>}
      <div className="panel">
        {hotel.rooms.map((r) => {
          const own = list.filter((b) => b.roomId === r.id);
          return (
            <div key={r.id}>
              <p>{r.name}（全{r.count}室）</p>
              {own.map((b) => (
                <div className="line" key={b.id}>
                  <span className="clean" style={{ left: `${pct(b.end)}%`, width: `${pct(b.end + CLEANING_MIN) - pct(b.end)}%` }} />
                  <span className="busy" style={{ left: `${pct(b.start)}%`, width: `${pct(b.end) - pct(b.start)}%` }} title={b.guest} />
                </div>
              ))}
              {!own.length && <div className="line" />}
            </div>
          );
        })}
        <div className="hours">{[0, 6, 12, 18, 24].map((h) => <span key={h}>{h}時</span>)}</div>
        <p><small>濃い色が滞在、薄い色が清掃時間です。</small></p>
      </div>
      {!list.length && <p>この日の予約はありません。</p>}
      {list.map((b) => (
        <div className="row" key={b.id}>
          <span>{b.id}／{b.guest}／{hotel.rooms.find((r) => r.id === b.roomId)?.name}<br />
            {label(b.start)} 〜 {label(b.end)}／{yen(b.price)}</span>
          <button onClick={() => cancel(b)}>キャンセル</button>
        </div>
      ))}
    </>
  );
}
