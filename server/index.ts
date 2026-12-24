import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import fastifyStatic from "@fastify/static";
import { buildApp } from "./app.ts";
import { openDb } from "./db.ts";

const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(path("data"), { recursive: true });

// 環境変数がなければ、初回起動時にランダムな管理者パスワードを作ってファイルに保存する
function adminPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  const file = path("data/admin-password.txt");
  if (!existsSync(file)) writeFileSync(file, randomBytes(12).toString("base64url"));
  console.log("管理者パスワードは data/admin-password.txt にあります");
  return readFileSync(file, "utf8").trim();
}

const app = buildApp(openDb(path("data/transit-stay.db")), adminPassword());
if (existsSync(path("dist"))) app.register(fastifyStatic, { root: path("dist") });
const port = Number(process.env.PORT ?? 3001);
await app.listen({ port, host: "127.0.0.1" });
console.log(`http://localhost:${port}`);
