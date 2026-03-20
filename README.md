# Airbnb LP Generator

AirbnbのリスティングURLを入力するだけで、おしゃれなランディングページを自動生成するWebアプリです。

## 機能

- 🖼 Airbnbから物件写真を自動取得
- 🌐 4言語対応（日本語・英語・中国語・韓国語）
- ⭐ レビュー・評価スコア表示
- 🗺 OpenStreetMap地図表示
- 📱 レスポンシブデザイン
- 🔗 Airbnbへの予約リンク

## セットアップ

```bash
# 1. 依存パッケージをインストール
npm install

# 2. 開発サーバーを起動
npm run dev

# 3. ブラウザで開く
# http://localhost:3000
```

## Vercelへのデプロイ

```bash
# 方法1: Vercel CLIを使う場合
npm i -g vercel
vercel

# 方法2: GitHubにpush → Vercelのダッシュボードでimport
# 1. GitHubにリポジトリを作成してpush
# 2. https://vercel.com/new からリポジトリをimport
# 3. 設定はデフォルトでOK → Deploy
```

## 使い方

1. トップページにアクセス
2. AirbnbのリスティングURLを入力欄に貼り付け
3. 「LP生成」ボタンをクリック
4. 自動的にLPが生成・表示される
5. 右上の言語ボタン(🇯🇵🇺🇸🇨🇳🇰🇷)で言語切替

## ファイル構成

```
airbnb-lp-tool/
├── app/
│   ├── layout.js          # 共通レイアウト
│   ├── globals.css         # グローバルCSS
│   ├── page.js             # トップページ（URL入力）
│   ├── api/scrape/route.js # スクレイピングAPI
│   └── lp/page.js          # LP表示ページ
├── lib/
│   ├── scraper.js          # Airbnbスクレイパー
│   └── translations.js     # 多言語テキスト
├── package.json
└── next.config.js
```

## 注意事項

- Airbnbのページ構造が変わるとスクレイピングが動かなくなる可能性があります
- 社内利用を前提としています
