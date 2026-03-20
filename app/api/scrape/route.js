import { scrapeAirbnbListing, parseAirbnbHTML } from "@/lib/scraper";

export async function POST(request) {
  try {
    const body = await request.json();
    console.log("[api] Received request, url:", body.url ? body.url.substring(0, 80) : "none", "html:", body.html ? "yes" : "no");

    // 方法2: ブラウザから送られたHTMLを解析
    if (body.html && body.url) {
      console.log("[api] Parsing browser HTML for:", body.url);
      const data = parseAirbnbHTML(body.html, body.url);
      return Response.json(data);
    }

    // 方法1: サーバーサイドでAirbnbを取得
    if (body.url) {
      console.log("[api] Server-side fetch for:", body.url);
      const data = await scrapeAirbnbListing(body.url);
      return Response.json(data);
    }

    return Response.json({ error: "URLが必要です" }, { status: 400 });
  } catch (error) {
    console.error("[api] Scrape error:", error.message);
    // サーバー取得失敗 → フロントにフォールバックを指示（200で返してフロントのフォールバック処理に任せる）
    return Response.json(
      { error: error.message, fallback: true },
      { status: 200 }
    );
  }
}
