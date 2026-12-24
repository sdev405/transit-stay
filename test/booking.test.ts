import { test } from "node:test";
import assert from "node:assert/strict";
import { stayWindow, price, remaining, toMin, type Booking, type Room } from "../src/booking.ts";

const room: Room = { id: "r", name: "部屋", capacity: 2, hourly: 1000, count: 2 };
const book = (from: string, to: string, extra: Partial<Booking> = {}): Booking => ({
  id: from, hotelId: "h", roomId: "r", guest: "テスト", start: toMin(from), end: toMin(to),
  price: 0, cancelled: false, ...extra,
});
const left = (list: Booking[], from: string, to: string) => remaining(room, "h", list, toMin(from), toMin(to));

test("日付をまたぐ乗り継ぎの滞在時間帯", () => {
  const w = stayWindow("2027-01-10T22:00", "2027-01-11T09:00", 15);
  assert.deepEqual(w, { start: toMin("2027-01-10T23:30"), end: toMin("2027-01-11T06:00") });
});
test("乗り継ぎが短いと滞在できない", () => {
  assert.equal(stayWindow("2027-01-10T10:00", "2027-01-10T14:00", 15), null);
});
test("最低3時間ぶんを請求し、端数は切り上げる", () => {
  assert.equal(price(1000, 0, 60), 3000);
  assert.equal(price(1000, 0, 270), 5000);
});
test("清掃時間中は空室にならない", () => {
  const list = [book("2027-01-10T08:00", "2027-01-10T12:00")];
  assert.equal(left(list, "2027-01-10T12:30", "2027-01-10T15:00"), 1);
  assert.equal(left(list, "2027-01-10T13:00", "2027-01-10T15:00"), 2);
});
test("重ならない2件は同じ1室に入る", () => {
  const list = [book("2027-01-10T08:00", "2027-01-10T10:00"), book("2027-01-10T14:00", "2027-01-10T16:00")];
  assert.equal(left(list, "2027-01-10T09:00", "2027-01-10T15:00"), 1);
});
test("満室と、キャンセル分の除外", () => {
  const list = [book("2027-01-10T08:00", "2027-01-10T12:00"), book("2027-01-10T09:00", "2027-01-10T11:00")];
  assert.equal(left(list, "2027-01-10T10:00", "2027-01-10T13:00"), 0);
  list[1].cancelled = true;
  assert.equal(left(list, "2027-01-10T10:00", "2027-01-10T13:00"), 1);
});
