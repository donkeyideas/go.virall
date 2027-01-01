-- Free tools on govirall.com/tools: daily limits per visitor (hashed IP).
create table if not exists tool_uses (
  id bigint generated always as identity primary key,
  tool text not null,
  ip_hash text not null,
  ai boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists tool_uses_ip_tool_time on tool_uses (ip_hash, tool, created_at desc);
create index if not exists tool_uses_ai_time on tool_uses (created_at desc) where ai;
alter table tool_uses enable row level security;
-- No policies: only the server (service role) reads and writes this table.

-- Four how-to posts that answer the questions people search, each linking to its free tool.
insert into blog_posts (title, slug, excerpt, body, status, tags, published_at, seo_title, seo_description) values
(
  'How to write a hook that stops the scroll',
  'how-to-write-a-hook',
  'The first line decides whether anyone sees the rest. Here is what strong hooks do, what weak ones do, and how to fix yours in a minute.',
  $b$<p>Most posts are decided in the first two seconds. If the opening line or the first moment of the video gives people no reason to stay, the rest never gets seen, however good it is.</p>
<h2>What a hook actually has to do</h2>
<p>A hook has one job: give the viewer a reason to keep going. There are only a few reliable reasons people stay:</p>
<ul>
<li><strong>They see the result first.</strong> "4,000 followers in 30 days, and I posted less" beats "Today I want to talk about growth."</li>
<li><strong>They want an answer.</strong> An open question or a surprising claim makes people stay to find out.</li>
<li><strong>There is a real number or proof.</strong> Specifics feel true. "A lot of money" does not; "$900" does.</li>
<li><strong>They feel something.</strong> Surprise, relief, a little outrage, a laugh.</li>
<li><strong>It is worth saving.</strong> Steps, a checklist, a before and after they will want later.</li>
</ul>
<h2>The hooks that quietly kill posts</h2>
<p>Greetings are the biggest one. "Hey guys", "welcome back" and "so today I" give people nothing, and they scroll. The second is cramming two ideas into one line. Pick one.</p>
<h2>Fix yours in a minute</h2>
<p>Take your current first line and ask: what is the most surprising or useful part of this post? Move it to the front. Cut any words before it. If you can add a number, add it.</p>
<p>You can paste your line into the <a href="/tools/hook-checker">free hook checker</a>. It checks it against these reasons, tells you the one change that helps most, and rewrites the line for you.</p>
<h2>Examples</h2>
<ul>
<li>Weak: "Hey everyone, I wanted to share my morning routine." Better: "The 10 minute morning habit that fixed my afternoons."</li>
<li>Weak: "Here are some tips for saving money." Better: "I saved $3,200 last year without a budget app. Here is how."</li>
</ul>
<p>Once the hook is sorted, run the whole draft through the <a href="/tools/viral-score">viral score</a> to catch anything else holding it back.</p>$b$,
  'published', array['hooks','short-form video','growth'], now(),
  'How to Write a Hook That Stops the Scroll (With Examples)',
  'What strong hooks do, the openings that kill posts, and a one-minute fix for your first line. Includes a free hook checker.'
),
(
  'Why are my Reels not getting views?',
  'why-are-my-reels-not-getting-views',
  'Low views almost always come down to a few fixable things. Here is how to find which one it is for you.',
  $b$<p>If your Reels or TikToks are stuck at a few hundred views, it is rarely the algorithm being against you. It is usually one of a handful of fixable things.</p>
<h2>1. The first two seconds are slow</h2>
<p>This is the most common reason by far. If people scroll past early, the platform stops showing the video to more people. Open on the result, the surprise or the question. Cut intros, greetings and logos. Check your opening with the <a href="/tools/hook-checker">free hook checker</a>.</p>
<h2>2. You post when your followers are asleep</h2>
<p>The first hour matters because that is when the platform tests your video on the people most likely to like it. If they are offline, the test goes badly. Post when your own audience is most active, not at a time from a generic chart.</p>
<h2>3. You post too rarely</h2>
<p>Platforms learn who to show your videos to by watching how people react. With one post every few weeks there is too little to learn from. Three a week at steady times is a good floor.</p>
<h2>4. The video does not match the platform</h2>
<p>A horizontal clip, tiny text or a video that needs sound to make sense will struggle. Vertical, captions on screen, and a point that lands in the first few seconds.</p>
<h2>5. Nobody has a reason to share or save it</h2>
<p>Views keep climbing when people send a video to a friend or save it for later. Ask yourself who would send this and why. If the answer is nobody, add something useful, a surprise or a real result.</p>
<h2>Find out which one it is</h2>
<p>Run your next draft through the <a href="/tools/viral-score">free viral score</a>. It scores the hook, caption, hashtags and format and tells you what to fix first. Once you add your account, Go Virall also keeps track of how often you post and what has worked for you.</p>$b$,
  'published', array['reels','tiktok','views','growth'], now(),
  'Why Are My Reels Not Getting Views? 5 Fixable Reasons',
  'Stuck at a few hundred views? The five most common reasons Reels and TikToks stall, and how to fix each one.'
),
(
  'What is a good engagement rate?',
  'what-is-a-good-engagement-rate',
  'How to work out your engagement rate, what counts as good on each platform, and why brands care more about it than followers.',
  $b$<p>Engagement rate tells you how many of your followers actually react to what you post. Brands often care about it more than follower count, because it shows whether anyone is paying attention.</p>
<h2>How to calculate it</h2>
<p>Add the likes, comments, shares and saves on a post. Divide by your follower count. Multiply by 100. For several posts, divide the total by the number of posts first.</p>
<p>Example: 540 likes plus 38 comments on an account with 12,400 followers is 578 divided by 12,400, which is about 4.7%.</p>
<p>The <a href="/tools/engagement-rate-calculator">free engagement rate calculator</a> does this for you and shows where you land.</p>
<h2>What counts as good</h2>
<ul>
<li><strong>Instagram:</strong> around 1% to 3.5% per post is normal for most accounts.</li>
<li><strong>TikTok:</strong> higher, often 3% to 9%, because videos reach well beyond your followers.</li>
<li><strong>YouTube:</strong> roughly 2% to 6% when you count likes and comments against subscribers.</li>
<li><strong>X and Facebook:</strong> usually lower, often under 2%.</li>
</ul>
<p>Smaller accounts usually run higher than big ones, so compare yourself with accounts of a similar size.</p>
<h2>How to raise it</h2>
<ul>
<li>End captions with a real question people can answer in a few words.</li>
<li>Reply to comments in the first hour.</li>
<li>Post things worth saving: steps, lists, before and afters.</li>
<li>Stop posting filler just to hit a schedule. One strong post beats three weak ones.</li>
</ul>
<h2>Use it when you pitch brands</h2>
<p>A strong engagement rate is a reason to charge more. See what that means in dollars with the <a href="/tools/influencer-rate-calculator">influencer rate calculator</a>.</p>$b$,
  'published', array['engagement','analytics','instagram','tiktok'], now(),
  'What Is a Good Engagement Rate? Instagram, TikTok, YouTube',
  'How to calculate engagement rate, what counts as good on each platform, and how to raise it. Free calculator included.'
),
(
  'How much should I charge for a sponsored post?',
  'how-much-to-charge-for-a-sponsored-post',
  'A simple way to price brand deals from your followers, engagement, platform and what the brand wants, plus when to charge more.',
  $b$<p>There is no official rate card, which is why so many creators undercharge. But there is a simple way to get to a fair starting number.</p>
<h2>Start from followers</h2>
<p>A common rule of thumb is about $100 for every 10,000 followers for a standard Instagram post. TikTok tends to pay a bit less per follower, YouTube more, and X much less.</p>
<h2>Then adjust</h2>
<ul>
<li><strong>Format:</strong> video takes more work and reaches more people, so a Reel is usually priced above a photo post, and a story below it.</li>
<li><strong>Engagement:</strong> if your engagement rate is well above normal for your platform, quote higher. If it is low, expect brands to push back.</li>
<li><strong>Niche:</strong> finance, tech and beauty brands often pay more per follower than others.</li>
<li><strong>Usage:</strong> if the brand wants to run your video as an ad, add a fee on top. They are getting far more use from it than a single post.</li>
<li><strong>Timing:</strong> a rush job is worth more.</li>
</ul>
<p>The <a href="/tools/influencer-rate-calculator">free influencer rate calculator</a> runs these numbers and gives you a low and high number to quote from.</p>
<h2>How to quote</h2>
<p>Give one number near the top of your range, not a range. Say what is included (one Reel, one story, how many revisions) and how long the brand can use it. Leave room to add extras instead of cutting your price.</p>
<h2>Back it up</h2>
<p>Brands pay more when they can see your numbers. A media kit with your real followers, engagement and audience makes the price easy to say yes to. Go Virall builds one from your account that you can share with a link.</p>$b$,
  'published', array['brand deals','money','media kit'], now(),
  'How Much Should I Charge for a Sponsored Post? (2027 Guide)',
  'Price brand deals from your followers, engagement, platform and format. When to charge more, how to quote, plus a free rate calculator.'
)
on conflict (slug) do nothing;
