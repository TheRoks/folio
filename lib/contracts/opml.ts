export type OpmlFeed = {
  url: string;
  title: string;
  siteUrl: string | null;
  folder: string | null;
};

export type OpmlDocument = { feeds: OpmlFeed[]; invalid: number; duplicates: number };
