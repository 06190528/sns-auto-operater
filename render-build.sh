#!/usr/bin/env bash
# exit on error
set -o errexit

# クリーンアップとデバッグ情報
echo "クリーンアップと環境情報の表示..."
echo "Node version: $(node -v)"
echo "NPM version: $(npm -v)"

# npmキャッシュをクリアして依存関係の問題を解決
echo "NPMキャッシュをクリア中..."
npm cache clean --force

# 既存のnode_modules削除（もし存在すれば）
if [ -d "node_modules" ]; then
  echo "既存のnode_modulesディレクトリを削除中..."
  rm -rf node_modules
fi

# 依存関係をインストール - 高速な方法を使用
echo "依存関係をインストール中..."
npm ci || npm install

# 必要なpuppeteer関連パッケージが確実にインストールされているか確認
echo "puppeteer-extraと拡張プラグインの確認とインストール..."
npm list puppeteer-extra || npm install puppeteer-extra --save
npm list puppeteer-extra-plugin-stealth || npm install puppeteer-extra-plugin-stealth --save
npm list puppeteer-extra-plugin-anonymize-ua || npm install puppeteer-extra-plugin-anonymize-ua --save

# ビルド
echo "プロジェクトをビルド中..."
npm run build

# Puppeteer関連の設定
echo "Puppeteer設定を構成中..."
# Ensure the Puppeteer cache directory exists
PUPPETEER_CACHE_DIR=/opt/render/.cache/puppeteer
mkdir -p $PUPPETEER_CACHE_DIR

# Install Puppeteer and download Chrome
echo "Puppeteerとブラウザをインストール中..."
npx puppeteer browsers install chrome

# Store/pull Puppeteer cache with build cache
if [[ ! -d $PUPPETEER_CACHE_DIR ]]; then 
  echo "...Copying Puppeteer Cache from Build Cache"
  # Copying from the actual path where Puppeteer stores its Chrome binary
  cp -R /opt/render/project/src/.cache/puppeteer/chrome/ $PUPPETEER_CACHE_DIR
else 
  echo "...Storing Puppeteer Cache in Build Cache"
  cp -R $PUPPETEER_CACHE_DIR /opt/render/project/src/.cache/puppeteer/chrome/
fi

echo "ビルドスクリプト完了" 