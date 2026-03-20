"use client";

import { useState } from "react";
import { ArrowRight, Sparkles, Globe, Image, Star } from "lucide-react";

export default function HomePage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGenerate = () => {
    // バリデーション
    if (!url.trim()) {
      setError("URLを入力してください");
      return;
    }
    if (!url.includes("airbnb")) {
      setError("AirbnbのURLを入力してください（例: https://www.airbnb.jp/rooms/12345）");
      return;
    }
    if (!url.match(/rooms\/\d+/)) {
      setError("リスティングページのURLを入力してください（URLに /rooms/ が含まれる必要があります）");
      return;
    }
    setError("");
    setLoading(true);
    // LP生成ページに遷移
    window.location.href = `/lp?url=${encodeURIComponent(url.trim())}`;
  };

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f0f1a 0%, #16213e 50%, #1a1a2e 100%)" }}>
      {/* ヘッダー */}
      <header style={{ padding: "20px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ color: "white", fontWeight: 700, fontSize: 18 }}>🏠 Airbnb LP Generator</span>
      </header>

      {/* メインコンテンツ */}
      <main style={{
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        minHeight: "calc(100vh - 80px)", padding: "0 24px", textAlign: "center",
      }}>
        {/* タイトル */}
        <div className="fade-in">
          <h1 style={{
            fontSize: "clamp(32px, 6vw, 56px)", fontWeight: 800, color: "white",
            lineHeight: 1.1, margin: "0 0 16px", maxWidth: 700,
          }}>
            Airbnb URLから<br />
            <span style={{ background: "linear-gradient(135deg, #e94560, #ff6b81)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              美しいLP
            </span>
            を自動生成
          </h1>
          <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 18, margin: "0 0 48px", maxWidth: 500 }}>
            リスティングのURLを貼り付けるだけ。写真・レビュー・地図付きの多言語LPが瞬時に完成します。
          </p>
        </div>

        {/* URL入力 */}
        <div className="fade-in" style={{
          display: "flex", gap: 12, maxWidth: 640, width: "100%",
          flexWrap: "wrap", justifyContent: "center",
        }}>
          <input
            type="url"
            value={url}
            onChange={(e) => { setUrl(e.target.value); setError(""); }}
            onKeyDown={(e) => e.key === "Enter" && handleGenerate()}
            placeholder="https://www.airbnb.jp/rooms/..."
            style={{
              flex: 1, minWidth: 300, padding: "16px 20px", fontSize: 16,
              border: error ? "2px solid #e94560" : "2px solid rgba(255,255,255,0.1)",
              borderRadius: 14, background: "rgba(255,255,255,0.08)",
              color: "white", outline: "none", backdropFilter: "blur(8px)",
              transition: "border-color 0.2s",
            }}
          />
          <button
            onClick={handleGenerate}
            disabled={loading}
            style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "16px 32px", background: loading ? "#888" : "#e94560",
              color: "white", border: "none", borderRadius: 14,
              fontSize: 16, fontWeight: 600,
              boxShadow: "0 4px 24px rgba(233,69,96,0.3)",
              opacity: loading ? 0.7 : 1,
              transition: "all 0.2s",
            }}
          >
            {loading ? (
              <>
                <div className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }} />
                生成中...
              </>
            ) : (
              <>LP生成 <ArrowRight size={18} /></>
            )}
          </button>
        </div>
        {error && <p style={{ color: "#ff6b81", marginTop: 12, fontSize: 14 }}>{error}</p>}

        {/* 機能紹介 */}
        <div style={{
          display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 20, maxWidth: 700, width: "100%", marginTop: 80,
        }}>
          {[
            { icon: <Image size={24} />, title: "実際の写真", desc: "Airbnbの物件写真を自動取得" },
            { icon: <Globe size={24} />, title: "4言語対応", desc: "日本語・英語・中国語・韓国語" },
            { icon: <Star size={24} />, title: "レビュー表示", desc: "評価スコアとゲストの声" },
            { icon: <Sparkles size={24} />, title: "美しいデザイン", desc: "モダンなUI/UXで魅力的に" },
          ].map((f, i) => (
            <div key={i} style={{
              background: "rgba(255,255,255,0.05)", backdropFilter: "blur(8px)",
              borderRadius: 16, padding: 24, textAlign: "center",
              border: "1px solid rgba(255,255,255,0.08)",
            }}>
              <div style={{ color: "#e94560", marginBottom: 12, display: "flex", justifyContent: "center" }}>{f.icon}</div>
              <h3 style={{ color: "white", fontSize: 16, fontWeight: 600, marginBottom: 4 }}>{f.title}</h3>
              <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 13 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
