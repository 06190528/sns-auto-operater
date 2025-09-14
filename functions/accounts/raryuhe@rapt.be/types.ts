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

export interface DmmAffiliateInfo {
  affiliate_id: string;
  api_id: string;
}

export interface RakutenAffiliateInfo {
  affiliate_id: string;
  application_id: string;
  application_secret: string;
}

/**
 * 新人女優情報のレスポンス配列
 */
export type NewActressResponse = NewActress[];

/**
 * DMM API の女優情報のレスポンス型定義
 */
export interface DmmActressInfo {
  id: string;
  name: string;
  ruby: string;
  bust: string;
  cup?: string;
  waist: string;
  hip: string;
  height: string | null;
  birthday: string | null;
  blood_type: string | null;
  hobby: string | null;
  prefectures: string | null;
  imageURL?: {
    small: string;
    large: string;
  };
  listURL: {
    digital: string;
    monthly: string;
    ppm: string;
    mono: string;
    rental: string;
  };
}

/**
 * DMM API のレスポンス型定義
 */
export interface DmmApiResponse {
  request: {
    parameters: {
      [key: string]: string;
    };
  };
  result: {
    status: string;
    result_count: number;
    total_count: string;
    first_position: number;
    actress: DmmActressInfo[];
  };
}
