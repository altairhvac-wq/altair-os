/**
 * Videos from the Altair Operating System YouTube channel that work out the
 * same number as one of our free tools, shown on that tool's page.
 *
 * Owner 2026-12-19: the business channel had no subscribers and few views.
 * The tool pages already get owners from Google who are reading about exactly
 * what the video covers, so each page shows its video below the tool (never
 * above it: the tool stays on the first screen) with a Subscribe link.
 *
 * Every video here is PUBLIC on the channel (checked 2026-12-19). Titles,
 * lengths and upload dates are YouTube's own; each description is a short
 * restatement of the video's own YouTube description. Imports nothing.
 */

export const BUSINESS_CHANNEL_URL = "https://www.youtube.com/channel/UCXdZpFi6MNVU1w4kSs1Tcww";
/** Opens the channel with YouTube's own "Subscribe?" prompt. */
export const BUSINESS_CHANNEL_SUBSCRIBE_URL = `${BUSINESS_CHANNEL_URL}?sub_confirmation=1`;

export type BusinessVideo = {
  readonly youtubeId: string;
  readonly title: string;
  /** One or two sentences: what the video works out. */
  readonly description: string;
  readonly seconds: number;
  /** ISO 8601 from YouTube. */
  readonly uploadDate: string;
};

export const BUSINESS_VIDEOS = {
  laborRate: {
    youtubeId: "0F8lDCA5XIs",
    title: "What Should Your HVAC Labor Rate Really Be? (The Real Math)",
    description:
      "A labor rate built from one shop's own costs, worked out on paper: wage, burden, the hours you pay for but cannot bill, and overhead, to a break-even rate and a rate that keeps a 20% margin.",
    seconds: 252,
    uploadDate: "2026-11-24T10:53:51-08:00",
  },
  flatRate: {
    youtubeId: "n8LfK2f0hfc",
    title: "How to Build an HVAC Flat-Rate Price List (The Real Math)",
    description:
      "Flat-rate prices worked out line by line from a $121 labor rate: book hours times the rate, plus the part and its markup, and what after hours changes.",
    seconds: 337,
    uploadDate: "2026-12-04T07:00:16-08:00",
  },
  invoice: {
    youtubeId: "XptxZU9zAc4",
    title: "What to Put on an HVAC Invoice (and What Costs You Money)",
    description:
      "A finished service-call invoice, section by section, and the mistakes that cost you money when a line is missing. It uses the same sample invoice you can load in the builder on this page.",
    seconds: 374,
    uploadDate: "2026-12-11T07:00:34-08:00",
  },
  serviceCall: {
    youtubeId: "AhCfaN9OipA",
    title: "How to Price an HVAC Service Call (Without Losing Money on It)",
    description:
      "A service call fee worked out from your own labor rate instead of the shop down the road: what the fee covers, what the visit costs you, and what a free or cheap call loses.",
    seconds: 193,
    uploadDate: "2026-11-24T18:45:29-08:00",
  },
  breakEven: {
    youtubeId: "EWbCUQfuJBQ",
    title: "How Many Jobs Does Your HVAC Shop Need to Break Even? (Worked Out on Paper)",
    description:
      "One example shop's fixed costs, average job and job costs, worked out on paper to the number of jobs a month it needs before it earns anything, and what moves that number.",
    seconds: 197,
    uploadDate: "2026-11-24T19:05:36-08:00",
  },
  jobProfit: {
    youtubeId: "8ZJVhItzKA0",
    title: "Did That HVAC Job Actually Make Money? (Line by Line)",
    description:
      "A $2,500 job, paid in full, worked out line by line on paper: direct cost, gross profit, its share of overhead and the net profit left, then what a discount does to it.",
    seconds: 190,
    uploadDate: "2026-11-24T19:25:21-08:00",
  },
} as const satisfies Record<string, BusinessVideo>;

export type BusinessVideoKey = keyof typeof BUSINESS_VIDEOS;

/** "4:12" */
export const videoClock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** schema.org VideoObject for a video shown on `pageUrl`. */
export function buildBusinessVideoStructuredData(key: BusinessVideoKey, pageUrl: string, publisherName: string): Record<string, unknown> {
  const video = BUSINESS_VIDEOS[key];
  const minutes = Math.floor(video.seconds / 60);
  const seconds = video.seconds % 60;
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: video.title,
    description: video.description,
    thumbnailUrl: [`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`],
    uploadDate: video.uploadDate,
    duration: `PT${minutes}M${seconds}S`,
    embedUrl: `https://www.youtube.com/embed/${video.youtubeId}`,
    url: pageUrl,
    inLanguage: "en-US",
    publisher: { "@type": "Organization", name: publisherName },
  };
}
