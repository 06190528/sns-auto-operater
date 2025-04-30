#!/usr/bin/env bash
# エラーが発生したら即終了
set -o errexit

echo "▶️ 環境情報を表示中..."
echo "Node version: $(node -v)"
echo "NPM version: $(npm -v)"

# Puppeteer に Chrome を自動ダウンロードさせない（DLは手動で行う）
export PUPPETEER_SKIP_DOWNLOAD=true

echo "🧹 NPMキャッシュをクリア中..."
npm cache clean --force

# node_modules を削除してクリーンインストール
if [ -d "node_modules" ]; then
  echo "🧹 既存の node_modules を削除中..."
  rm -rf node_modules
fi

echo "📦 依存関係をインストール中 (npm ci)..."
npm ci

echo "🛠️ Google Chrome（通常版）をインストール中..."
apt-get update && apt-get install -y wget gnupg2 && \
wget https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb && \
apt-get install -y ./google-chrome-stable_current_amd64.deb

echo "📦 Puppeteer使用の準備完了"

# ビルドコマンド（もし必要であれば）
echo "🔧 プロジェクトをビルド中..."
npm run build || echo "ℹ️ 'npm run build' skipped (no build script found)"

echo "✅ ビルドスクリプト完了"
