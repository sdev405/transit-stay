// 予約の計算ロジック。画面に依存しないので単体でテストできる。
// 時刻はすべて「空港の現地時刻」を分に直した数値で扱う。
export type Room = { id: string; name: string; capacity: number; hourly: number; count: number };
export type Booking = {
  id: string; hotelId: string; roomId: string; guest: string;
  start: number; end: number; price: number; cancelled: boolean;
};

export const MIN_HOURS = 3;
export const CLEANING_MIN = 60;
const IMMIGRATION_MIN = 60; // 到着から空港を出るまで
const PREFLIGHT_MIN = 150; // 出発の何分前に空港へ着くか

export const toMin = (local: string) => Date.parse(local + "Z") / 60000;
export const fromMin = (min: number) => new Date(min * 60000).toISOString().slice(0, 16);
export const label = (min: number) => fromMin(min).slice(5).replace("-", "/").replace("T", " ");

/** 乗り継ぎ便の時刻から、ホテルに滞在できる時間帯を求める（30分単位） */
export function stayWindow(arrival: string, departure: string, travelMin: number) {
  const start = Math.ceil((toMin(arrival) + IMMIGRATION_MIN + travelMin) / 30) * 30;
  const end = Math.floor((toMin(departure) - PREFLIGHT_MIN - travelMin) / 30) * 30;
  return end - start >= 60 ? { start, end } : null;
}

export const price = (hourly: number, start: number, end: number) =>
  hourly * Math.max(MIN_HOURS, Math.ceil((end - start) / 60));

/** 指定時間帯の空室数。清掃時間をはさんで、同時に使われる部屋数の最大を引く */
export function remaining(room: Room, hotelId: string, bookings: Booking[], start: number, end: number) {
  const until = end + CLEANING_MIN;
  const hits = bookings.filter(
    (b) => !b.cancelled && b.hotelId === hotelId && b.roomId === room.id &&
      b.start < until && b.end + CLEANING_MIN > start,
  );
  const points = [start, ...hits.map((b) => b.start).filter((s) => s > start && s < until)];
  const peak = Math.max(0, ...points.map((t) => hits.filter((b) => b.start <= t && t < b.end + CLEANING_MIN).length));
  return Math.max(0, room.count - peak);
}
