// import * as admin from "firebase-admin";
// import { AbstractAccount } from "../abstractAccount";
// import {
//   NewActress,
//   NewActressResponse,
//   DmmApiResponse,
//   DmmActressInfo,
//   DmmAffiliateInfo,
// } from "./types";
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

//       // 新人女優情報を取得
//       const newActresses = await this.fetchNewActresses();

//       //firestoreに保存したデータと被っていない女優のみ(未投稿)だけを選別
//       // 今月のデータを取得
//       const today = new Date();
//       const currentYear = today.getFullYear();
//       const currentMonth = today.getMonth() + 1; // JavaScriptの月は0から始まるため+1

//       // 今月すでに投稿した女優のデータを取得
//       const postedActresses = await this.getPostsByMonth(
//         currentYear,
//         currentMonth
//       );
//       console.log(`今月すでに投稿した女優: ${JSON.stringify(postedActresses)}`);

//       // 投稿済み女優の名前リストを作成
//       const postedActressNames = postedActresses.map(
//         (item) => item.actress.name
//       );
//       console.log(`投稿済み女優名: ${postedActressNames.join(", ")}`);

//       // 未投稿の女優のみをフィルタリング
//       const unpostedActresses = newActresses.filter(
//         (actress) => !postedActressNames.includes(actress.name)
//       );
//       console.log(`未投稿の女優: ${unpostedActresses.length}人`);

//       // 未投稿の女優から1人選択（投稿がない場合はスキップ）
//       if (unpostedActresses.length === 0) {
//         console.log("今月未投稿の新人女優はいません");
//         return true; // 処理成功として終了
//       }

//       const unReplyNewActresses: NewActress[] = unpostedActresses.slice(0, 1); // 最初の一つだけ返す
//       console.log(`未投稿の女優: ${JSON.stringify(unReplyNewActresses)}`);

//       //プライベートtweetWithImageUrls関数を呼ぶ、成功したもののtweetIdと女優情報を配列に入れる
//       const tweetedNewActressesWithTweetIds: {
//         tweetId: string;
//         actress: NewActress;
//       }[] = [];

//       for (const actress of unReplyNewActresses) {
//         //コンテンツをAIを用いて生成する
//         const dmmActressInfo = await this.fetchActressInfo(actress.name);
//         const content = await this.generateContent(actress, dmmActressInfo);
//         console.log(`生成されたコンテンツ: ${content}`);

//         // 両方のソースから画像URLを収集
//         const imageUrls = this.collectImageUrls(actress, dmmActressInfo);
//         const tweetResult = (await this.tweetWithImageUrls(
//           content,
//           imageUrls
//         )) as TweetResult;

//         console.log(`tweetResult: ${JSON.stringify(tweetResult)}`);

//         if (tweetResult.success) {
//           tweetedNewActressesWithTweetIds.push({
//             tweetId: tweetResult.tweetId,
//             actress: actress, // 正しい形式でデータを格納
//           });
//         }
//       }

//       //帰ってきた女優のみをfirestoreに保存、成功したtweetIdからアフィリエイト(管熟女アカウント)にリプライさせる
//       for (const tweetedNewActressWithTweetId of tweetedNewActressesWithTweetIds) {
//         // 保存するデータを準備
//         // savePostToFirestoreは内部でこれを展開するので、
//         // actress フィールドを明示的に指定して、その中に NewActress データを入れる
//         const dataToSave = {
//           actress: tweetedNewActressWithTweetId.actress,
//         };

//         const saved = await this.savePostToFirestore(
//           tweetedNewActressWithTweetId.tweetId,
//           dataToSave // 修正: actressオブジェクトを含むオブジェクトを渡す
//         );

//         if (saved) {
//           console.log(
//             `${tweetedNewActressWithTweetId.actress.name}を保存しました`
//           );

//           //アフィリエイトのリプライを作成する
//           //onRequestのリプライ関数を呼ぶ
//         }
//       }

//       return true;
//     } catch (error) {
//       console.error("投稿中にエラーが発生しました:", error);
//       return false;
//     }
//   }

