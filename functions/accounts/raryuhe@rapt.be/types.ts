/**
 * 新人女優情報の型定義
 */
export interface NewActress {
  name: string;
  studio: string;
  releaseDate: string;
  productNumber: string;
  likesCount: string;
  workTitle: string;
  imageUrl: string;
}

/**
 * 新人女優情報のレスポンス配列
 */
export type NewActressResponse = NewActress[];
