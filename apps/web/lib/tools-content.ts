/**
 * Copy for the free tool pages on /tools. Each page targets one search
 * ("hook checker", "engagement rate calculator", ...): the H1 and title carry
 * that phrase, the FAQ answers the questions people type around it.
 */
export type ToolSlug =
  | 'hook-checker'
  | 'viral-score'
  | 'engagement-rate-calculator'
  | 'influencer-rate-calculator'
  | 'content-ideas'
  | 'caption-generator';

export type ToolPageContent = {
  slug: ToolSlug;
  name: string;
  /** <title>, under 60 characters */
  title: string;
  /** meta description, under 160 characters */
  description: string;
  keywords: string[];
  h1: string;
  intro: string;
  /** One line for the /tools hub card */
  blurb: string;
  ai: boolean;
  steps: string[];
  faqs: { q: string; a: string }[];
  related: ToolSlug[];
};

export const TOOLS: ToolPageContent[] = [
  {
    slug: 'hook-checker',
    name: 'Hook checker',
    title: 'Free Hook Checker for Reels, TikTok and Shorts | Go Virall',
    description:
      'Paste your opening line and see why people would stop, save or share it. Get the one fix that helps most and a rewritten hook. Free, no signup.',
    keywords: ['hook checker', 'hook analyzer', 'hook generator', 'tiktok hook generator', 'viral hooks', 'reels hook', 'first 3 seconds'],
    h1: 'Free hook checker',
    intro:
      'Paste the first line of your post or video. It checks the hook against six reasons people stop scrolling, tells you the one change that would help most, and rewrites the line for you.',
    blurb: 'See why people would stop on your opening line, and get it rewritten.',
    ai: true,
    steps: [
      'Pick the platform and paste your opening line. Add the rest of the post if you have it.',
      'It checks the hook for six things: does it show the result first, open a question, use a real number, make people feel something, give them a reason to save it, and stick to one idea.',
      'You get the biggest win, a plain-English fix and a rewritten hook you can copy.',
    ],
    faqs: [
      { q: 'What is a hook?', a: 'The hook is the first line of a post or the first two or three seconds of a video. It is what decides whether someone keeps watching or scrolls past, so it matters more than any other line.' },
      { q: 'What makes a good hook?', a: 'Good hooks show the payoff first, open a question the viewer wants answered, or use a specific number or result. Weak hooks start with a greeting like "hey guys" or "today I want to talk about", which gives people nothing to stay for.' },
      { q: 'Is the hook checker free?', a: 'Yes. You get three free checks a day with no account. A free Go Virall account gives you more, and checks your hooks inside the post planner.' },
      { q: 'Does it work for TikTok, Reels and YouTube Shorts?', a: 'Yes. Pick the platform and the check adjusts to it. It also works for X, LinkedIn and Facebook posts, where the first line decides whether people tap "see more".' },
      { q: 'Is this the same as a hook generator?', a: 'It goes one step further. A generator gives you random hooks. The checker starts from your own line, keeps your topic and voice, and explains what would make it stronger.' },
    ],
    related: ['viral-score', 'caption-generator', 'content-ideas'],
  },
  {
    slug: 'viral-score',
    name: 'Viral score',
    title: 'Free Viral Score Checker: Will Your Post Go Viral? | Go Virall',
    description:
      'Score your post draft from 0 to 100 before you publish. See how your hook, caption, hashtags and format stack up, and what to fix first.',
    keywords: ['viral score', 'virality predictor', 'will my post go viral', 'viral checker', 'post score', 'instagram post checker'],
    h1: 'Free viral score checker',
    intro:
      'Paste your hook and caption and get a score from 0 to 100 before you post. It shows how each part of the draft stacks up and the fixes worth the most points.',
    blurb: 'Score your draft from 0 to 100 before you post, with what to fix first.',
    ai: false,
    steps: [
      'Pick the platform and the format you plan to post.',
      'Paste your hook and your caption, hashtags included.',
      'You get a score out of 100, a breakdown of hook, caption, hashtags and format, and the top fixes ranked by how many points they are worth.',
    ],
    faqs: [
      { q: 'Can a tool tell if my post will go viral?', a: 'Nothing can promise that. What a score can do is catch the things that reliably hold posts back, like a slow opening, a caption that is too long for the platform, or the wrong format, so you fix them before you post.' },
      { q: 'What does the viral score check?', a: 'The free score reads your draft: hook strength, caption quality, hashtags and how well the format fits the platform. Inside the app it also looks at your account, like how often you post and what has worked for you before.' },
      { q: 'What is a good viral score?', a: 'Over 70 means the draft has no big problems. Between 40 and 70 there is usually one clear fix that helps. Under 40, start with the hook.' },
      { q: 'Why are my reels not getting views?', a: 'The most common reasons are a slow first two seconds, posting at times your followers are offline, and posting too rarely for the platform to learn who to show you to. The score and the hook checker catch the first one. The app helps you post at steady times and keeps track of how often you post.' },
      { q: 'Is it free?', a: 'Yes, up to 30 scores a day with no account.' },
    ],
    related: ['hook-checker', 'engagement-rate-calculator', 'caption-generator'],
  },
  {
    slug: 'engagement-rate-calculator',
    name: 'Engagement rate calculator',
    title: 'Engagement Rate Calculator for Instagram, TikTok, YouTube | Go Virall',
    description:
      'Work out your engagement rate from followers, likes, comments, shares and saves. See how it compares with the normal range on your platform.',
    keywords: ['engagement rate calculator', 'instagram engagement rate', 'tiktok engagement rate', 'engagement rate formula', 'good engagement rate'],
    h1: 'Engagement rate calculator',
    intro:
      'Type in your followers and the likes, comments, shares and saves on a post, or the totals across several posts. You get your engagement rate and how it compares with what is normal on that platform.',
    blurb: 'Your engagement rate, and how it compares on your platform.',
    ai: false,
    steps: [
      'Pick the platform and type your follower count.',
      'Add the likes and comments from one post, or the totals across several posts and say how many.',
      'It shows your rate and whether it sits below, inside or above the usual range.',
    ],
    faqs: [
      { q: 'How do you calculate engagement rate?', a: 'Add up the likes, comments, shares and saves on a post, divide by your followers and multiply by 100. For several posts, divide the total by the number of posts first. That is the formula this calculator uses.' },
      { q: 'What is a good engagement rate on Instagram?', a: 'For most accounts, around 1% to 3.5% per post is normal, and anything above that stands out. Small accounts usually run higher than big ones.' },
      { q: 'What is a good engagement rate on TikTok?', a: 'TikTok runs higher than Instagram. Roughly 3% to 9% of followers per video is common, because videos are shown well beyond your followers.' },
      { q: 'Why do brands care about engagement rate?', a: 'It shows whether your followers are actually paying attention. A smaller account with strong engagement often gets better deals than a bigger account with weak engagement.' },
      { q: 'Can Go Virall track this for me?', a: 'Yes. Once you add your account, it works out the rate for every post and tracks it week to week, so you can see what lifts it.' },
    ],
    related: ['influencer-rate-calculator', 'viral-score', 'hook-checker'],
  },
  {
    slug: 'influencer-rate-calculator',
    name: 'Influencer rate calculator',
    title: 'Influencer Rate Calculator: What to Charge Brands | Go Virall',
    description:
      'How much should you charge for a sponsored post? Get a fair starting range from your followers, engagement and platform, for Reels, TikToks and YouTube.',
    keywords: ['influencer rate calculator', 'how much to charge for a sponsored post', 'sponsored post rates', 'brand deal rates', 'instagram rate calculator'],
    h1: 'Influencer rate calculator',
    intro:
      'How much should you charge a brand? Pick the platform and what they want, type your followers, and get a fair starting range to quote from.',
    blurb: 'A fair starting range for what to charge brands.',
    ai: false,
    steps: [
      'Pick the platform and what the brand is asking for: a Reel, a story, a mention inside a YouTube video and so on.',
      'Type your followers and, if you know it, your engagement rate.',
      'You get a low and high number to quote from. Tick the box if the brand wants to run your video as an ad.',
    ],
    faqs: [
      { q: 'How much should I charge for a sponsored post?', a: 'A common starting point is about $100 for every 10,000 followers for an Instagram post, then adjusted for the platform, the format, your engagement and how the brand will use the content. This calculator does that adjusting for you.' },
      { q: 'Should I charge more for Reels or videos?', a: 'Usually yes. Video takes more work and tends to reach more people, so it is normally priced above a photo post or story.' },
      { q: 'What if the brand wants to use my content in ads?', a: 'Charge more. When a brand runs your video as a paid ad, they get far more use from it than a single post, so add a usage fee on top.' },
      { q: 'Can I charge more with a small account?', a: 'Yes, if your engagement is strong or your niche pays well. Brands in finance, tech and beauty often pay more per follower. Show them your numbers to back it up.' },
      { q: 'How do I show brands my numbers?', a: 'A media kit. Go Virall builds one from your real stats that you can share with a link.' },
    ],
    related: ['engagement-rate-calculator', 'viral-score', 'content-ideas'],
  },
  {
    slug: 'content-ideas',
    name: 'Content ideas',
    title: 'Content Ideas Generator: What to Post Today | Go Virall',
    description:
      'Out of ideas? Tell us what your account is about and get three post ideas with hooks, each built on a reason posts spread. Free for Instagram, TikTok and more.',
    keywords: ['content ideas', 'what to post today', 'instagram content ideas', 'tiktok content ideas', 'post ideas generator', 'reel ideas'],
    h1: 'Content ideas: what to post today',
    intro:
      'Tell us what your account is about. You get three post ideas, each with a hook and a line on why it should work, so you are never stuck staring at a blank screen.',
    blurb: 'Three post ideas with hooks, built for your niche.',
    ai: true,
    steps: [
      'Pick the platform and describe your account in a few words.',
      'You get three ideas, each with a title, an opening hook and the angle.',
      'Each idea says why it should spread, like showing the result first or making it worth saving.',
    ],
    faqs: [
      { q: 'What should I post today?', a: 'Pick one idea that either teaches something specific, shows a result, or tells a short story with a turn. Those three kinds of posts are the easiest to make and the most likely to be shared.' },
      { q: 'How do I come up with content ideas?', a: 'Look at the questions people ask in your comments, the posts of yours that did best, and what others in your niche are getting saved. This tool gives you a starting set when you are stuck.' },
      { q: 'Are the ideas free?', a: 'Yes, three sets a day with no account. In the app you get a fresh idea of the day every morning, built from your own posts.' },
      { q: 'Do the ideas work for TikTok and Reels?', a: 'Yes. Pick the platform and the ideas come in formats that fit it.' },
    ],
    related: ['caption-generator', 'hook-checker', 'viral-score'],
  },
  {
    slug: 'caption-generator',
    name: 'Caption generator',
    title: 'AI Caption Generator for Instagram, TikTok, LinkedIn | Go Virall',
    description:
      'Describe your post and get two ready-to-post captions with a call to action and hashtags. Each one opens with a hook. Free, no signup.',
    keywords: ['caption generator', 'instagram caption generator', 'ai caption writer', 'tiktok caption', 'reels caption', 'linkedin post generator'],
    h1: 'AI caption generator',
    intro:
      'Describe what the post is about and get two captions ready to post, each with a hook up top, a call to action and hashtags.',
    blurb: 'Two ready-to-post captions with a hook, a call to action and hashtags.',
    ai: true,
    steps: [
      'Pick the platform and describe the post in a sentence or two.',
      'You get two captions that fit the platform length, each with a call to action and hashtags.',
      'Copy the one you like, or use the hook checker to tighten the first line.',
    ],
    faqs: [
      { q: 'How long should a caption be?', a: 'It depends on the platform. Short and punchy works on TikTok. Instagram and LinkedIn reward longer captions when every line earns its place. The first line matters most everywhere.' },
      { q: 'How many hashtags should I use?', a: 'A handful of specific ones beats a wall of broad ones. Three to eight that describe the post and your niche is a good range on Instagram and TikTok.' },
      { q: 'Is the caption generator free?', a: 'Yes, three sets a day with no account. In the app, captions are written in your voice from your past posts.' },
      { q: 'Will it sound like AI?', a: 'The captions are told to skip greetings, filler and emojis and open with the payoff. Read it out loud and change any word that is not how you talk.' },
    ],
    related: ['hook-checker', 'content-ideas', 'viral-score'],
  },
];

export const TOOL_BY_SLUG = new Map(TOOLS.map((t) => [t.slug, t]));