//   /**
//    * 新人女優の情報を取得する
//    * @returns 新人女優の情報のリスト
//    */
//   async fetchNewActresses(): Promise<NewActressResponse> {
//     try {
//       // 現在の年月を取得
//       const now = new Date();
//       const year = now.getFullYear();
//       const month = now.getMonth(); // JavaScript の月は 0 から始まるため +1

//       // 2桁の月表記を作成（例: 5 → 05）
//       const paddedMonth = String(month).padStart(2, "0");

//       // メインのスクレイピング用URL
//       const mainUrl = `https://av.zetsubou.org/all-of-newface-${year}/${paddedMonth}/`;

//       console.log(`新人女優情報を取得します: ${mainUrl}`);

//       try {
//         // メインURLでスクレイピングを試行
//         const { htmlContent } = await this.scrapeWebsite(mainUrl);
//         const actressData = this.extractActressData(htmlContent);

//         if (actressData.length > 0) {
//           return actressData;
//         }

//         throw new Error("メインURLからデータを取得できませんでした");
//       } catch (mainError) {
//         console.error(
//           "メインページからのスクレイピングに失敗しました:",
//           mainError
//         );

//         // 代替URLを試してみる (パターン1)
//         const altUrl1 = `https://av.zetsubou.org/category/newface/newface${year}${paddedMonth}/`;
//         console.log(`代替URL1で試行: ${altUrl1}`);

//         try {
//           const { htmlContent } = await this.scrapeWebsite(altUrl1);
//           const actressData = this.extractActressData(htmlContent);

//           if (actressData.length > 0) {
//             return actressData;
//           }

//           throw new Error("代替URL1からデータを取得できませんでした");
//         } catch (altError1) {
//           console.error(
//             "代替URL1からのスクレイピングに失敗しました:",
//             altError1
//           );

//           // 代替URLを試してみる (パターン2 - 月の部分を数字のみに)
//           const altUrl2 = `https://av.zetsubou.org/all-of-newface-${year}/${month}/`;
//           console.log(`代替URL2で試行: ${altUrl2}`);

//           try {
//             const { htmlContent } = await this.scrapeWebsite(altUrl2);
//             const actressData = this.extractActressData(htmlContent);

//             if (actressData.length > 0) {
//               return actressData;
//             }

//             throw new Error("代替URL2からデータを取得できませんでした");
//           } catch (altError2) {
//             console.error(
//               "代替URL2からのスクレイピングに失敗しました:",
//               altError2
//             );

//             // 最後の手段として、より一般的なカテゴリページも試す
//             const generalUrl = `https://av.zetsubou.org/category/newface/`;
//             console.log(`一般カテゴリURLで試行: ${generalUrl}`);

//             try {
//               const { htmlContent } = await this.scrapeWebsite(generalUrl);
//               const actressData = this.extractActressData(htmlContent);

//               if (actressData.length > 0) {
//                 return actressData;
//               }

//               // すべての試行が失敗した場合は空配列を返す
//               console.error("すべてのURLからデータを取得できませんでした");
//               return [];
//             } catch (generalError) {
//               console.error(
//                 "一般カテゴリからのスクレイピングに失敗しました:",
//                 generalError
//               );
//               return [];
//             }
//           }
//         }
//       }
//     } catch (error) {
//       console.error("新人女優情報取得中にエラーが発生しました:", error);
//       // エラーが発生した場合は空の配列を返す
//       return [];
//     }
//   }

//   /**
//    * 指定されたURLからウェブサイトをスクレイプする
//    * @param url スクレイプするURL
//    * @returns HTMLコンテンツとファイルパス
//    */
//   private async scrapeWebsite(url: string): Promise<{ htmlContent: string }> {
//     try {
//       console.log(`Fetching HTML from ${url}...`);

//       // ブラウザをエミュレートするヘッダーを設定
//       const headers = {
//         "User-Agent":
//           "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
//         Accept:
//           "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
//         "Accept-Language": "ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7",
//         Connection: "keep-alive",
//         "Upgrade-Insecure-Requests": "1",
//         "Cache-Control": "max-age=0",
//       };

//       const response = await axios.get(url, { headers });
//       console.log(`HTML content fetched successfully from ${url}`);

//       return { htmlContent: response.data };
//     } catch (error) {
//       console.error("Error scraping website:", error);
//       throw error;
//     }
//   }

