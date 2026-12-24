import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import Fastify, { type FastifyRequest } from "fastify";
import { toMin } from "../src/booking.ts";
import {
  AppError, availability, bookingsBetween, cancelBooking, createBooking, listHotels, type NewBooking,
} from "./repository.ts";

const SESSION_MS = 8 * 3600_000;
const hash = (s: string) => createHash("sha256").update(s).digest();
const str = (maxLength: number) => ({ type: "string", minLength: 1, maxLength });
const int = { type: "integer" };
const object = (properties: Record<string, object>) =>
  ({ type: "object", required: Object.keys(properties), additionalProperties: false, properties });

export function buildApp(db: DatabaseSync, adminPassword: string) {
  const app = Fastify({ bodyLimit: 10_000 });
  const sessions = new Map<string, number>(); // トークン -> 期限
  let failures: number[] = [];

  app.setErrorHandler((err: any, _req, reply) => {
    const status = err instanceof AppError ? err.status : err.statusCode ?? 500;
    if (status >= 500) console.error(err);
    const message = err instanceof AppError ? err.message
      : status < 500 ? "入力内容を確認してください" : "サーバーでエラーが発生しました";
    reply.code(status).send({ message });
  });

  const requireAdmin = async (req: FastifyRequest) => {
    const token = req.headers.authorization?.replace(/^Bearer /, "") ?? "";
    if ((sessions.get(token) ?? 0) < Date.now()) throw new AppError(401, "ログインしてください");
  };

  app.get("/api/hotels", async () => listHotels(db));

  app.get<{ Params: { id: string }; Querystring: { start: number; end: number } }>(
    "/api/hotels/:id/availability",
    { schema: { querystring: object({ start: int, end: int }) } },
    async (req) => {
      const hotel = listHotels(db).find((h) => h.id === req.params.id);
      if (!hotel) throw new AppError(404, "ホテルが見つかりません");
      return availability(db, hotel, req.query.start, req.query.end);
    },
  );

  app.post<{ Body: NewBooking }>("/api/bookings", {
    schema: {
      body: object({
        hotelId: str(20), roomId: str(20), guest: str(40),
        arrival: str(16), departure: str(16), start: int, end: int,
      }),
    },
  }, async (req, reply) => reply.code(201).send(createBooking(db, req.body)));

  app.post<{ Body: { password: string } }>(
    "/api/admin/login",
    { schema: { body: object({ password: str(100) }) } },
    async (req) => {
      failures = failures.filter((t) => t > Date.now() - 60_000);
      if (failures.length >= 5) throw new AppError(429, "1分ほど待ってからやり直してください");
      if (!timingSafeEqual(hash(req.body.password), hash(adminPassword))) {
        failures.push(Date.now());
        throw new AppError(401, "パスワードが違います");
      }
      const token = randomBytes(32).toString("hex");
      sessions.set(token, Date.now() + SESSION_MS);
      return { token };
    },
  );

  app.get<{ Querystring: { hotelId: string; date: string } }>(
    "/api/admin/bookings",
    {
      preHandler: requireAdmin,
      schema: { querystring: object({ hotelId: str(20), date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" } }) },
    },
    async (req) => {
      const day = toMin(`${req.query.date}T00:00`);
      return bookingsBetween(db, req.query.hotelId, day, day + 1440).filter((b) => !b.cancelled);
    },
  );

  app.post<{ Params: { id: string } }>(
    "/api/admin/bookings/:id/cancel",
    { preHandler: requireAdmin },
    async (req) => {
      cancelBooking(db, req.params.id);
      return { ok: true };
    },
  );

  return app;
}
