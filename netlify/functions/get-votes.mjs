import { neon } from "@netlify/neon";

export default async (req) => {
  const sql = neon();

  // Ensure the votes table exists
  await sql`
    CREATE TABLE IF NOT EXISTS votes (
      voter_name TEXT PRIMARY KEY,
      votes JSONB NOT NULL,
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `;

  const url = new URL(req.url);
  const voter = url.searchParams.get("voter");

  if (voter) {
    // Return a single voter's votes
    const rows = await sql`SELECT votes FROM votes WHERE voter_name = ${voter}`;
    return new Response(JSON.stringify({ votes: rows.length ? rows[0].votes : null }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  // Return all voters' votes
  const rows = await sql`SELECT voter_name, votes FROM votes ORDER BY voter_name`;
  const allVotes = {};
  for (const row of rows) {
    allVotes[row.voter_name] = row.votes;
  }

  return new Response(JSON.stringify({ allVotes }), {
    headers: { "Content-Type": "application/json" },
  });
};

export const config = {
  path: "/api/get-votes",
};
