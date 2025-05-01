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

/**
 * 安全なIDからメールアドレスを復元する
 * createSafeIdの逆変換
 *
 * @param safeId 安全なID文字列
 * @returns 元のメールアドレス
 */
export function getEmailFromSafeId(safeId: string): string {
  if (!safeId) return "";

  try {
    // Base64デコード前に変換を元に戻す
    let base64 = safeId.replace(/-/g, "+").replace(/_/g, "/");

    // パディングを復元（必要な場合）
    // Base64は4文字ごとにパディングが必要なので、長さを4の倍数に調整
    while (base64.length % 4) {
      base64 += "=";
    }

    // Base64デコード
    const email = Buffer.from(base64, "base64").toString();
    return email;
  } catch (error) {
    console.error("Failed to decode safeId:", error);
    return "";
  }
}
