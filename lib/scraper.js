import * as cheerio from "cheerio";

/**
 * 方法1: サーバーサイドでAirbnbページを取得
 */
export async function scrapeAirbnbListing(url) {
  // URLの前後空白・改行を除去
  const cleanUrl = (url || "").trim();
  console.log("[scraper] Validating URL:", cleanUrl);

  if (!cleanUrl) {
    throw new Error("URLが空です");
  }

  // airbnbドメインチェック（airbnb.com, airbnb.jp, airbnb.co.jpなど全対応）
  if (!/airbnb/i.test(cleanUrl)) {
    throw new Error("有効なAirbnbリスティングURLを入力してください");
  }

  const roomIdMatch = cleanUrl.match(/rooms\/(\d+)/);
  if (!roomIdMatch) throw new Error("リスティングIDが見つかりません（URLに /rooms/数字 が必要です）");
  const roomId = roomIdMatch[1];
  const fetchUrl = `https://www.airbnb.jp/rooms/${roomId}`;

  console.log("[scraper] Fetching:", fetchUrl);

  const res = await fetch(fetchUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "Accept-Language": "ja,en-US;q=0.9,en;q=0.8",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    redirect: "follow",
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const html = await res.text();
  return parseHTML(html, roomId);
}

/**
 * 方法2: ブラウザから送られたHTMLを解析
 */
export function parseAirbnbHTML(html, airbnbUrl) {
  const roomIdMatch = airbnbUrl.match(/rooms\/(\d+)/);
  const roomId = roomIdMatch ? roomIdMatch[1] : "unknown";
  return parseHTML(html, roomId);
}

/**
 * 共通: HTMLからデータを抽出
 */
function parseHTML(html, roomId) {
  const $ = cheerio.load(html);

  const titleTag = $("title").text();
  const title = titleTag.split(" - ")[0]?.trim() || "Airbnb リスティング";
  const ogTitle = $('meta[property="og:title"]').attr("content") || title;
  const ogDescription = $('meta[property="og:description"]').attr("content") || "";
  const ogImage = $('meta[property="og:image"]').attr("content") || "";

  // 画像URL抽出
  const images = [];
  if (ogImage) images.push(upgradeRes(ogImage));

  $("script").each((_, el) => {
    const text = $(el).html() || "";
    const matches = text.match(/https:\/\/a0\.muscache\.com\/im\/pictures\/[^"'\s,}\\]+/g);
    if (matches) {
      matches.forEach((m) => {
        const cleaned = upgradeRes(m.replace(/\\u002F/g, "/"));
        if (!images.includes(cleaned) && images.length < 15) images.push(cleaned);
      });
    }
  });

  $("img").each((_, el) => {
    const src = $(el).attr("src") || "";
    if (src.includes("muscache.com") && images.length < 15) {
      const c = upgradeRes(src);
      if (!images.includes(c)) images.push(c);
    }
  });

  let description = ogDescription;
  let location = "";
  let rating = 0;
  let reviewCount = 0;
  let hostName = "";

  // JSON-LD
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).html() || "{}");
      if (data.description) description = description || data.description;
      if (data.name) hostName = hostName || data.name;
      if (data.aggregateRating) {
        rating = parseFloat(data.aggregateRating.ratingValue) || rating;
        reviewCount = parseInt(data.aggregateRating.reviewCount) || reviewCount;
      }
      if (data.address) {
        location = [data.address.addressLocality, data.address.addressRegion].filter(Boolean).join("、");
      }
    } catch (e) { /* ignore */ }
  });

  const bodyText = $("body").text();
  if (!rating) { const m = bodyText.match(/(\d\.\d{1,2})つ星/); if (m) rating = parseFloat(m[1]); }
  if (!reviewCount) { const m = bodyText.match(/レビュー(\d+)件|(\d+)件のレビュー/); if (m) reviewCount = parseInt(m[1] || m[2]); }
  if (!location) {
    const m = titleTag.match(/-\s*(.+?)[,、]\s*(.+?)\s*-\s*Airbnb/);
    if (m) location = `${m[1]}、${m[2]}`;
  }

  return {
    roomId,
    title: ogTitle || title,
    description,
    images: [...new Set(images)],
    location,
    rating,
    reviewCount,
    hostName,
    airbnbUrl: `https://www.airbnb.jp/rooms/${roomId}`,
  };
}

function upgradeRes(url) {
  return url.replace(/\?im_w=\d+/, "?im_w=1200");
}
