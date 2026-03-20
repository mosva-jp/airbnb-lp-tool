"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  Star, MapPin, Users, Home, Wifi, Wind, Bath,
  ChevronDown, ChevronUp, ExternalLink,
  Shield, Clock, ArrowRight, Globe, X, ChevronLeft, ChevronRight,
  Heart, Camera, Sparkles, Eye,
} from "lucide-react";
import { T, LANGS } from "@/lib/translations";

// ===== カラーテーマ =====
const C = {
  primary: "#1a1a2e", accent: "#e94560", accentLight: "#ff6b81",
  bg: "#ffffff", bgSoft: "#f8f9fa", bgWarm: "#fef9f5", bgDark: "#0f0f1a",
  text: "#2d3436", textLight: "#636e72", gold: "#f0c040",
};

// ===== スクロール連動アニメーション =====
function useScrollReveal() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
    );
    // 少し遅延して要素を監視（DOMが完全にレンダリングされた後）
    const timer = setTimeout(() => {
      document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
    }, 100);
    return () => { clearTimeout(timer); observer.disconnect(); };
  });
}

// ===== パララックスフック =====
function useParallax() {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const handler = () => setOffset(window.scrollY);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);
  return offset;
}

// ===== アニメーションカウンター =====
function AnimatedNumber({ value, duration = 1500 }) {
  const [display, setDisplay] = useState(0);
  const ref = useRef(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setStarted(true); },
      { threshold: 0.5 }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    const num = parseFloat(value);
    if (isNaN(num)) return;
    const steps = 40;
    const increment = num / steps;
    let current = 0;
    const timer = setInterval(() => {
      current += increment;
      if (current >= num) { setDisplay(num); clearInterval(timer); }
      else setDisplay(Math.round(current * 100) / 100);
    }, duration / steps);
    return () => clearInterval(timer);
  }, [started, value, duration]);

  return <span ref={ref}>{typeof value === "number" && value % 1 !== 0 ? display.toFixed(2) : Math.round(display)}</span>;
}

