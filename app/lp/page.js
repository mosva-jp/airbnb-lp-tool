"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  Star, MapPin, Users, Home, Wifi, Wind, Bath, Shirt,
  ChevronDown, ChevronUp, ExternalLink, UtensilsCrossed,
  Shield, Clock, ArrowRight, Globe, X, ChevronLeft, ChevronRight,
  Heart, Share2, Camera,
} from "lucide-react";
import { T, LANGS } from "@/lib/translations";

// ===== カラーテーマ =====
const C = {
  primary: "#1a1a2e", accent: "#e94560", accentLight: "#ff6b81",
  bg: "#ffffff", bgSoft: "#f8f9fa", bgWarm: "#fef9f5", bgDark: "#0f0f1a",
  text: "#2d3436", textLight: "#636e72", gold: "#f0c040",
};

// ===== ユーティリティ =====
function Stars({ rating, size = 16 }) {
  return (
    <span style={{ display: "inline-flex", gap: 2 }}>
      {[1,2,3,4,5].map(i => (
        <Star key={i} size={size}
          fill={i <= Math.round(rating) ? C.gold : "transparent"}
          color={i <= Math.round(rating) ? C.gold : "#ddd"}
          strokeWidth={1.5} />
      ))}
    </span>
  );
}

// Intersection Observer for scroll animations
function useScrollReveal() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("fade-in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -50px 0px" }
    );
    document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
}

