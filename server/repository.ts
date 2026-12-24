import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { price, remaining, stayWindow, toMin, type Booking } from "../src/booking.ts";
import type { Hotel } from "../src/hotels.ts";

export class AppError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function listHotels(db: DatabaseSync): Hotel[] {
  const rooms = db.prepare("SELECT id, name, capacity, hourly, count FROM rooms WHERE hotel_id = ? ORDER BY hourly");
  return db.prepare("SELECT * FROM hotels ORDER BY id").all().map((h: any) => ({
    id: h.id, airport: h.airport, name: h.name, travelMin: h.travel_min, rating: h.rating,
    color: h.color, tags: JSON.parse(h.tags), text: h.text,
    rooms: rooms.all(h.id).map((r: any) => ({ ...r })),
  }));
}

const toBooking = (r: any): Booking => ({
  id: r.id, hotelId: r.hotel_id, roomId: r.room_id, guest: r.guest,
  start: r.start_min, end: r.end_min, price: r.price, cancelled: r.cancelled === 1,
});

export const bookingsBetween = (db: DatabaseSync, hotelId: string, from: number, to: number) =>
  db.prepare("SELECT * FROM bookings WHERE hotel_id = ? AND start_min < ? AND end_min > ? ORDER BY start_min")
    .all(hotelId, to, from).map(toBooking);

/** 指定した時間帯の、部屋ごとの空室数 */
export function availability(db: DatabaseSync, hotel: Hotel, start: number, end: number) {
  // 清掃時間の分だけ広めに取得する
  const near = bookingsBetween(db, hotel.id, start - 120, end + 120);
  return Object.fromEntries(hotel.rooms.map((r) => [r.id, remaining(r, hotel.id, near, start, end)]));
}

export type NewBooking = {
  hotelId: string; roomId: string; guest: string;
  arrival: string; departure: string; start: number; end: number;
};

export function createBooking(db: DatabaseSync, input: NewBooking): Booking {
  const hotel = listHotels(db).find((h) => h.id === input.hotelId);
  const room = hotel?.rooms.find((r) => r.id === input.roomId);
  if (!hotel || !room) throw new AppError(404, "ホテルまたは部屋が見つかりません");

  const guest = input.guest.trim();
  if (!guest) throw new AppError(400, "お名前を入力してください");

  // 画面から送られた値は信用せず、サーバーで計算し直す
  const { start, end } = input;
  const span = toMin(input.departure) - toMin(input.arrival);
  const w = span > 0 && span <= 72 * 60 ? stayWindow(input.arrival, input.departure, hotel.travelMin) : null;
  if (!w || start < w.start || end > w.end || end <= start || start % 30 || end % 30) {
    throw new AppError(400, "この時間帯は指定できません");
  }

  // 書き込みロックを先に取り、空室確認と登録の間に他の予約が入らないようにする
  db.exec("BEGIN IMMEDIATE");
  try {
    if (availability(db, hotel, start, end)[room.id] < 1) throw new AppError(409, "満室になりました");
    const booking: Booking = {
      id: randomBytes(5).toString("hex").toUpperCase(), hotelId: hotel.id, roomId: room.id,
      guest, start, end, price: price(room.hourly, start, end), cancelled: false,
    };
    db.prepare("INSERT INTO bookings VALUES (?,?,?,?,?,?,?,0)")
      .run(booking.id, hotel.id, room.id, guest, start, end, booking.price);
    db.exec("COMMIT");
    return booking;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export function cancelBooking(db: DatabaseSync, id: string) {
  const { changes } = db.prepare("UPDATE bookings SET cancelled = 1 WHERE id = ? AND cancelled = 0").run(id);
  if (!changes) throw new AppError(404, "予約が見つかりません");
}