//   /**
//    * HTMLコンテンツから女優データを抽出する
//    * @param htmlContent HTMLコンテンツ
//    * @returns 女優データの配列
//    */
//   private extractActressData(htmlContent: string): NewActressResponse {
//     const $ = cheerio.load(htmlContent);
//     const actresses: NewActress[] = [];

//     // まず、h4要素から女優名を検索する方法を試す
//     try {
//       // h4要素を探して女優名を取得
//       $("h4").each((i, element) => {
//         try {
//           // h4から女優名を取得
//           const actressName = $(element).text().trim();

//           // 女優名セクションでない場合はスキップ
//           if (
//             !actressName ||
//             actressName.includes("作品紹介") ||
//             actressName.includes("無料サンプル")
//           ) {
//             return;
//           }

//           // h4の後にあるbox-dateクラスを探す
//           const boxDate = $(element).nextAll(".box-date").first();

//           if (boxDate.length) {
//             // 発売日を抽出
//             const boxDateText = boxDate.html() || "";
//             const releaseDate =
//               boxDateText.match(/配信開始日：(\d{4}\/\d{2}\/\d{2})/)?.[1] || "";

//             // 品番を抽出
//             const productNumber =
//               boxDateText.match(/型番：([a-z0-9_-]+)/i)?.[1] || "";

//             // いいね数を抽出
//             const likesCount = boxDate.find(".red").text() || "0";

//             // スタジオ名を取得（h4の前のh3要素）
//             let studio = "";
//             const prevH3 = $(element).prevAll("h3").first();
//             if (prevH3.length) {
//               studio = prevH3.text().trim();
//             }

//             // 作品タイトル（box21-styleクラス内）
//             let workTitle = "";
//             const box21Style = $(element)
//               .nextAll(".box21-l")
//               .first()
//               .find(".box21-style");
//             if (box21Style.length) {
//               workTitle = box21Style.text().trim();
//             }

//             // 画像URLを取得
//             const imageUrl =
//               $(element).nextAll(".box21-l").first().find("img").attr("src") ||
//               "";

//             actresses.push({
//               name: actressName,
//               studio,
//               releaseDate,
//               productNumber,
//               likesCount,
//               workTitle,
//               imageUrl,
//             });
//           }
//         } catch (error) {
//           console.error("Error parsing actress data:", error);
//         }
//       });

//       // h4要素からデータが取得できた場合はそれを返す
//       if (actresses.length > 0) {
//         console.log(
//           `h4セレクタで${actresses.length}件の新人女優情報を取得しました`
//         );
//         return actresses;
//       }
//     } catch (h4Error) {
//       console.error("h4要素からのデータ抽出に失敗:", h4Error);
//     }

//     // h4からデータが取得できなかった場合は、代替のセレクタパターンを試す
//     try {
//       // サイトの記事一覧から抽出を試みる
//       // 複数のセレクタパターンを試して記事を見つける
//       const possibleSelectors = [
//         ".entry-card-wrap",
//         "article.post",
//         ".archive-entry",
//         ".article",
//         ".post-list-item",
//       ];

//       // すべてのセレクタを試す
//       for (const selector of possibleSelectors) {
//         console.log(`セレクタを試行: ${selector}`);
//         let found = false;

//         $(selector).each((i: number, elem: any) => {
//           try {
//             found = true;

//             // タイトルを取得するための複数の候補セレクタ
//             const titleSelectors = [
//               ".entry-card-title",
//               ".entry-title",
//               "h2",
//               "h3",
//               ".post-title",
//             ];
//             let title = "";

//             for (const ts of titleSelectors) {
//               const t = $(elem).find(ts).text().trim();
//               if (t) {
//                 title = t;
//                 break;
//               }
//             }

//             // 内容を取得するための複数の候補セレクタ
//             const contentSelectors = [
//               ".entry-card-content",
//               ".entry-content",
//               ".post-content",
//               ".content",
//             ];
//             let content = "";

//             for (const cs of contentSelectors) {
//               const c = $(elem).find(cs).text().trim();
//               if (c) {
//                 content = c;
//                 break;
//               }
//             }

