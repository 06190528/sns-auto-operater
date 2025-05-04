import * as admin from "firebase-admin";
import { TwitterAccountAllInfo } from "../src/types";

/**
 * 抽象アカウントクラス
 * 全ての自動投稿アカウントの基底クラスとなる
 */
export abstract class AbstractAccount {
  /**
   * アカウント情報
   */
  protected accountInfo: TwitterAccountAllInfo | null = null;

  /**
   * アカウントのメールアドレス
   */
  protected email: string;

  /**
   * コンストラクタ
   * @param email アカウントのメールアドレス
   */
  constructor(email: string) {
    this.email = email;
  }

  /**
   * アカウント情報を初期化する
   * @returns 初期化が成功したかどうか
   */
  async initialize(): Promise<boolean> {
    try {
      this.accountInfo = await TwitterAccountAllInfo.init(this.email);
      return !!this.accountInfo;
    } catch (error) {
      console.error(
        `アカウント ${this.email} の初期化中にエラーが発生しました:`,
        error
      );
      return false;
    }
  }

  /**
   * 投稿を行うための抽象メソッド
   * 継承先で実装する必要がある
   * @param content 投稿内容
   * @returns 投稿が成功したかどうか
   */
  abstract post(content: string): Promise<boolean>;

  /**
   * アカウント情報を取得する
   * @returns アカウント情報
   */
  getAccountInfo(): TwitterAccountAllInfo | null {
    return this.accountInfo;
  }
}
