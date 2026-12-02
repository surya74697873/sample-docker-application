const express = require("express");
const { Pool } = require("pg");
const { createClient } = require("redis");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const redis = createClient({ url: process.env.REDIS_URL });

async function init() {
  await redis.connect();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL
    );
  `);
}

app.get("/health", async (_req, res) => {
  await pool.query("SELECT 1");
  res.json({ status: "ok" });
});

app.post("/notes", async (req, res) => {
  const { title, body } = req.body;
  const result = await pool.query(
    "INSERT INTO notes (title, body) VALUES ($1, $2) RETURNING *",
    [title, body]
  );
  await redis.del("notes:all");
  res.status(201).json(result.rows[0]);
});

app.get("/notes", async (_req, res) => {
  const cached = await redis.get("notes:all");
  if (cached) {
    return res.json({ source: "redis", data: JSON.parse(cached) });
  }
  const result = await pool.query("SELECT * FROM notes ORDER BY id DESC");
  await redis.set("notes:all", JSON.stringify(result.rows), { EX: 30 });
  res.json({ source: "postgres", data: result.rows });
});

init()
  .then(() => app.listen(PORT, () => console.log(`API running on :${PORT}`)))
  .catch((err) => {
    console.error("Startup failed:", err);
    process.exit(1);
  });