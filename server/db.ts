import { DatabaseSync } from "node:sqlite";
import { hotels } from "../src/hotels.ts";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS hotels (
  id TEXT PRIMARY KEY, airport TEXT NOT NULL, name TEXT NOT NULL, travel_min INTEGER NOT NULL,
  rating REAL NOT NULL, color TEXT NOT NULL, tags TEXT NOT NULL, text TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rooms (
  hotel_id TEXT NOT NULL REFERENCES hotels(id), id TEXT NOT NULL, name TEXT NOT NULL,
  capacity INTEGER NOT NULL, hourly INTEGER NOT NULL, count INTEGER NOT NULL,
  PRIMARY KEY (hotel_id, id)
);
CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY, hotel_id TEXT NOT NULL, room_id TEXT NOT NULL, guest TEXT NOT NULL,
  start_min INTEGER NOT NULL, end_min INTEGER NOT NULL CHECK (end_min > start_min),
  price INTEGER NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (hotel_id, room_id) REFERENCES rooms(hotel_id, id)
);
CREATE INDEX IF NOT EXISTS bookings_room_time ON bookings (hotel_id, room_id, start_min);
`;

export function openDb(path: string) {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;");
  db.exec(SCHEMA);
  // 初回だけ、架空のホテルを登録する
  const addHotel = db.prepare("INSERT OR IGNORE INTO hotels VALUES (?,?,?,?,?,?,?,?)");
  const addRoom = db.prepare("INSERT OR IGNORE INTO rooms VALUES (?,?,?,?,?,?)");
  for (const h of hotels) {
    addHotel.run(h.id, h.airport, h.name, h.travelMin, h.rating, h.color, JSON.stringify(h.tags), h.text);
    for (const r of h.rooms) addRoom.run(h.id, r.id, r.name, r.capacity, r.hourly, r.count);
  }
  return db;
}
