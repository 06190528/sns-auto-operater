/**
 * メールアドレスから安全なIDを生成する
 * 一意性を保ちつつファイル名やパスとして使用できる文字列に変換する
 *
 * @param email メールアドレス
 * @returns 安全なID文字列
 */
export function createSafeId(email: string): string {
  if (!email) return "";

  // Base64エンコーディング（ブラウザ環境）
  // Unicode を正しく扱うため encodeURIComponent → unescape → btoa
  const base64 = btoa(unescape(encodeURIComponent(email)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, ""); // パディングの=を削除

  return base64;
}