//             // 画像を取得するための複数の候補セレクタ
//             const imageSelectors = [
//               "img",
//               ".entry-card-thumb-image",
//               ".thumbnail img",
//             ];
//             let imageUrl = "";

//             for (const is of imageSelectors) {
//               const img =
//                 $(elem).find(is).attr("src") ||
//                 $(elem).find(is).attr("data-src") ||
//                 "";
//               if (img) {
//                 imageUrl = img;
//                 break;
//               }
//             }

//             // 記事が新人情報に関するものかチェック
//             const keywords = ["新人", "デビュー", "(AV|av|Av)女優", "新作"];
//             const now = new Date();
//             const year = now.getFullYear();
//             const month = now.getMonth() + 1;

//             // キーワードをタイトルやコンテンツで探す
//             const hasRelevantKeyword = keywords.some((keyword) => {
//               const regex = new RegExp(keyword, "i");
//               return regex.test(title) || regex.test(content);
//             });

//             if (
//               hasRelevantKeyword ||
//               title.includes(`${year}年`) ||
//               title.includes(`${month}月`)
//             ) {
//               // タイトルから名前を抽出試行
//               const nameMatch = title.match(/^([^\s]+)/);
//               const name = nameMatch ? nameMatch[1] : "不明";

//               // 作品タイトルはタイトルの残りの部分
//               const workTitle = title.replace(name, "").trim() || title;

//               // メーカー/スタジオ情報の抽出試行
//               let studio = "不明";
//               const studioPatterns = [
//                 /メーカー[:：]\s*([^,\n]+)/i,
//                 /制作[:：]\s*([^,\n]+)/i,
//                 /スタジオ[:：]\s*([^,\n]+)/i,
//                 /maker[:：]\s*([^,\n]+)/i,
//               ];

//               for (const pattern of studioPatterns) {
//                 const match = content.match(pattern);
//                 if (match && match[1]) {
//                   studio = match[1].trim();
//                   break;
//                 }
//               }

//               // 発売日情報の抽出試行
//               let releaseDate = `${year}/${String(month).padStart(2, "0")}/01`;
//               const datePatterns = [
//                 /(\d{4}[\/\-\.年]\d{1,2}[\/\-\.月]\d{1,2})/,
//                 /発売日[:：]\s*(\d{4}[\/\-\.年]\d{1,2}[\/\-\.月]\d{1,2})/i,
//                 /リリース[:：]\s*(\d{4}[\/\-\.年]\d{1,2}[\/\-\.月]\d{1,2})/i,
//               ];

//               for (const pattern of datePatterns) {
//                 const match = content.match(pattern);
//                 if (match && match[1]) {
//                   releaseDate = match[1]
//                     .replace(/[年月日]/g, "/")
//                     .replace(/\/$/g, "");
//                   break;
//                 }
//               }

//               // 品番情報の抽出試行
//               let productNumber = "不明";
//               const productPatterns = [
//                 /品番[:：]\s*([A-Za-z0-9\-]+)/i,
//                 /番号[:：]\s*([A-Za-z0-9\-]+)/i,
//                 /商品番号[:：]\s*([A-Za-z0-9\-]+)/i,
//               ];

//               for (const pattern of productPatterns) {
//                 const match = content.match(pattern);
//                 if (match && match[1]) {
//                   productNumber = match[1].trim();
//                   break;
//                 }
//               }

//               // いいね数の抽出試行
//               let likesCount = "0";
//               const likesPatterns = [
//                 /(\d+)\s*いいね/i,
//                 /いいね\s*(\d+)/i,
//                 /(\d+)\s*likes/i,
//               ];

//               for (const pattern of likesPatterns) {
//                 const match = content.match(pattern);
//                 if (match && match[1]) {
//                   likesCount = match[1].trim();
//                   break;
//                 }
//               }

//               // データを追加
//               actresses.push({
//                 name,
//                 studio,
//                 releaseDate,
//                 productNumber,
//                 likesCount,
//                 workTitle,
//                 imageUrl,
//               });
//             }
//           } catch (parseError) {
//             console.error("エントリのパース中にエラー:", parseError);
//           }
//         });

