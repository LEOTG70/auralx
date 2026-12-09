import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  boolean,
} from "drizzle-orm/pg-core";

export const tracks = pgTable("tracks", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  key: text("key").notNull().unique(),
  groupId: text("group_id").notNull(),
  title: text("title").notNull(),
  artist: text("artist").notNull(),
  album: text("album").notNull(),
  cover: text("cover").notNull(),
  seconds: integer("seconds").notNull(),
  language: text("language").notNull(),
  mood: text("mood").notNull(),
  scale: text("scale").notNull(),
  root: integer("root").notNull(),
  bpm: integer("bpm").notNull(),
  year: integer("year").notNull(),
});

export const userState = pgTable("user_state", {
  deviceId: text("device_id").primaryKey(),
  languages: jsonb("languages").$type<string[]>().notNull().default([]),
  likes: jsonb("likes").$type<string[]>().notNull().default([]),
  dislikes: jsonb("dislikes").$type<string[]>().notNull().default([]),
  recent: jsonb("recent").$type<{ key: string; at: number }[]>().notNull().default([]),
  queue: jsonb("queue").$type<string[]>().notNull().default([]),
  position: integer("position").notNull().default(0),
  volume: integer("volume").notNull().default(72),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const jamRooms = pgTable("jam_rooms", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  hostDevice: text("host_device").notNull(),
  trackKey: text("track_key").notNull(),
  position: integer("position").notNull().default(0),
  playing: boolean("playing").notNull().default(true),
  listeners: integer("listeners").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type TrackRow = typeof tracks.$inferSelect;
export type UserStateRow = typeof userState.$inferSelect;
export type JamRoomRow = typeof jamRooms.$inferSelect;
