// import * as admin from "firebase-admin";
// import { AbstractAccount } from "../abstractAccount";

// import axios from "axios";
// import * as cheerio from "cheerio";
// import { formatDate, parseDate, createSafeId } from "../../src/utils/helpers";
// import { TweetResult } from "../../src/types";
// import {
//   generateWithGemini,
//   generateWithGeminiWithImagesUrls,
// } from "../../src/utils/gemini";

// /**
//  * おすすめの新人女優を投稿するアカウント
//  */
// export class RecommendedNewActressesAccount extends AbstractAccount {
//   /**
//    * コンストラクタ
//    */
//   constructor() {
//     // メールアドレスは固定
//     super("raryuhe@rapt.be");
//   }

//   /**
//    * 新人女優の情報を投稿する
//    * @returns 投稿が成功したかどうか
//    */
//   async post(): Promise<boolean> {
//     const canPostYet = await this.canPostNumber();
//     if (!canPostYet) {
//       console.log("投稿可能な日付ではありません");
//       return false;
//     }

//     try {
//       // アカウント初期化
//       const initialized = await this.initialize();
//       if (!initialized) {
//         console.error("アカウントの初期化に失敗しました");
//         return false;
//       }

//       return true;
//     } catch (error) {
//       console.error("投稿中にエラーが発生しました:", error);
//       return false;
//     }
//   }
// }