//         // 何かデータが見つかったら終了
//         if (found && actresses.length > 0) {
//           console.log(
//             `代替セレクタで${actresses.length}件の新人女優情報を取得しました`
//           );
//           return actresses;
//         }
//       }
//     } catch (alternativeError) {
//       console.error("代替セレクタからのデータ抽出に失敗:", alternativeError);
//     }

//     // 両方の方法でデータが取得できなかった場合は空の配列を返す
//     console.log("データを抽出できませんでした");
//     return [];
//   }

//   /**
//    * 画像URLを収集する関数
//    * NewActressとDmmActressInfoから画像URLを収集する
//    * @param actress 新人女優情報
//    * @param dmmActressInfo DMM API女優情報
//    * @returns 有効な画像URLの配列
//    */
//   private collectImageUrls(
//     actress: NewActress,
//     dmmActressInfo: DmmActressInfo | null
//   ): string[] {
//     const imageUrls: string[] = [];

//     // DMMActressInfoからの画像URLを追加
//     if (dmmActressInfo?.imageURL?.large) {
//       imageUrls.push(dmmActressInfo.imageURL.large);
//     }
//     // NewActressからの画像URLを追加
//     if (actress.imageUrl && actress.imageUrl.trim() !== "") {
//       imageUrls.push(actress.imageUrl);
//     }

//     // 重複を除去
//     const uniqueUrls = [...new Set(imageUrls)];

//     console.log(`収集した画像URL数: ${uniqueUrls.length}`);
//     return uniqueUrls;
//   }

//   /**
//    * 画像の有無に応じてプロンプトを生成する関数
//    * @param actress 新人女優情報
//    * @param dmmActressInfo DMM API女優情報
//    * @param hasImages 画像があるかどうか
//    * @returns 生成されたプロンプト
//    */
//   private buildGeminiPrompt(
//     actress: NewActress,
//     dmmActressInfo: DmmActressInfo | null,
//     hasImages: boolean
//   ): string {
//     // 発売日が今日かどうか確認
//     let isReleasedToday = false;
//     let releaseDateText = "";

//     if (actress.releaseDate) {
//       try {
//         const parsedReleaseDate = parseDate(actress.releaseDate);
//         if (parsedReleaseDate) {
//           const today = new Date();

//           isReleasedToday =
//             parsedReleaseDate.getDate() === today.getDate() &&
//             parsedReleaseDate.getMonth() === today.getMonth() &&
//             parsedReleaseDate.getFullYear() === today.getFullYear();

//           releaseDateText = isReleasedToday
//             ? "本日発売"
//             : `${actress.releaseDate}発売`;
//         } else {
//           releaseDateText = `${actress.releaseDate}発売`;
//         }
//       } catch (error) {
//         console.error(
//           `発売日のパースに失敗しました: ${actress.releaseDate}`,
//           error
//         );
//         releaseDateText = actress.releaseDate
//           ? `${actress.releaseDate}発売`
//           : "発売日情報あり";
//       }
//     } else {
//       releaseDateText = "発売日未定";
//     }

//     // 発売日についての指示文
//     const releaseDateInstruction = isReleasedToday
//       ? "- 「本日発売」「今日リリース」などと言及してください"
//       : actress.releaseDate
//       ? `- 発売日(${actress.releaseDate})について触れてください`
//       : "- 発売日については触れなくても構いません";

//     // DMM情報を追加
//     let dmmInfo = "";
//     if (dmmActressInfo) {
//       dmmInfo = `
// ・バスト: ${dmmActressInfo.bust || "不明"}${
//         dmmActressInfo.cup ? `(${dmmActressInfo.cup}カップ)` : ""
//       }
// ・ウエスト: ${dmmActressInfo.waist || "不明"}
// ・ヒップ: ${dmmActressInfo.hip || "不明"}
// ・身長: ${dmmActressInfo.height || "不明"}
// ・生年月日: ${dmmActressInfo.birthday || "不明"}`;
//     }

//     // 画像有無で指示を変更
//     const imageInstruction = hasImages
//       ? "- 提供された画像から女優の特徴（髪型、表情、雰囲気など）を具体的に描写してください"
//       : "";

//     // Gemini用のプロンプトを構築
//     return `
// 新人AV女優について以下の情報を元にして、魅力的なツイート文章（150文字以内）を作成してください。
// 専門家として自分の視点からその女優を紹介するようなトーンにしてください。適宜改行を入れてください.

