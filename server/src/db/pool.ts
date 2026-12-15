import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

export const pool = new Pool({
  connectionString,
});

// Пул слухає помилки лише вільних з'єднань. З'єднанню, взятому через pool.connect(),
// потрібен власний слухач, інакше обрив зв'язку з БД завершить весь процес.
pool.on("connect", (client) => {
  client.on("error", (error) => {
    console.error("PostgreSQL connection lost:", error.message);
  });
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL error:", error);
});