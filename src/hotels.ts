import type { Room } from "./booking.ts";

// すべて架空のホテル。本番ではAPIやCMSから取得する想定。
export type Hotel = {
  id: string; airport: string; name: string; travelMin: number; rating: number;
  color: string; tags: string[]; text: string; rooms: Room[];
};

export const airports: Record<string, string> = {
  SIN: "シンガポール（チャンギ）", BKK: "バンコク（スワンナプーム）",
  ICN: "ソウル（仁川）", DXB: "ドバイ",
};

const rooms = (nap: number, twin: number): Room[] => [
  { id: "nap", name: "仮眠シングル", capacity: 1, hourly: nap, count: 2 },
  { id: "twin", name: "ツインルーム", capacity: 2, hourly: twin, count: 3 },
];
const hotel = (
  id: string, airport: string, name: string, travelMin: number, rating: number,
  color: string, tags: string[], text: string, r: Room[],
): Hotel => ({ id, airport, name, travelMin, rating, color, tags, text, rooms: r });

export const hotels: Hotel[] = [
  hotel("sin1", "SIN", "オーキッド・レイオーバー", 0, 4.5, "#3d7d6b", ["ターミナル直結", "シャワー"], "乗り継ぎエリアのすぐそばで仮眠できます。", rooms(1600, 2400)),
  hotel("sin2", "SIN", "ハーバーライト・イン", 20, 4.1, "#356b96", ["送迎あり", "朝食"], "手頃な料金の空港近くの宿です。", rooms(900, 1500)),
  hotel("bkk1", "BKK", "ロータス・トランジット", 10, 4.3, "#a5604a", ["送迎あり", "シャワー"], "深夜到着でも受け付けます。", rooms(800, 1300)),
  hotel("icn1", "ICN", "ハヌル・ナップホテル", 0, 4.4, "#6a5a94", ["ターミナル直結", "防音"], "静かな個室で体を休められます。", rooms(1300, 2000)),
  hotel("dxb1", "DXB", "デューン・スリープラウンジ", 0, 4.6, "#b0853c", ["ターミナル直結", "シャワー"], "長い乗り継ぎ向けの仮眠施設です。", rooms(2200, 3300)),
];