// 【女優情報】
// ・名前: ${actress.name}
// ・所属スタジオ: ${actress.studio}
// ・作品タイトル: ${actress.workTitle || "不明"}${dmmInfo}

// 【ツイート例】
// 「注目の新人#${
//       actress.name
//     } さんデビュー作が配信開始！スレンダーボディと愛らしい笑顔が特徴的。初々しさを残しつつも、情熱的な表現力に驚きました！！。 #新人AV女優」

// 【注意点】
// - ハッシュタグ #${actress.name} を必ず含めてください
// - 必ず150文字以内にしてください
// ${releaseDateInstruction}
// ${imageInstruction}
// - 専門家として自分の言葉で評価するトーンにしてください
// - 過度に露骨な表現は避けてください
// - 最後に #新人AV女優 のハッシュタグを入れてください
// - 必ず適宜改行を入れてください
// `;
//   }

//   /**
//    *
//    * 新人女優の情報に基づいてツイート内容を生成する
//    * @param actress 新人女優情報
//    * @param dmmActressInfo DMM API女優情報
//    * @returns 生成されたツイート内容
//    */
//   async generateContent(
//     actress: NewActress,
//     dmmActressInfo: DmmActressInfo | null
//   ): Promise<string> {
//     if (!this.geminiApiKey) {
//       console.error("Gemini APIキーが設定されていません");
//       return this.getDefaultContent(actress);
//     }

//     try {
//       if (!this.twitterAccountInfo || !this.twitterAccountInfo.twitterApi) {
//         console.error("アカウント情報が初期化されていません");
//         return this.getDefaultContent(actress);
//       }

//       // 画像URLを収集
//       const imageUrls = this.collectImageUrls(actress, dmmActressInfo);
//       const hasImages = imageUrls.length > 0;

//       // プロンプトを生成
//       const prompt = this.buildGeminiPrompt(actress, dmmActressInfo, hasImages);

//       console.log(`プロンプト生成完了 (画像${hasImages ? "あり" : "なし"})`);

//       let content: string | null;

//       // 画像の有無に応じてAPI関数を使い分け
//       if (hasImages) {
//         console.log(
//           `画像ありでGemini API呼び出し (画像数: ${imageUrls.length})`
//         );
//         content = await generateWithGeminiWithImagesUrls(
//           prompt,
//           imageUrls,
//           this.geminiApiKey
//         );
//       } else {
//         console.log("画像なしでGemini API呼び出し");
//         content = await generateWithGemini(prompt, this.geminiApiKey);
//       }

//       // 生成された内容がない場合はデフォルトコンテンツを返す
//       if (!content) {
//         console.error("コンテンツの生成に失敗しました");
//         return this.getDefaultContent(actress);
//       }

//       // 文字数制限（280文字）を超えないように調整
//       return content.length > 280 ? content.substring(0, 277) + "..." : content;
//     } catch (error) {
//       console.error("コンテンツ生成中にエラーが発生しました:", error);
//       return this.getDefaultContent(actress);
//     }
//   }

//   /**
//    * デフォルトのツイート内容を生成する
//    * @param actress 新人女優情報
//    * @returns デフォルトのツイート内容
//    */
//   private getDefaultContent(actress: NewActress): string {
//     // 発売日がnullまたは無効な形式の場合は今日の日付を使用
//     let releaseDate = new Date();

//     if (actress.releaseDate) {
//       try {
//         const parsedDate = parseDate(actress.releaseDate);
//         if (parsedDate) {
//           releaseDate = parsedDate;
//         }
//       } catch (error) {
//         // パース失敗時は今日の日付を使用（すでに設定済み）
//         console.error(
//           `発売日のパースに失敗しました: ${actress.releaseDate}`,
//           error
//         );
//       }
//     }

//     const today = new Date();

//     // 発売日が今日かどうかチェック
//     const isReleasedToday =
//       releaseDate.getDate() === today.getDate() &&
//       releaseDate.getMonth() === today.getMonth() &&
//       releaseDate.getFullYear() === today.getFullYear();

//     const releaseDateText = isReleasedToday
//       ? "本日発売"
//       : `${actress.releaseDate || "発売日未定"}発売`;