// ===== 星レーティング =====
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
  const [navSolid, setNavSolid] = useState(false);
  const [status, setStatus] = useState("サーバーから取得中...");

  const t = T[lang] || T.ja;
  const scrollY = useParallax();
  useScrollReveal();

  // データ取得
  useEffect(() => {
    if (!airbnbUrl) { setError("URLが指定されていません"); setLoading(false); return; }
    async function fetchData() {
      try {
        setStatus("サーバーからAirbnb情報を取得中...");
        const res = await fetch("/api/scrape", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: airbnbUrl }),
        });
        const d = await res.json();
        if (!d.error && d.title) { setData(d); setLoading(false); return; }
      } catch (e) { console.log("[lp] Server fetch error:", e.message); }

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
          } catch (e) { console.log("[lp] Proxy failed:", e.message); }
        }
      }

      setData({
        roomId: roomId || "unknown", title: "Airbnb リスティング",
        description: "", images: [], location: "", rating: 0,
        reviewCount: 0, hostName: "", airbnbUrl: airbnbUrl,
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
          setMapCoords({ lat: parseFloat(results[0].lat), lon: parseFloat(results[0].lon) });
        }
      } catch (e) { console.log("[map] Geocoding failed:", e.message); }
    }
    geocode();
  }, [data?.location]);

  // スクロール監視
  useEffect(() => {
    const h = () => {
      setShowSticky(window.scrollY > 700);
      setNavSolid(window.scrollY > 100);
    };
    window.addEventListener("scroll", h, { passive: true });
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
      background: "linear-gradient(180deg, #fafafa 0%, #f0f0ff 100%)",
    }}>
      <div style={{ position: "relative" }}>
        <div className="spinner" style={{ width: 56, height: 56 }} />
        <div style={{
          position: "absolute", inset: -8, borderRadius: "50%",
          border: "2px solid transparent", borderTopColor: "rgba(233,69,96,0.15)",
          animation: "spin 2s linear infinite reverse",
        }} />
      </div>
      <p style={{ color: C.textLight, fontSize: 15, fontWeight: 500, letterSpacing: "0.02em" }}>{status}</p>
    </div>
  );

  if (error) return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      minHeight: "100vh", gap: 16, padding: 24,
      background: "linear-gradient(180deg, #fafafa 0%, #fff5f5 100%)",
    }}>
      <div style={{ fontSize: 56, animation: "float 3s ease-in-out infinite" }}>😢</div>
      <h1 style={{ fontSize: 24, fontWeight: 700, color: C.primary }}>エラーが発生しました</h1>
      <p style={{ color: C.textLight }}>{error}</p>
      <a href="/" className="btn-primary" style={{ marginTop: 16, textDecoration: "none" }}>← トップに戻る</a>
    </div>
  );

  if (!data) return null;

  const hasImages = data.images && data.images.length > 0;
  const heroImage = hasImages ? data.images[0] : null;
  const galleryImages = hasImages ? data.images.slice(0, 12) : [];

  const mapSrc = mapCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${mapCoords.lon - 0.02},${mapCoords.lat - 0.015},${mapCoords.lon + 0.02},${mapCoords.lat + 0.015}&layer=mapnik&marker=${mapCoords.lat},${mapCoords.lon}`
    : null;

  return (
    <div style={{ background: C.bg, overflowX: "hidden" }}>

      {/* ========== ナビバー（スクロールで背景変化） ========== */}
      <nav style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 999,
        background: navSolid ? "rgba(255,255,255,0.95)" : "transparent",
        backdropFilter: navSolid ? "blur(20px)" : "none",
        borderBottom: navSolid ? "1px solid rgba(0,0,0,0.05)" : "none",
        padding: "0 32px", height: 68,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        transition: "all 0.4s cubic-bezier(0.22, 1, 0.36, 1)",
      }}>
        <a href="/" style={{
          fontWeight: 700, fontSize: 15,
          color: navSolid ? C.primary : "white",
          maxWidth: 280, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          display: "flex", alignItems: "center", gap: 8,
          transition: "color 0.3s",
        }}>
          <span style={{ fontSize: 20 }}>🏠</span>
          <span>{data.title}</span>
        </a>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ position: "relative" }}>
            <button onClick={() => setLangOpen(!langOpen)} style={{
              display: "flex", alignItems: "center", gap: 6,
              background: navSolid ? "rgba(0,0,0,0.04)" : "rgba(255,255,255,0.12)",
              border: "1px solid " + (navSolid ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.2)"),
              borderRadius: 100, padding: "8px 16px", fontSize: 14,
              color: navSolid ? C.text : "white",
              backdropFilter: "blur(8px)",
              transition: "all 0.3s",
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
                background: "white", borderRadius: 16,
                boxShadow: "0 16px 56px rgba(0,0,0,0.15)",
                border: "1px solid rgba(0,0,0,0.05)",
                overflow: "hidden", minWidth: 170, zIndex: 10,
              }}>
                {LANGS.map(l => (
                  <button key={l.code} onClick={() => { setLang(l.code); setLangOpen(false); }} style={{
                    display: "flex", alignItems: "center", gap: 10, width: "100%",
                    padding: "13px 18px", border: "none",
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
          <a href={data.airbnbUrl} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{
            padding: "9px 24px", fontSize: 14, textDecoration: "none",
          }}>
            <span>{t.nav.book}</span>
          </a>
        </div>
      </nav>

      {/* ========== ヒーロー（パララックス付き） ========== */}
      <div style={{
        position: "relative", height: "92vh", minHeight: 600, maxHeight: 960,
        overflow: "hidden",
      }}>
        {/* パララックス背景画像 */}
        <div style={{
          position: "absolute", inset: "-60px 0 0 0",
          background: heroImage
            ? `url(${heroImage}) center/cover no-repeat`
            : `linear-gradient(135deg, ${C.bgDark} 0%, #16213e 40%, #0f3460 100%)`,
          transform: `translateY(${scrollY * 0.25}px)`,
          transition: "transform 0.05s linear",
        }} />

        {/* 複数レイヤーのグラデーション */}
        <div style={{
          position: "absolute", inset: 0,
          background: `
            linear-gradient(to bottom, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.05) 30%, rgba(0,0,0,0.5) 70%, rgba(0,0,0,0.85) 100%),
            radial-gradient(ellipse at 20% 80%, rgba(233,69,96,0.15) 0%, transparent 60%)
          `,
        }} />

        {/* ヒーローコンテンツ */}
        <div className="hero-content" style={{
          position: "absolute", bottom: 0, left: 0, right: 0,
          maxWidth: 1200, margin: "0 auto",
          padding: "0 40px 90px",
          zIndex: 2,
        }}>
          <div className="fade-in-delay-1" style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            background: "rgba(255,255,255,0.1)", backdropFilter: "blur(20px)",
            borderRadius: 100, padding: "8px 22px", marginBottom: 24,
            fontSize: 13, fontWeight: 500, color: "rgba(255,255,255,0.9)",
            border: "1px solid rgba(255,255,255,0.15)",
          }}>
            <Sparkles size={14} /> {t.hero.badge}
          </div>

          <h1 className="fade-in-delay-2" style={{
            fontFamily: "'Playfair Display', 'Noto Sans JP', serif",
            fontSize: "clamp(30px, 5.5vw, 58px)", fontWeight: 700,
            color: "white", lineHeight: 1.12,
            margin: "0 0 24px", maxWidth: 750,
            letterSpacing: "-0.02em",
          }}>
            {data.title}
          </h1>

          <div className="fade-in-delay-3" style={{
            display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap",
            fontSize: 15, color: "rgba(255,255,255,0.9)", marginBottom: 8,
          }}>
            {data.location && (
              <span style={{
                display: "flex", alignItems: "center", gap: 6,
                background: "rgba(255,255,255,0.1)", backdropFilter: "blur(8px)",
                padding: "7px 16px", borderRadius: 100,
                border: "1px solid rgba(255,255,255,0.1)",
              }}>
                <MapPin size={14} /> {data.location}
              </span>
            )}
            {data.rating > 0 && (
              <span style={{
                display: "flex", alignItems: "center", gap: 6,
                background: "rgba(255,255,255,0.1)", backdropFilter: "blur(8px)",
                padding: "7px 16px", borderRadius: 100,
                border: "1px solid rgba(255,255,255,0.1)",
              }}>
                <Star size={14} fill={C.gold} color={C.gold} /> {data.rating}
                {data.reviewCount > 0 && <span style={{ opacity: 0.7 }}>({data.reviewCount})</span>}
              </span>
            )}
          </div>

          <div className="fade-in-delay-4 hero-buttons" style={{ marginTop: 36, display: "flex", gap: 14, flexWrap: "wrap" }}>
            <a href={data.airbnbUrl} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{ textDecoration: "none", fontSize: 17, padding: "16px 38px" }}>
              <span>{t.hero.cta}</span> <ExternalLink size={17} />
            </a>
            {hasImages && (
              <button onClick={() => setModalImg(0)} className="btn-glass">
                <Camera size={16} /> {galleryImages.length} Photos
              </button>
            )}
          </div>
        </div>

        {/* スクロールインジケーター */}
        <div style={{
          position: "absolute", bottom: 24, left: "50%", transform: "translateX(-50%)",
          display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
          opacity: scrollY > 100 ? 0 : 0.6,
          transition: "opacity 0.5s",
        }}>
          <div style={{
            width: 24, height: 40, borderRadius: 12,
            border: "2px solid rgba(255,255,255,0.4)",
            display: "flex", justifyContent: "center", paddingTop: 6,
          }}>
            <div style={{
              width: 4, height: 10, borderRadius: 2,
              background: "rgba(255,255,255,0.6)",
              animation: "float 2s ease-in-out infinite",
            }} />
          </div>
        </div>
      </div>

      {/* ========== ギャラリー ========== */}
      {galleryImages.length > 0 && (
        <section style={{ maxWidth: 1200, margin: "0 auto", padding: "100px 24px 80px" }}>
          <div className="reveal" style={{ textAlign: "center", marginBottom: 52 }}>
            <div className="section-divider" />
            <h2 className="section-title-serif">{t.gallery.title}</h2>
            <p className="section-sub">{t.gallery.sub}</p>
          </div>

          <div className="reveal reveal-delay-1 gallery-grid" style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gridAutoRows: "230px",
            gap: 14,
          }}>
            {galleryImages.map((img, i) => (
              <div
                key={i}
                className="gallery-item"
                onClick={() => setModalImg(i)}
                style={{
                  gridColumn: i === 0 ? "span 2" : "span 1",
                  gridRow: i === 0 ? "span 2" : "span 1",
                  borderRadius: i === 0 ? 24 : 16,
                }}
              >
                <img src={img} alt={`Photo ${i+1}`} loading="lazy" />
                <span className="photo-badge">
                  <Eye size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />
                  {i + 1}/{galleryImages.length}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {!hasImages && (
        <div className="reveal" style={{ maxWidth: 800, margin: "0 auto", padding: "80px 24px", textAlign: "center" }}>
          <p style={{ color: C.textLight, fontSize: 16 }}>{t.gallery.noPhotos}</p>
        </div>
      )}

      {/* ========== 説明文 ========== */}
      {data.description && (
        <section style={{ background: C.bgWarm, padding: "100px 24px" }}>
          <div style={{ maxWidth: 800, margin: "0 auto" }}>
            <div className="reveal">
              <div className="section-divider" style={{ margin: "0 0 20px" }} />
              <h2 className="section-title" style={{ marginBottom: 28 }}>{t.about.title}</h2>
            </div>
            <div className="reveal reveal-delay-1 float-card" style={{
              fontSize: 16, lineHeight: 2, color: C.text,
              background: "white",
              padding: "36px 40px",
              borderRadius: 24,
              boxShadow: "0 4px 24px rgba(0,0,0,0.04)",
              border: "1px solid rgba(0,0,0,0.03)",
            }}>
              <p style={{ margin: 0, whiteSpace: "pre-line" }}>
                {showFullDesc ? data.description : data.description.slice(0, 300) + (data.description.length > 300 ? "..." : "")}
              </p>
              {data.description.length > 300 && (
                <button onClick={() => setShowFullDesc(!showFullDesc)} style={{
                  display: "inline-flex", alignItems: "center", gap: 6, marginTop: 20,
                  background: "none", border: "none", color: C.accent,
                  fontSize: 15, fontWeight: 600, padding: 0,
                  transition: "gap 0.2s",
                }}>
                  {showFullDesc ? t.about.less : t.about.more}
                  {showFullDesc ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ========== レビュー ========== */}
      {data.rating > 0 && (
        <section style={{ padding: "100px 24px" }}>
          <div style={{ maxWidth: 1100, margin: "0 auto" }}>
            <div className="reveal" style={{ textAlign: "center", marginBottom: 56 }}>
              <div className="section-divider" />
              <h2 className="section-title-serif">{t.reviews.title}</h2>
            </div>

            <div className="reveal reveal-delay-1 review-flex" style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: 48, flexWrap: "wrap",
            }}>
              {/* 大きなスコア */}
              <div className="float-card" style={{
                background: "linear-gradient(145deg, #fff8f0 0%, #fff0f3 50%, #f8f0ff 100%)",
                borderRadius: 28, padding: "48px 64px",
                textAlign: "center",
                border: "1px solid rgba(233,69,96,0.08)",
                boxShadow: "0 8px 40px rgba(233,69,96,0.06)",
              }}>
                <div style={{
                  fontSize: 80, fontWeight: 900, color: C.primary,
                  lineHeight: 1, letterSpacing: "-0.05em",
                  fontFamily: "'Playfair Display', serif",
                }}>
                  <AnimatedNumber value={data.rating} />
                </div>
                <div style={{ marginTop: 12 }}>
                  <Stars rating={data.rating} size={24} />
                </div>
                {data.reviewCount > 0 && (
                  <div style={{ fontSize: 15, color: C.textLight, marginTop: 12, fontWeight: 500 }}>
                    <AnimatedNumber value={data.reviewCount} duration={1200} />{t.reviews.count}
                  </div>
                )}
              </div>

              {/* カテゴリ別 */}
              <div className="review-categories" style={{
                display: "grid", gridTemplateColumns: "repeat(2, 1fr)",
                gap: 14, minWidth: 360,
              }}>
                {[
                  { label: t.reviews.cleanliness, icon: <Sparkles size={15} /> },
                  { label: t.reviews.accuracy, icon: <Shield size={15} /> },
                  { label: t.reviews.checkin, icon: <Clock size={15} /> },
                  { label: t.reviews.communication, icon: <Heart size={15} /> },
                  { label: t.reviews.location, icon: <MapPin size={15} /> },
                  { label: t.reviews.value, icon: <Star size={15} /> },
                ].map((cat, i) => (
                  <div key={i} className="float-card" style={{
                    background: "white",
                    borderRadius: 16, padding: "16px 20px",
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    gap: 12,
                    border: "1px solid rgba(0,0,0,0.04)",
                    boxShadow: "0 2px 12px rgba(0,0,0,0.03)",
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ color: C.accent, opacity: 0.7 }}>{cat.icon}</span>
                      <span style={{ fontSize: 14, color: C.text, fontWeight: 500 }}>{cat.label}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div style={{
                        width: 56, height: 5, borderRadius: 3,
                        background: "#eee", position: "relative", overflow: "hidden",
                      }}>
                        <div className="review-bar-fill" style={{
                          position: "absolute", top: 0, left: 0, height: "100%",
                          width: `${(data.rating / 5) * 100}%`,
                          background: `linear-gradient(90deg, ${C.accent}, ${C.accentLight})`,
                          borderRadius: 3,
                        }} />
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 700, color: C.primary, minWidth: 28, textAlign: "right" }}>
                        {data.rating}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ========== ホスト ========== */}
      {data.hostName && (
        <section className="reveal" style={{
          background: "linear-gradient(160deg, #f5f7ff 0%, #eef0ff 50%, #f8f0ff 100%)",
          padding: "100px 24px",
        }}>
          <div style={{ maxWidth: 600, margin: "0 auto", textAlign: "center" }}>
            <div style={{
              width: 104, height: 104, borderRadius: "50%",
              background: `linear-gradient(135deg, ${C.primary}, #2d3a6e, #4a3f8f)`,
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "white", fontSize: 42, fontWeight: 700,
              margin: "0 auto 24px",
              boxShadow: "0 12px 40px rgba(26,26,46,0.2)",
              animation: "float 4s ease-in-out infinite",
            }}>
              {data.hostName[0]}
            </div>
            <h2 style={{
              fontSize: 30, fontWeight: 700, color: C.primary,
              marginBottom: 12,
              fontFamily: "'Playfair Display', 'Noto Sans JP', serif",
            }}>
              {t.host.title}：{data.hostName}
            </h2>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              background: "rgba(233,69,96,0.06)",
              padding: "10px 22px", borderRadius: 100,
              fontSize: 14, fontWeight: 500, color: C.accent,
              border: "1px solid rgba(233,69,96,0.1)",
            }}>
              <Shield size={14} /> Verified Host
            </div>
          </div>
        </section>
      )}

      {/* ========== 地図 ========== */}
      {data.location && (
        <section className="reveal" style={{ maxWidth: 1200, margin: "0 auto", padding: "100px 24px" }}>
          <div style={{ textAlign: "center", marginBottom: 48 }}>
            <div className="section-divider" />
            <h2 className="section-title-serif">{t.map.title}</h2>
            <p className="section-sub" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
              <MapPin size={16} /> {data.location}
            </p>
          </div>
          <div className="float-card" style={{
            borderRadius: 28, overflow: "hidden",
            boxShadow: "0 12px 48px rgba(0,0,0,0.08)",
            border: "1px solid rgba(0,0,0,0.04)",
          }}>
            {mapSrc ? (
              <iframe src={mapSrc} width="100%" height="460" style={{ border: "none", display: "block" }} title="Map" loading="lazy" />
            ) : (
              <div style={{
                height: 460, display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
                background: C.bgSoft, gap: 12,
              }}>
                <MapPin size={32} color={C.textLight} style={{ animation: "float 3s ease-in-out infinite" }} />
                <p style={{ color: C.textLight, fontSize: 15 }}>地図を読み込み中...</p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ========== CTA ========== */}
      <section className="reveal" style={{
        background: `linear-gradient(135deg, ${C.primary} 0%, #16213e 40%, #0f3460 80%, #1a3a5c 100%)`,
        backgroundSize: "200% 200%",
        animation: "gradientShift 8s ease infinite",
        padding: "100px 24px",
        textAlign: "center",
        position: "relative",
        overflow: "hidden",
      }}>
        {/* 装飾パーティクル */}
        <div style={{
          position: "absolute", top: "20%", left: "10%",
          width: 200, height: 200, borderRadius: "50%",
          background: "rgba(233,69,96,0.06)",
          filter: "blur(60px)",
        }} />
        <div style={{
          position: "absolute", bottom: "20%", right: "15%",
          width: 160, height: 160, borderRadius: "50%",
          background: "rgba(100,100,255,0.06)",
          filter: "blur(50px)",
        }} />

        <div style={{ maxWidth: 640, margin: "0 auto", position: "relative", zIndex: 1 }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            background: "rgba(255,255,255,0.08)",
            padding: "8px 20px", borderRadius: 100,
            fontSize: 13, color: "rgba(255,255,255,0.6)",
            marginBottom: 28,
          }}>
            <Heart size={14} fill="rgba(255,255,255,0.5)" />
            {lang === "ja" ? "素敵な旅を" : lang === "en" ? "Start your journey" : lang === "zh" ? "开始您的旅程" : "여행을 시작하세요"}
          </div>
          <h2 style={{
            fontFamily: "'Playfair Display', 'Noto Sans JP', serif",
            fontSize: "clamp(26px, 4.5vw, 44px)", fontWeight: 700,
            color: "white", lineHeight: 1.2, marginBottom: 18,
            letterSpacing: "-0.02em",
          }}>
            {lang === "ja" ? "この素敵な宿泊先を\n予約しませんか？" :
             lang === "en" ? "Ready to book\nthis amazing stay?" :
             lang === "zh" ? "准备预订这个\n令人惊叹的住宿吗？" :
             "이 멋진 숙소를\n예약하시겠습니까?"}
          </h2>
          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 16, marginBottom: 40, lineHeight: 1.6 }}>
            {lang === "ja" ? "Airbnbで空き状況と料金を確認できます" :
             lang === "en" ? "Check availability and pricing on Airbnb" :
             lang === "zh" ? "在Airbnb查看空房情况和价格" :
             "Airbnb에서 이용 가능 여부와 가격을 확인하세요"}
          </p>
          <a href={data.airbnbUrl} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{
            textDecoration: "none", fontSize: 18, padding: "18px 48px",
          }}>
            <span>{t.hero.cta}</span> <ArrowRight size={18} />
          </a>
        </div>
      </section>

      {/* ========== フッター ========== */}
      <footer style={{
        background: C.bgDark, color: "rgba(255,255,255,0.4)",
        textAlign: "center", padding: "36px 24px 110px", fontSize: 13,
      }}>
        <p style={{ margin: "0 0 8px" }}>{t.footer.auto}</p>
        <a href={data.airbnbUrl} target="_blank" rel="noopener noreferrer" style={{
          color: C.accentLight, fontWeight: 500, transition: "opacity 0.2s",
        }}>
          {t.footer.view}
        </a>
      </footer>

      {/* ========== スティッキー予約バー（スライドアップアニメーション） ========== */}
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0,
        background: "rgba(255,255,255,0.96)", backdropFilter: "blur(24px)",
        borderTop: "1px solid rgba(0,0,0,0.05)",
        padding: "14px 28px", zIndex: 1000,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        transform: showSticky ? "translateY(0)" : "translateY(100%)",
        transition: "transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)",
        boxShadow: showSticky ? "0 -8px 32px rgba(0,0,0,0.08)" : "none",
      }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: C.primary, marginBottom: 2 }}>
            {data.title && data.title.length > 35 ? data.title.slice(0, 35) + "..." : data.title}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: C.textLight }}>
            {data.rating > 0 && (
              <>
                <Star size={13} fill={C.gold} color={C.gold} /> {data.rating}
                {data.reviewCount > 0 && <span>· {data.reviewCount}{t.reviews.count}</span>}
                <span>·</span>
              </>
            )}
            <span>{t.sticky.price}</span>
          </div>
        </div>
        <a href={data.airbnbUrl} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{
          padding: "12px 30px", fontSize: 15, textDecoration: "none",
        }}>
          <span>{t.sticky.book}</span> <ArrowRight size={16} />
        </a>
      </div>

      {/* ========== 画像モーダル ========== */}
      {modalImg !== null && galleryImages.length > 0 && (
        <div
          onClick={() => setModalImg(null)}
          style={{
            position: "fixed", inset: 0,
            background: "rgba(0,0,0,0.96)", zIndex: 2000,
            display: "flex", alignItems: "center", justifyContent: "center",
            animation: "fadeIn 0.25s ease-out",
          }}
        >
          <button onClick={(e) => { e.stopPropagation(); setModalImg(null); }} style={{
            position: "absolute", top: 20, right: 20,
            background: "rgba(255,255,255,0.08)", border: "none",
            borderRadius: "50%", width: 48, height: 48,
            color: "white", display: "flex", alignItems: "center", justifyContent: "center",
            transition: "background 0.2s",
          }}>
            <X size={22} />
          </button>

          <button onClick={(e) => { e.stopPropagation(); setModalImg((modalImg - 1 + galleryImages.length) % galleryImages.length); }} style={{
            position: "absolute", left: 24,
            background: "rgba(255,255,255,0.08)", border: "none",
            borderRadius: "50%", width: 56, height: 56,
            color: "white", display: "flex", alignItems: "center", justifyContent: "center",
            transition: "all 0.2s",
          }}>
            <ChevronLeft size={24} />
          </button>

          <img
            src={galleryImages[modalImg]}
            alt=""
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: "82vw", maxHeight: "82vh",
              objectFit: "contain", borderRadius: 16,
              boxShadow: "0 24px 80px rgba(0,0,0,0.5)",
              animation: "scaleIn 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />

          <button onClick={(e) => { e.stopPropagation(); setModalImg((modalImg + 1) % galleryImages.length); }} style={{
            position: "absolute", right: 24,
            background: "rgba(255,255,255,0.08)", border: "none",
            borderRadius: "50%", width: 56, height: 56,
            color: "white", display: "flex", alignItems: "center", justifyContent: "center",
            transition: "all 0.2s",
          }}>
            <ChevronRight size={24} />
          </button>

          <div style={{
            position: "absolute", bottom: 28,
            background: "rgba(255,255,255,0.08)", backdropFilter: "blur(12px)",
            padding: "10px 24px", borderRadius: 100,
            color: "rgba(255,255,255,0.7)", fontSize: 14, fontWeight: 500,
            letterSpacing: "0.05em",
          }}>
            {modalImg + 1} / {galleryImages.length}
          </div>
        </div>
      )}
    </div>
  );
}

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
