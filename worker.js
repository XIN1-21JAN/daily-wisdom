// Workers 入口：/api 走数据库，其余请求交给静态网页文件
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json",
};

async function handleApi(request, env) {
  const db = env.DB;
  const method = request.method;

  if (method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (!db) {
    return new Response(JSON.stringify({ error: "数据库未绑定 (env.DB 为空)" }), {
      status: 500,
      headers: corsHeaders,
    });
  }

  try {
    if (method === "GET") {
      const { results } = await db
        .prepare("SELECT * FROM favorites ORDER BY created_at DESC")
        .all();
      return new Response(JSON.stringify(results), { headers: corsHeaders });
    }

    if (method === "POST") {
      const body = await request.json();
      if (body.action === "add") {
        await db
          .prepare("INSERT OR IGNORE INTO favorites (id, quote_text) VALUES (?, ?)")
          .bind(body.id, body.text)
          .run();
      } else if (body.action === "remove") {
        await db.prepare("DELETE FROM favorites WHERE id = ?").bind(body.id).run();
      }
      return new Response(JSON.stringify({ success: true }), { headers: corsHeaders });
    }

    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: corsHeaders,
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: corsHeaders,
    });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api") {
      return handleApi(request, env);
    }
    // 静态文件：补上 UTF-8 编码声明，避免中文显示乱码
    const res = await env.ASSETS.fetch(request);
    const ct = res.headers.get("Content-Type") || "";
    const isText = /^text\//i.test(ct) || /javascript|json/i.test(ct);
    if (isText && !/charset/i.test(ct)) {
      const headers = new Headers(res.headers);
      headers.set("Content-Type", ct + "; charset=utf-8");
      return new Response(res.body, { status: res.status, headers });
    }
    return res;
  },
};
