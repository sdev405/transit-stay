import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api.ts";
import { MIN_HOURS, label, price, stayWindow, type Booking } from "../booking.ts";
import { yen, type Search } from "../format.ts";
import type { Hotel } from "../hotels.ts";

export default function Detail({ hotel, search }: { hotel: Hotel; search: Search }) {
  const w = stayWindow(search.arrival, search.departure, hotel.travelMin);
  const [from, setFrom] = useState(w?.start ?? 0);
  const [to, setTo] = useState(w?.end ?? 0);
  const [roomId, setRoomId] = useState("");
  const [guest, setGuest] = useState("");
  const [open, setOpen] = useState<Record<string, number>>({});
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Booking | null>(null);

  useEffect(() => {
    let stale = false;
    setOpen({});
    api<Record<string, number>>(`/api/hotels/${hotel.id}/availability?start=${from}&end=${to}`)
      .then((r) => { if (!stale) setOpen(r); })
      .catch((e) => { if (!stale) setError(e.message); });
    return () => { stale = true; };
  }, [hotel.id, from, to, version]);

  if (done) {
    return (
      <div className="panel">
        <h2>予約を受け付けました（デモ）</h2>
        <p>予約番号：{done.id}</p>
        <p>{hotel.name}／{label(done.start)} 〜 {label(done.end)}／{yen(done.price)}</p>
        <a className="btn" href="#">検索に戻る</a>
      </div>
    );
  }
  if (!w) return <p className="warn">この乗り継ぎ時間では利用できません。<a href="#">検索に戻る</a></p>;

  const slots: number[] = [];
  for (let t = w.start; t <= w.end; t += 30) slots.push(t);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      setDone(await api<Booking>("/api/bookings", {
        hotelId: hotel.id, roomId, guest, arrival: search.arrival, departure: search.departure, start: from, end: to,
      }));
    } catch (err) {
      setError((err as Error).message);
      setVersion((v) => v + 1); // 空室を取り直す
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <p><a href="#">← 一覧に戻る</a></p>
      <h2>{hotel.name}</h2>
      <p>{hotel.text}</p>
      <form className="panel" onSubmit={submit}>
        <h3>1. 時間帯を選ぶ</h3>
        <div className="search">
          <label>チェックイン
            <select value={from} onChange={(e) => {
              const v = Number(e.target.value);
              setFrom(v);
              if (to <= v) setTo(w.end);
            }}>
              {slots.slice(0, -1).map((t) => <option key={t} value={t}>{label(t)}</option>)}
            </select>
          </label>
          <label>チェックアウト
            <select value={to} onChange={(e) => setTo(Number(e.target.value))}>
              {slots.filter((t) => t > from).map((t) => <option key={t} value={t}>{label(t)}</option>)}
            </select>
          </label>
        </div>
        <h3>2. 部屋を選ぶ</h3>
        {hotel.rooms.map((r) => (
          <label className="room" key={r.id}>
            <input type="radio" name="room" checked={roomId === r.id} disabled={!open[r.id]} onChange={() => setRoomId(r.id)} />
            <span>{r.name}（{r.capacity}名まで）
              <small>{open[r.id] === undefined ? "確認中…" : open[r.id] ? `残り${open[r.id]}室` : "満室"}・1時間{yen(r.hourly)}</small></span>
            <strong>{yen(price(r.hourly, from, to))}</strong>
          </label>
        ))}
        <h3>3. お名前（架空の名前で試してください）</h3>
        <input value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="例：テスト太郎" maxLength={40} required />
        <p><small>料金は最低{MIN_HOURS}時間分からです。入国が必要な場合は、ビザなどの条件をご確認ください。</small></p>
        {error && <p className="warn">{error}</p>}
        <button className="btn" disabled={sending || !open[roomId]}>予約を確定する</button>
      </form>
    </>
  );
}
