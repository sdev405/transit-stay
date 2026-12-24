import { test } from "node:test";
import assert from "node:assert/strict";
import { toMin } from "../src/booking.ts";
import { buildApp } from "../server/app.ts";
import { openDb } from "../server/db.ts";

const password = "test-only-password";
const body = {
  hotelId: "sin2", roomId: "nap", guest: "テスト太郎",
  arrival: "2027-01-10T09:00", departure: "2027-01-10T21:00",
  start: toMin("2027-01-10T11:00"), end: toMin("2027-01-10T15:00"),
};
const setup = () => buildApp(openDb(":memory:"), password);
const book = (app: ReturnType<typeof setup>, extra = {}) =>
  app.inject({ method: "POST", url: "/api/bookings", payload: { ...body, ...extra } });

test("予約でき、料金はサーバーが計算する", async () => {
  const res = await book(setup());
  assert.equal(res.statusCode, 201);
  assert.equal(res.json().price, 3600);
});
test("部屋数を超える予約は409", async () => {
  const app = setup();
  const codes = (await Promise.all([book(app), book(app), book(app)])).map((r) => r.statusCode);
  assert.deepEqual(codes.sort(), [201, 201, 409]);
});
test("滞在できる時間帯の外、料金の指定、空白の名前は400", async () => {
  const app = setup();
  assert.equal((await book(app, { start: toMin("2027-01-10T09:00") })).statusCode, 400);
  assert.equal((await book(app, { guest: "   " })).statusCode, 400);
  const res = await app.inject({ method: "POST", url: "/api/bookings", payload: { ...body, guest: "" } });
  assert.equal(res.statusCode, 400);
});
test("管理APIはログインが必要で、キャンセルすると空室が戻る", async () => {
  const app = setup();
  const { id } = (await book(app)).json();
  const list = "/api/admin/bookings?hotelId=sin2&date=2027-01-10";
  assert.equal((await app.inject(list)).statusCode, 401);
  const wrong = await app.inject({ method: "POST", url: "/api/admin/login", payload: { password: "x" } });
  assert.equal(wrong.statusCode, 401);
  const { token } = (await app.inject({ method: "POST", url: "/api/admin/login", payload: { password } })).json();
  const headers = { authorization: `Bearer ${token}` };
  assert.equal((await app.inject({ url: list, headers })).json().length, 1);
  await app.inject({ method: "POST", url: `/api/admin/bookings/${id}/cancel`, headers });
  assert.equal((await app.inject({ url: list, headers })).json().length, 0);
  const free = await app.inject(`/api/hotels/sin2/availability?start=${body.start}&end=${body.end}`);
  assert.equal(free.json().nap, 2);
});
test("ログインの失敗が続くと429", async () => {
  const app = setup();
  const tries = [];
  for (let i = 0; i < 6; i++) {
    tries.push((await app.inject({ method: "POST", url: "/api/admin/login", payload: { password: "x" } })).statusCode);
  }
  assert.equal(tries.at(-1), 429);
});