//     return `注目の新人 #${
//       actress.name
//     } さんの${releaseDateText}作品を紹介します！${
//       actress.studio
//     }からデビュー。${
//       actress.workTitle ? `「${actress.workTitle}」` : ""
//     } 新たな才能の登場に期待しましょうや！ #新人AV女優`;
//   }

//   /**
//    * 指定した月のFirestoreのpostsからレコードを取得する
//    * @param year 年（例: 2025）
//    * @param month 月（1-12）
//    * @returns 指定した月の投稿データの配列
//    */
//   private async getPostsByMonth(
//     year: number,
//     month: number
//   ): Promise<Array<{ tweetId: string; actress: NewActress }>> {
//     try {
//       if (!year || !month || month < 1 || month > 12) {
//         throw new Error("有効な年月を指定してください");
//       }

//       // Firestoreからデータを取得するためのクエリを構築
//       const safeId = createSafeId(this.email);
//       const postsRef = admin
//         .firestore()
//         .collection("email_accounts")
//         .doc(safeId)
//         .collection("posts");

//       // 指定した月の開始日と終了日を作成
//       const startDate = new Date(year, month - 1, 1); // month - 1 は JavaScript の月が0から始まるため
//       const endDate = new Date(year, month, 0); // 翌月の0日 = 当月の末日
//       endDate.setHours(23, 59, 59, 999); // 月末の終了時刻に設定

//       // createdAtタイムスタンプで範囲検索
//       const snapshots = await postsRef
//         .where("createdAt", ">=", admin.firestore.Timestamp.fromDate(startDate))
//         .where("createdAt", "<=", admin.firestore.Timestamp.fromDate(endDate))
//         .orderBy("createdAt", "desc")
//         .get();

//       if (snapshots.empty) {
//         console.log(`${year}年${month}月のデータは見つかりませんでした`);
//         return [];
//       }

//       // データをフォーマットして返す
//       const results: Array<{ tweetId: string; actress: NewActress }> = [];
//       snapshots.forEach((doc) => {
//         const data = doc.data();
//         console.log(`data: ${JSON.stringify(data)}`);
//         results.push({
//           tweetId: data.tweetId,
//           actress: data.actress as NewActress,
//         });
//       });

//       console.log(
//         `${year}年${month}月のデータを${results.length}件取得しました`
//       );
//       return results;
//     } catch (error) {
//       console.error("指定した月のデータ取得中にエラーが発生しました:", error);
//       return [];
//     }
//   }

//   async fetchActressInfo(actressName: string): Promise<DmmActressInfo | null> {
//     try {
//       // 環境変数が設定されているか確認
//       if (!this.dmmAffiliateInfo) {
//         console.error("DMM API認証情報が設定されていません");
//         throw new Error("API認証情報が不足しています");
//       }

//       // APIエンドポイントURL
//       const apiUrl = `https://api.dmm.com/affiliate/v3/ActressSearch`;

//       // パラメータ
//       const params = {
//         api_id: this.dmmAffiliateInfo.api_id,
//         affiliate_id: this.dmmAffiliateInfo.affiliate_id,
//         keyword: encodeURIComponent(actressName),
//         output: "json",
//       };

//       // URLパラメータの構築
//       const queryString = Object.entries(params)
//         .map(([key, value]) => `${key}=${value}`)
//         .join("&");

//       // API呼び出し
//       const response = await axios.get<DmmApiResponse>(
//         `${apiUrl}?${queryString}`
//       );

//       // レスポンスチェック
//       if (
//         response.data.result.status !== "200" ||
//         !response.data.result.actress ||
//         response.data.result.actress.length === 0
//       ) {
//         console.error("女優情報が取得できませんでした", response.data);
//         throw new Error("女優情報が見つかりませんでした");
//       }

//       // 最初の女優情報を取得
//       const actressInfo = response.data.result.actress[0] as DmmActressInfo;

//       console.log(`女優情報を取得しました: ${JSON.stringify(actressInfo)}`);
//       return actressInfo;
//     } catch (error) {
//       console.error("DMM APIでの女優情報取得中にエラーが発生しました:", error);
//       // エラー時はダミーデータを返す
//       return null;
//     }
//   }
// }
