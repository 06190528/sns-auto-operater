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

/**
 * 日付を指定された形式の文字列に変換する
 * @param date 変換する日付オブジェクト（未指定の場合は現在日時）
 * @param format 日付の区切り文字 ('-' または '/')、デフォルトはハイフン
 * @returns 指定された形式の日付文字列
 */
export function formatDate(
  date: Date = new Date(),
  format: string = "-"
): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0"); // 月は0始まりなので+1
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}${format}${month}${format}${day}`;
}

/**
 * 文字列の日付を標準形式に変換する
 * YYYY/MM/DD または YYYY-MM-DD 形式の文字列を受け取り、Date オブジェクトに変換
 * @param dateStr 日付文字列（YYYY/MM/DD または YYYY-MM-DD 形式）
 * @returns Date オブジェクト、変換失敗時は null
 */
export function parseDate(dateStr: string): Date | null {
  if (!dateStr) return null;

  // YYYY/MM/DD形式をYYYY-MM-DD形式に変換（JavaScriptのDateコンストラクタのため）
  const normalizedDateStr = dateStr.replace(/\//g, "-");

  const date = new Date(normalizedDateStr);

  // 不正な日付の場合はnullを返す
  return isNaN(date.getTime()) ? null : date;
}

/**
 * 2つの日付を比較する
 * @param date1 比較する日付その1（Date オブジェクトまたは日付文字列）
 * @param date2 比較する日付その2（Date オブジェクトまたは日付文字列）
 * @returns date1 < date2 なら負の数、date1 = date2 なら 0、date1 > date2 なら正の数
 */
export function compareDates(
  date1: Date | string,
  date2: Date | string
): number {
  const d1 = typeof date1 === "string" ? parseDate(date1) : date1;
  const d2 = typeof date2 === "string" ? parseDate(date2) : date2;

  if (!d1 || !d2) {
    throw new Error("Invalid date format");
  }

  return d1.getTime() - d2.getTime();
}
