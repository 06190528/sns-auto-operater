#!/bin/bash

# カラー設定
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 開始メッセージ
echo -e "${GREEN}=== Twitterボット デプロイスクリプト ===${NC}"
echo -e "${YELLOW}GitHubにプッシュしてRenderにデプロイします${NC}"
echo ""

# 現在のブランチを取得
CURRENT_BRANCH=$(git branch --show-current)
echo -e "現在のブランチ: ${YELLOW}${CURRENT_BRANCH}${NC}"

# 変更をステージング
echo -e "${GREEN}1. 変更をステージングします...${NC}"
git add .
echo "✓ 完了"

# 変更があるか確認
if [[ -z $(git status -s) ]]; then
  echo -e "${YELLOW}変更はありません。コミットをスキップします。${NC}"
else
  # コミットメッセージを取得
  echo -e "${GREEN}2. コミットメッセージを入力してください:${NC}"
  read -p "> " COMMIT_MESSAGE
  
  if [[ -z "$COMMIT_MESSAGE" ]]; then
    COMMIT_MESSAGE="Update project $(date '+%Y-%m-%d %H:%M:%S')"
    echo -e "コミットメッセージが空のため、デフォルトメッセージを使用: ${YELLOW}${COMMIT_MESSAGE}${NC}"
  fi
  
  # コミット
  echo -e "${GREEN}コミットしています...${NC}"
  git commit -m "$COMMIT_MESSAGE"
  echo "✓ 完了"
fi

# リモート一覧を取得
echo -e "${GREEN}3. リモートリポジトリ一覧:${NC}"
git remote -v

# プッシュ先のリモートを選択
echo -e "${GREEN}4. プッシュ先のリモート名を入力してください（例: sns-auto-operater）:${NC}"
read -p "> " REMOTE_NAME

if [[ -z "$REMOTE_NAME" ]]; then
  REMOTE_NAME="sns-auto-operater"
  echo -e "リモート名が空のため、デフォルト値を使用: ${YELLOW}${REMOTE_NAME}${NC}"
fi

# ブランチ名を確認
echo -e "${GREEN}5. プッシュするブランチ名を入力してください（デフォルト: ${CURRENT_BRANCH}）:${NC}"
read -p "> " BRANCH_NAME

if [[ -z "$BRANCH_NAME" ]]; then
  BRANCH_NAME=$CURRENT_BRANCH
  echo -e "ブランチ名が空のため、現在のブランチを使用: ${YELLOW}${BRANCH_NAME}${NC}"
fi

# GitHubにプッシュ
echo -e "${GREEN}6. ${REMOTE_NAME}の${BRANCH_NAME}ブランチにプッシュしています...${NC}"
git push $REMOTE_NAME $BRANCH_NAME

if [ $? -eq 0 ]; then
  echo "✓ GitHubへのプッシュが完了しました"
  
  # Renderの情報
  echo -e "\n${GREEN}=== Renderデプロイ情報 ===${NC}"
  echo -e "${YELLOW}以下のURLからRenderのデプロイ状況を確認できます:${NC}"
  echo -e "https://dashboard.render.com/"
  echo -e "\n${YELLOW}注: 自動デプロイが有効な場合、GitHubへのプッシュ後に自動的にデプロイが開始されます。${NC}"
else
  echo -e "${YELLOW}GitHubへのプッシュに失敗しました。エラーを確認してください。${NC}"
fi

echo -e "\n${GREEN}=== デプロイスクリプト完了 ===${NC}" 