/**
 * メールアドレスから安全なIDを生成する
 * 一意性を保ちつつファイル名やパスとして使用できる文字列に変換する
 *
 * @param email メールアドレス
 * @returns 安全なID文字列
 */
export function createSafeId(email: string): string {
  if (!email) return "";

  // Base64エンコーディングを使用して一意性を保つ
  // URLセーフなBase64（+を-に、/を_に置換）
  const base64 = Buffer.from(email)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, ""); // パディングの=を削除

  return base64;
}