// ===== メインLPコンテンツ =====
function LPContent() {
  const searchParams = useSearchParams();
  const airbnbUrl = searchParams.get("url");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lang, setLang] = useState("ja");
  const [langOpen, setLangOpen] = useState(false);
  const [showFullDesc, setShowFullDesc] = useState(false);
  const [modalImg, setModalImg] = useState(null);
  const [showSticky, setShowSticky] = useState(false);
  const [mapCoords, setMapCoords] = useState(null);
  const [status, setStatus] = useState("サーバーから取得中...");

  const t = T[lang] || T.ja;

  // データ取得（サーバー → CORSプロキシ → フォールバック）
  useEffect(() => {
    if (!airbnbUrl) {
      setError("URLが指定されていません");
      setLoading(false);
      return;
    }

    async function fetchData() {
      // 方法1: サーバーサイドで取得
      try {
        setStatus("サーバーからAirbnb情報を取得中...");
        const res = await fetch("/api/scrape", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: airbnbUrl }),
        });
        const d = await res.json();
        if (!d.error && d.title) { setData(d); setLoading(false); return; }
        console.log("[lp] Server fetch failed, trying proxy...", d.error);
      } catch (e) {
        console.log("[lp] Server fetch error:", e.message);
      }

      // 方法2: CORSプロキシ経由でブラウザから取得
      const roomIdMatch = airbnbUrl.match(/rooms\/(\d+)/);
      const roomId = roomIdMatch ? roomIdMatch[1] : null;
      if (roomId) {
        const proxyUrls = [
          `https://api.allorigins.win/raw?url=${encodeURIComponent(`https://www.airbnb.jp/rooms/${roomId}`)}`,
          `https://corsproxy.io/?${encodeURIComponent(`https://www.airbnb.jp/rooms/${roomId}`)}`,
        ];
        for (const proxyUrl of proxyUrls) {
          try {
            setStatus("プロキシ経由で取得中...");
            const res = await fetch(proxyUrl);
            if (res.ok) {
              const html = await res.text();
              if (html.length > 1000) {
                const apiRes = await fetch("/api/scrape", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ html, url: airbnbUrl }),
                });
                const d = await apiRes.json();
                if (!d.error && d.title) { setData(d); setLoading(false); return; }
              }
            }
          } catch (e) {
            console.log("[lp] Proxy failed:", e.message);
          }
        }
      }

      // 方法3: 最低限のデータで表示
      setStatus("情報取得に失敗しました。最低限の情報で表示します。");
      setData({
        roomId: roomId || "unknown",
        title: "Airbnb リスティング",
        description: "",
        images: [],
        location: "",
        rating: 0,
        reviewCount: 0,
        hostName: "",
        airbnbUrl: airbnbUrl,
      });
      setLoading(false);
    }

    fetchData();
  }, [airbnbUrl]);

  // 地図座標をNominatimで取得
  useEffect(() => {
    if (!data?.location) return;
    async function geocode() {
      try {
        const query = data.location.replace(/、/g, " ").replace(/,/g, " ");
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`,
          { headers: { "User-Agent": "AirbnbLPGenerator/1.0" } }
        );
        const results = await res.json();
        if (results.length > 0) {
          const { lat, lon } = results[0];
          setMapCoords({ lat: parseFloat(lat), lon: parseFloat(lon) });
        }
      } catch (e) {
        console.log("[map] Geocoding failed:", e.message);
      }
    }
    geocode();
  }, [data?.location]);

  // スクロール監視
  useEffect(() => {
    const h = () => setShowSticky(window.scrollY > 600);
    window.addEventListener("scroll", h);
    return () => window.removeEventListener("scroll", h);
  }, []);

  // モーダルキーボード操作
  useEffect(() => {
    if (modalImg === null || !data?.images?.length) return;
    const h = (e) => {
      if (e.key === "Escape") setModalImg(null);
      if (e.key === "ArrowRight") setModalImg(p => (p + 1) % data.images.length);
      if (e.key === "ArrowLeft") setModalImg(p => (p - 1 + data.images.length) % data.images.length);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [modalImg, data]);

  // ===== ローディング =====
  if (loading) return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      minHeight: "100vh", gap: 24,
      background: "linear-gradient(135deg, #fafafa 0%, #f5f0ff 100%)",
    }}>
      <div className="spinner" />
      <p style={{ color: C.textLight, fontSize: 16, fontWeight: 500 }}>{status}</p>
    </div>
  );

  // ===== エラー =====
  if (error) return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      minHeight: "100vh", gap: 16, padding: 24,
      background: "linear-gradient(135deg, #fafafa 0%, #fff5f5 100%)",
    }}>
      <div style={{ fontSize: 56 }}>😢</div>
      <h1 style={{ fontSize: 24, fontWeight: 700, color: C.primary }}>エラーが発生しました</h1>
      <p style={{ color: C.textLight }}>{error}</p>
      <a href="/" className="btn-primary" style={{ marginTop: 16, textDecoration: "none" }}>
        ← トップに戻る
      </a>
    </div>
  );

  if (!data) return null;

  const hasImages = data.images && data.images.length > 0;
  const heroImage = hasImages ? data.images[0] : null;
  const galleryImages = hasImages ? data.images.slice(0, 12) : [];

  // 地図URL生成
  const mapSrc = mapCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${mapCoords.lon - 0.02},${mapCoords.lat - 0.015},${mapCoords.lon + 0.02},${mapCoords.lat + 0.015}&layer=mapnik&marker=${mapCoords.lat},${mapCoords.lon}`
    : null;

  // ===== LP表示 =====
  return (
    <div style={{ background: C.bg, overflowX: "hidden" }}>
      {/* ===== ナビバー ===== */}
      <nav style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 999,
        background: "rgba(255,255,255,0.92)", backdropFilter: "blur(20px)",
        borderBottom: "1px solid rgba(0,0,0,0.04)",
        padding: "0 24px", height: 64,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        transition: "all 0.3s ease",
      }}>
        <a href="/" style={{
          fontWeight: 700, fontSize: 15, color: C.primary,
          maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          display: "flex", alignItems: "center", gap: 8,
        }}>
          <span style={{ fontSize: 20 }}>🏠</span>
          <span>{data.title}</span>
        </a>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* 言語切り替え */}
          <div style={{ position: "relative" }}>
            <button onClick={() => setLangOpen(!langOpen)} style={{
              display: "flex", alignItems: "center", gap: 6,
              background: "rgba(0,0,0,0.04)", border: "1px solid rgba(0,0,0,0.06)",
              borderRadius: 100, padding: "8px 16px", fontSize: 14, color: C.text,
              transition: "all 0.2s",
            }}>
              <Globe size={15} /> {LANGS.find(l => l.code === lang)?.flag}
              <ChevronDown size={14} style={{
                transition: "transform 0.2s",
                transform: langOpen ? "rotate(180deg)" : "rotate(0deg)",
              }} />
            </button>
            {langOpen && (
              <div className="slide-down" style={{
                position: "absolute", top: "calc(100% + 8px)", right: 0,
                background: "white", borderRadius: 14,
                boxShadow: "0 12px 48px rgba(0,0,0,0.15)",
                border: "1px solid rgba(0,0,0,0.06)",
                overflow: "hidden", minWidth: 160, zIndex: 10,
              }}>
                {LANGS.map(l => (
                  <button key={l.code} onClick={() => { setLang(l.code); setLangOpen(false); }} style={{
                    display: "flex", alignItems: "center", gap: 10, width: "100%",
                    padding: "12px 16px", border: "none",
                    background: lang === l.code ? "rgba(233,69,96,0.06)" : "white",
                    fontSize: 14, color: lang === l.code ? C.accent : C.text,
                    fontWeight: lang === l.code ? 600 : 400,
                    transition: "background 0.15s",
                  }}>
                    <span style={{ fontSize: 18 }}>{l.flag}</span> {l.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {/* 予約ボタン */}
          <a href={data.airbnbUrl} target="_blank" rel="noopener noreferrer" style={{
            padding: "9px 22px", background: C.accent, color: "white",
            borderRadius: 100, fontSize: 14, fontWeight: 600,
            boxShadow: "0 2px 12px rgba(233,69,96,0.2)",
            transition: "all 0.2s",
          }}>
            {t.nav.book}
          </a>
        </div>
      </nav>

      {/* ===== ヒーロー ===== */}
      <div style={{
        position: "relative", height: "85vh", minHeight: 560, maxHeight: 900,
        background: heroImage
          ? `url(${heroImage}) center/cover no-repeat`
          : `linear-gradient(135deg, ${C.bgDark} 0%, #16213e 40%, #0f3460 100%)`,
        display: "flex", alignItems: "flex-end",
      }}>
        {/* グラデーションオーバーレイ */}
        <div style={{
          position: "absolute", inset: 0,
          background: "linear-gradient(to bottom, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.25) 40%, rgba(0,0,0,0.7) 100%)",
        }} />

        <div className="fade-in" style={{
          position: "relative", zIndex: 1,
          width: "100%", maxWidth: 1200, margin: "0 auto",
          padding: "0 32px 80px",
        }}>
          {/* バッジ */}
          <div className="fade-in-delay-1" style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            background: "rgba(255,255,255,0.12)", backdropFilter: "blur(16px)",
            borderRadius: 100, padding: "8px 20px", marginBottom: 20,
            fontSize: 13, fontWeight: 500, color: "rgba(255,255,255,0.9)",
            border: "1px solid rgba(255,255,255,0.15)",
          }}>
            <Shield size={14} /> {t.hero.badge}
          </div>

          {/* タイトル */}
          <h1 className="fade-in-delay-2" style={{
            fontSize: "clamp(28px, 5vw, 52px)", fontWeight: 800,
            color: "white", lineHeight: 1.15,
            margin: "0 0 20px", maxWidth: 700,
            letterSpacing: "-0.02em",
            textShadow: "0 2px 20px rgba(0,0,0,0.3)",
          }}>
            {data.title}
          </h1>

          {/* メタ情報 */}
          <div className="fade-in-delay-3" style={{
            display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap",
            fontSize: 15, color: "rgba(255,255,255,0.9)",
          }}>
            {data.location && (
              <span style={{
                display: "flex", alignItems: "center", gap: 6,
                background: "rgba(255,255,255,0.1)", backdropFilter: "blur(8px)",
                padding: "6px 14px", borderRadius: 100,
              }}>
                <MapPin size={14} /> {data.location}
              </span>
            )}
            {data.rating > 0 && (
              <span style={{
                display: "flex", alignItems: "center", gap: 6,
                background: "rgba(255,255,255,0.1)", backdropFilter: "blur(8px)",
                padding: "6px 14px", borderRadius: 100,
              }}>
                <Star size={14} fill={C.gold} color={C.gold} /> {data.rating}
                {data.reviewCount > 0 && <span style={{ opacity: 0.7 }}>({data.reviewCount})</span>}
              </span>
            )}
          </div>

          {/* CTAボタン */}
          <div style={{ marginTop: 32, display: "flex", gap: 12, flexWrap: "wrap" }}>
            <a href={data.airbnbUrl} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{ textDecoration: "none" }}>
              {t.hero.cta} <ExternalLink size={16} />
            </a>
            {hasImages && (
              <button onClick={() => setModalImg(0)} style={{
                display: "flex", alignItems: "center", gap: 8,
                padding: "14px 28px",
                background: "rgba(255,255,255,0.15)", backdropFilter: "blur(12px)",
                color: "white", border: "1px solid rgba(255,255,255,0.25)",
                borderRadius: 100, fontSize: 15, fontWeight: 500,
                transition: "all 0.3s",
              }}>
                <Camera size={16} /> {galleryImages.length} Photos
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ===== ギャラリー ===== */}
      {galleryImages.length > 0 && (
        <section style={{ maxWidth: 1200, margin: "0 auto", padding: "80px 24px" }}>
          <div style={{ textAlign: "center", marginBottom: 48 }}>
            <h2 className="section-title">{t.gallery.title}</h2>
            <p className="section-sub">{t.gallery.sub}</p>
          </div>

          {/* メインギャラリーグリッド */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gridAutoRows: "220px",
            gap: 12,
          }}>
            {galleryImages.map((img, i) => (
              <div
                key={i}
                className="gallery-item"
                onClick={() => setModalImg(i)}
                style={{
                  gridColumn: i === 0 ? "span 2" : "span 1",
                  gridRow: i === 0 ? "span 2" : "span 1",
                  borderRadius: i === 0 ? 20 : 16,
                }}
              >
                <img src={img} alt={`Photo ${i+1}`} loading="lazy" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 画像がない場合 */}
      {!hasImages && (
        <div style={{ maxWidth: 800, margin: "0 auto", padding: "60px 24px", textAlign: "center" }}>
          <p style={{ color: C.textLight, fontSize: 16 }}>{t.gallery.noPhotos}</p>
        </div>
      )}

      {/* ===== 説明文 ===== */}
      {data.description && (
        <section style={{
          background: C.bgWarm,
          padding: "80px 24px",
        }}>
          <div style={{ maxWidth: 800, margin: "0 auto" }}>
            <h2 className="section-title" style={{ marginBottom: 24 }}>{t.about.title}</h2>
            <div style={{
              fontSize: 16, lineHeight: 1.9, color: C.text,
              background: "white",
              padding: "32px 36px",
              borderRadius: 20,
              boxShadow: "0 2px 16px rgba(0,0,0,0.04)",
              border: "1px solid rgba(0,0,0,0.04)",
            }}>
              <p style={{ margin: 0, whiteSpace: "pre-line" }}>
                {showFullDesc ? data.description : data.description.slice(0, 300) + (data.description.length > 300 ? "..." : "")}
              </p>
              {data.description.length > 300 && (
                <button onClick={() => setShowFullDesc(!showFullDesc)} style={{
                  display: "inline-flex", alignItems: "center", gap: 4, marginTop: 20,
                  background: "none", border: "none", color: C.accent,
                  fontSize: 15, fontWeight: 600, padding: 0,
                }}>
                  {showFullDesc ? t.about.less : t.about.more}
                  {showFullDesc ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ===== レビュー概要 ===== */}
      {data.rating > 0 && (
        <section style={{ padding: "80px 24px" }}>
          <div style={{ maxWidth: 1200, margin: "0 auto" }}>
            <div style={{ textAlign: "center", marginBottom: 48 }}>
              <h2 className="section-title">{t.reviews.title}</h2>
            </div>

            <div style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: 32, flexWrap: "wrap",
            }}>
              {/* 大きなスコア表示 */}
              <div style={{
                background: "linear-gradient(135deg, #fff8f0 0%, #fff0f3 100%)",
                borderRadius: 24, padding: "40px 56px",
                textAlign: "center",
                border: "1px solid rgba(233,69,96,0.1)",
              }}>
                <div style={{
                  fontSize: 72, fontWeight: 900, color: C.primary,
                  lineHeight: 1, letterSpacing: "-0.04em",
                }}>
                  {data.rating}
                </div>
                <div style={{ marginTop: 8 }}>
                  <Stars rating={data.rating} size={22} />
                </div>
                {data.reviewCount > 0 && (
                  <div style={{
                    fontSize: 15, color: C.textLight, marginTop: 10,
                    fontWeight: 500,
                  }}>
                    {data.reviewCount}{t.reviews.count}
                  </div>
                )}
              </div>

              {/* レビューカテゴリ */}
              <div style={{
                display: "grid", gridTemplateColumns: "repeat(2, 1fr)",
                gap: 16, minWidth: 320,
              }}>
                {[
                  { label: t.reviews.cleanliness, value: data.rating },
                  { label: t.reviews.accuracy, value: data.rating },
                  { label: t.reviews.checkin, value: data.rating },
                  { label: t.reviews.communication, value: data.rating },
                  { label: t.reviews.location, value: data.rating },
                  { label: t.reviews.value, value: data.rating },
                ].map((cat, i) => (
                  <div key={i} style={{
                    background: C.bgSoft,
                    borderRadius: 14, padding: "14px 18px",
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    gap: 12,
                  }}>
                    <span style={{ fontSize: 14, color: C.text }}>{cat.label}</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{
                        width: 60, height: 4, borderRadius: 2,
                        background: "#eee", position: "relative", overflow: "hidden",
                      }}>
                        <div style={{
                          position: "absolute", top: 0, left: 0, height: "100%",
                          width: `${(cat.value / 5) * 100}%`,
                          background: C.accent, borderRadius: 2,
                        }} />
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 700, color: C.primary, minWidth: 24 }}>
                        {cat.value}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===== ホスト情報 ===== */}
      {data.hostName && (
        <section style={{
          background: "linear-gradient(135deg, #f8f9ff 0%, #f0f4ff 100%)",
          padding: "80px 24px",
        }}>
          <div style={{ maxWidth: 600, margin: "0 auto", textAlign: "center" }}>
            <div style={{
              width: 96, height: 96, borderRadius: "50%",
              background: `linear-gradient(135deg, ${C.primary}, #2d3a6e)`,
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "white", fontSize: 38, fontWeight: 700,
              margin: "0 auto 20px",
              boxShadow: "0 8px 32px rgba(26,26,46,0.2)",
            }}>
              {data.hostName[0]}
            </div>
            <h2 style={{
              fontSize: 28, fontWeight: 700, color: C.primary,
              marginBottom: 8,
            }}>
              {t.host.title}：{data.hostName}
            </h2>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              background: "rgba(233,69,96,0.08)",
              padding: "8px 18px", borderRadius: 100,
              fontSize: 14, fontWeight: 500, color: C.accent,
              marginTop: 8,
            }}>
              <Shield size={14} /> Verified Host
            </div>
          </div>
        </section>
      )}

      {/* ===== 地図 ===== */}
      {data.location && (
        <section style={{ maxWidth: 1200, margin: "0 auto", padding: "80px 24px" }}>
          <div style={{ textAlign: "center", marginBottom: 40 }}>
            <h2 className="section-title">{t.map.title}</h2>
            <p className="section-sub" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
              <MapPin size={16} /> {data.location}
            </p>
          </div>
          <div style={{
            borderRadius: 24, overflow: "hidden",
            boxShadow: "0 8px 40px rgba(0,0,0,0.08)",
            border: "1px solid rgba(0,0,0,0.04)",
          }}>
            {mapSrc ? (
              <iframe
                src={mapSrc}
                width="100%" height="450"
                style={{ border: "none", display: "block" }}
                title="Map" loading="lazy"
              />
            ) : (
              <div style={{
                height: 450, display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
                background: C.bgSoft, gap: 12,
              }}>
                <MapPin size={32} color={C.textLight} />
                <p style={{ color: C.textLight, fontSize: 15 }}>
                  地図を読み込み中...
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ===== CTA セクション ===== */}
      <section style={{
        background: `linear-gradient(135deg, ${C.primary} 0%, #16213e 50%, #0f3460 100%)`,
        padding: "80px 24px",
        textAlign: "center",
      }}>
        <div style={{ maxWidth: 600, margin: "0 auto" }}>
          <h2 style={{
            fontSize: "clamp(24px, 4vw, 40px)", fontWeight: 800,
            color: "white", lineHeight: 1.2, marginBottom: 16,
            letterSpacing: "-0.02em",
          }}>
            {lang === "ja" ? "この素敵な宿泊先を予約しませんか？" :
             lang === "en" ? "Ready to book this amazing stay?" :
             lang === "zh" ? "准备预订这个令人惊叹的住宿吗？" :
             "이 멋진 숙소를 예약하시겠습니까?"}
          </h2>
          <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 16, marginBottom: 36 }}>
            {lang === "ja" ? "Airbnbで空き状況と料金を確認できます" :
             lang === "en" ? "Check availability and pricing on Airbnb" :
             lang === "zh" ? "在Airbnb查看空房情况和价格" :
             "Airbnb에서 이용 가능 여부와 가격을 확인하세요"}
          </p>
          <a href={data.airbnbUrl} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{
            textDecoration: "none", fontSize: 18, padding: "16px 44px",
          }}>
            {t.hero.cta} <ArrowRight size={18} />
          </a>
        </div>
      </section>

      {/* ===== フッター ===== */}
      <footer style={{
        background: C.bgDark, color: "rgba(255,255,255,0.5)",
        textAlign: "center", padding: "32px 24px 100px", fontSize: 13,
      }}>
        <p style={{ margin: "0 0 8px" }}>{t.footer.auto}</p>
        <a href={data.airbnbUrl} target="_blank" rel="noopener noreferrer" style={{
          color: C.accentLight, fontWeight: 500,
        }}>
          {t.footer.view}
        </a>
      </footer>

      {/* ===== スティッキー予約バー ===== */}
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0,
        background: "rgba(255,255,255,0.95)", backdropFilter: "blur(20px)",
        borderTop: "1px solid rgba(0,0,0,0.06)",
        padding: "12px 24px", zIndex: 1000,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        transform: showSticky ? "translateY(0)" : "translateY(100%)",
        transition: "transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)",
      }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, color: C.primary, marginBottom: 2 }}>
            {data.title && data.title.length > 30 ? data.title.slice(0, 30) + "..." : data.title}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: C.textLight }}>
            {data.rating > 0 && (
              <>
                <Star size={14} fill={C.gold} color={C.gold} /> {data.rating}
                {data.reviewCount > 0 && <span>· {data.reviewCount}{t.reviews.count}</span>}
                <span>·</span>
              </>
            )}
            <span>{t.sticky.price}</span>
          </div>
        </div>
        <a href={data.airbnbUrl} target="_blank" rel="noopener noreferrer" style={{
          display: "inline-flex", alignItems: "center", gap: 8,
          padding: "12px 28px", background: C.accent, color: "white",
          borderRadius: 100, fontSize: 15, fontWeight: 600,
          boxShadow: "0 2px 12px rgba(233,69,96,0.25)",
          textDecoration: "none",
          transition: "all 0.2s",
        }}>
          {t.sticky.book} <ArrowRight size={16} />
        </a>
      </div>

      {/* ===== 画像モーダル ===== */}
      {modalImg !== null && galleryImages.length > 0 && (
        <div
          onClick={() => setModalImg(null)}
          style={{
            position: "fixed", inset: 0,
            background: "rgba(0,0,0,0.95)", zIndex: 2000,
            display: "flex", alignItems: "center", justifyContent: "center",
            animation: "fadeIn 0.2s ease-out",
          }}
        >
          {/* 閉じるボタン */}
          <button onClick={(e) => { e.stopPropagation(); setModalImg(null); }} style={{
            position: "absolute", top: 20, right: 20,
            background: "rgba(255,255,255,0.1)", border: "none",
            borderRadius: "50%", width: 44, height: 44,
            color: "white", display: "flex", alignItems: "center", justifyContent: "center",
            transition: "background 0.2s",
          }}>
            <X size={24} />
          </button>

          {/* 前へ */}
          <button onClick={(e) => { e.stopPropagation(); setModalImg((modalImg - 1 + galleryImages.length) % galleryImages.length); }} style={{
            position: "absolute", left: 20,
            background: "rgba(255,255,255,0.1)", border: "none",
            borderRadius: "50%", width: 52, height: 52,
            color: "white", display: "flex", alignItems: "center", justifyContent: "center",
            transition: "background 0.2s",
          }}>
            <ChevronLeft size={24} />
          </button>

          {/* 画像 */}
          <img
            src={galleryImages[modalImg]}
            alt=""
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: "85vw", maxHeight: "85vh",
              objectFit: "contain", borderRadius: 12,
              boxShadow: "0 20px 80px rgba(0,0,0,0.5)",
            }}
          />

          {/* 次へ */}
          <button onClick={(e) => { e.stopPropagation(); setModalImg((modalImg + 1) % galleryImages.length); }} style={{
            position: "absolute", right: 20,
            background: "rgba(255,255,255,0.1)", border: "none",
            borderRadius: "50%", width: 52, height: 52,
            color: "white", display: "flex", alignItems: "center", justifyContent: "center",
            transition: "background 0.2s",
          }}>
            <ChevronRight size={24} />
          </button>

          {/* カウンター */}
          <div style={{
            position: "absolute", bottom: 24,
            background: "rgba(255,255,255,0.1)", backdropFilter: "blur(8px)",
            padding: "8px 20px", borderRadius: 100,
            color: "rgba(255,255,255,0.8)", fontSize: 14, fontWeight: 500,
          }}>
            {modalImg + 1} / {galleryImages.length}
          </div>
        </div>
      )}
    </div>
  );
}

// Suspenseでラップ（useSearchParamsに必要）
export default function LPPage() {
  return (
    <Suspense fallback={
      <div style={{
        display: "flex", flexDirection: "column", alignItems: "center",
        justifyContent: "center", minHeight: "100vh", gap: 16,
      }}>
        <div className="spinner" />
        <p style={{ color: "#636e72", fontSize: 15 }}>Loading...</p>
      </div>
    }>
      <LPContent />
    </Suspense>
  );
}
