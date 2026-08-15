export type ScrapedVideo = {
  kind: "video";
  id: string;
  url: string;
  desc: string;
  createTime: number;
  duration: number;
  cover: string;
  music: string;
  hashtags: string[];
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  author: ScrapedAuthor;
};

export type ScrapedAuthor = {
  uniqueId: string;
  nickname: string;
  avatar: string;
  signature: string;
  verified: boolean;
  followers: number;
  following: number;
  hearts: number;
  videoCount: number;
};

export type ScrapedProfile = { kind: "profile"; url: string; author: ScrapedAuthor };

export type Scraped = ScrapedVideo | ScrapedProfile;
