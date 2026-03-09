import { neon } from "@netlify/neon";

export default async (req) => {
  const sql = neon();

  // Ensure the table exists
  await sql`
    CREATE TABLE IF NOT EXISTS app_data (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `;

  const url = new URL(req.url);
  const key = url.searchParams.get("key");

  if (!key) {
    return new Response(JSON.stringify({ error: "Missing key parameter" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rows = await sql`SELECT value FROM app_data WHERE key = ${key}`;

  if (rows.length === 0) {
    return new Response(JSON.stringify({ value: null }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ value: rows[0].value }), {
    headers: { "Content-Type": "application/json" },
  });
};

export const config = {
  path: "/api/get-data",
};
