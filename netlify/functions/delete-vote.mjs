import { neon } from "@netlify/neon";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const sql = neon();

  // Ensure the votes table exists
  await sql`
    CREATE TABLE IF NOT EXISTS votes (
      voter_name TEXT PRIMARY KEY,
      votes JSONB NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `;

  const body = await req.json();
  const { voter } = body;

  if (!voter) {
    return new Response(JSON.stringify({ error: "Missing voter" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  await sql`DELETE FROM votes WHERE voter_name = ${voter}`;

  return new Response(JSON.stringify({ success: true }), {
    headers: { "Content-Type": "application/json" },
  });
};

export const config = {
  path: "/api/delete-vote",
};
