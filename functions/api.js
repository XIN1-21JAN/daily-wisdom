export async function onRequest(context) {
  const { request, env } = context;
  const db = env.DB;
  const method = request.method;

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  if (method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // GET：获取所有收藏
  if (method === "GET") {
    const { results } = await db.prepare("SELECT * FROM favorites ORDER BY created_at DESC").all();
    return new Response(JSON.stringify(results), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // POST：只处理添加
  if (method === "POST") {
    const body = await request.json();
    if (body.action === "add") {
      await db.prepare("INSERT OR IGNORE INTO favorites (id, quote_text) VALUES (?, ?)")
        .bind(body.id, body.text)
        .run();
    }
    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  return new Response("Method not allowed", { status: 405, headers: corsHeaders });
}
