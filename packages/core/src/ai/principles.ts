/**
 * Why posts spread: the playbook behind Go Virall's writers, the daily idea and
 * the hook check (Dec 2026). Mostly from Jonah Berger's STEPPS model
 * ("Contagious") plus well-known hook and retention practice.
 * Every AI result names the one principle it leans on, so creators learn the
 * pattern instead of just copying a line.
 */
import { aiChat } from './provider';

export type PrincipleId =
  | 'payoff_first'
  | 'curiosity_gap'
  | 'emotion'
  | 'social_currency'
  | 'specific_proof'
  | 'useful'
  | 'show_it'
  | 'surprise'
  | 'story'
  | 'keep_watching'
  | 'trigger'
  | 'saveable'
  | 'one_idea'
  | 'list_ranking'
  | 'small_flaw'
  | 'borrowed_reach'
  | 'early_replies';

export const PRINCIPLES: { id: PrincipleId; name: string; rule: string }[] = [
  { id: 'payoff_first', name: 'Payoff first', rule: 'Open on the result, the boldest claim or the best moment. No greeting, no intro, no build-up.' },
  { id: 'curiosity_gap', name: 'Curiosity gap', rule: 'Start from something the audience already believes, hold back the one thing they want to know, and pay it off before the end.' },
  { id: 'emotion', name: 'Strong feeling', rule: 'Aim for awe, anger at something unfair, or a little anxiety. Calm or sad content gets passed on less.' },
  { id: 'social_currency', name: 'Makes the sharer look good', rule: 'Give insider knowledge people feel smart for passing on. Write it so the sharer looks like the one who found it.' },
  { id: 'specific_proof', name: 'Specific numbers and proof', rule: 'Swap vague words for exact numbers, names and time frames, and show the proof (a screenshot, a result).' },
  { id: 'useful', name: 'Useful to someone', rule: 'Solve one specific problem in a way people can use today, and say who it is for so they send it to that person.' },
  { id: 'show_it', name: 'Show, don\u2019t tell', rule: 'Let people watch the thing work: the product on screen, the result happening, in the first seconds.' },
  { id: 'surprise', name: 'Surprise with a reason', rule: 'Flip a belief everyone repeats, then explain why with a real result or example.' },
  { id: 'story', name: 'Story', rule: 'A person, a moment, a turn, then the lesson in one line at the end, not the start.' },
  { id: 'keep_watching', name: 'Keep them watching', rule: 'Plan a reveal or new stake halfway through so people who drift come back, and pay it off at the end.' },
  { id: 'trigger', name: 'Everyday trigger', rule: 'Tie the idea to something the audience runs into every week (a day, a ritual, a recurring event) so it comes back to mind.' },
  { id: 'saveable', name: 'Worth saving', rule: 'Teach a full method in clear steps, the kind of post people bookmark to use later.' },
  { id: 'one_idea', name: 'One idea people can repeat', rule: 'One core message short enough to retell in a sentence. Cut everything else.' },
  { id: 'list_ranking', name: 'List or ranking', rule: 'Promise a set number of specific items, or rank names people know so they argue with the order.' },
  { id: 'small_flaw', name: 'Admit a small mistake', rule: 'After showing you know your stuff, admit one real, small mistake and what you changed.' },
  { id: 'borrowed_reach', name: 'Borrowed reach', rule: 'React with a fresh angle to something your audience is already talking about, while it is still hot.' },
  { id: 'early_replies', name: 'Early replies', rule: 'End with a question that is easy to answer, and reply to everyone in the first hour.' },
];

const BY_ID = new Map(PRINCIPLES.map((p) => [p.id, p]));
export function principleName(id: string | null | undefined): string | null {
  return (id && BY_ID.get(id as PrincipleId)?.name) || null;
}

/** The block every writer prompt includes. */
export function principlesPrompt(kind: 'ideas' | 'captions' | 'scripts' | 'daily'): string {
  const pick = kind === 'scripts'
    ? PRINCIPLES
    : PRINCIPLES.filter((p) => p.id !== 'keep_watching' || kind === 'ideas');
  return `WHY POSTS SPREAD (use these, one per result):
${pick.map((p) => `- ${p.id}: ${p.name}. ${p.rule}`).join('\n')}

Every result must lean on ONE of these on purpose. Never open with a greeting ("hey guys", "welcome back", "today I want to"). Use plain text only: no markdown, no asterisks, no pound signs, no emojis.`;
}

export { SLOW_OPENERS } from './slow-openers';

export type HookCheck = {
  /** The principle that would help this post most, and how. */
  top: { id: PrincipleId; name: string; fix: string; rewrite: string };
  /** Quick read on the six that matter most for a single post. */
  checks: { id: PrincipleId; name: string; pass: boolean; note: string }[];
};

const CHECKED: PrincipleId[] = ['payoff_first', 'curiosity_gap', 'specific_proof', 'emotion', 'saveable', 'one_idea'];

/** AI read of a draft against the principles that matter most for one post. */
export async function checkHook(input: { platform: string; hook: string; caption?: string | null }): Promise<HookCheck | null> {
  const list = CHECKED.map((id) => `- ${id}: ${BY_ID.get(id)!.name}. ${BY_ID.get(id)!.rule}`).join('\n');
  const prompt = `You coach creators on why posts spread. Check this ${input.platform} post draft.

OPENING LINE: ${JSON.stringify(input.hook.slice(0, 300))}
REST OF THE POST: ${JSON.stringify((input.caption ?? '').slice(0, 1200))}

Judge it against these:
${list}

Then pick the ONE change that would help this post most (it can be any of the above), explain it in one plain sentence to the creator ("you", "your"), and rewrite the opening line using it. Keep the creator's topic and voice. Plain text only: no markdown, no asterisks, no pound signs, no emojis.

Reply as JSON only:
{"checks":[{"id":"payoff_first","pass":true,"note":"under 90 characters"}, ...one per item above...],
 "top":{"id":"one of the ids above","fix":"one sentence, under 160 characters","rewrite":"the new opening line, under 120 characters"}}`;
  const res = await aiChat(prompt, { temperature: 0.4, maxTokens: 700, timeout: 25_000, jsonMode: true });
  if (!res?.text) return null;
  try {
    const m = res.text.match(/\{[\s\S]*\}/);
    const j = JSON.parse(m ? m[0] : res.text) as { checks?: { id: string; pass: boolean; note: string }[]; top?: { id: string; fix: string; rewrite: string } };
    const clean = (s: unknown, n: number) => stripMarkdown(String(s ?? '')).slice(0, n);
    const checks = CHECKED.map((id) => {
      const c = j.checks?.find((x) => x.id === id);
      return { id, name: BY_ID.get(id)!.name, pass: !!c?.pass, note: clean(c?.note, 140) };
    });
    const topId = (BY_ID.has(j.top?.id as PrincipleId) ? j.top!.id : checks.find((c) => !c.pass)?.id ?? 'payoff_first') as PrincipleId;
    return { checks, top: { id: topId, name: BY_ID.get(topId)!.name, fix: clean(j.top?.fix, 220), rewrite: clean(j.top?.rewrite, 160) } };
  } catch {
    return null;
  }
}

/** No ** or ## or leftover markdown in anything we show (applies system wide). */
export function stripMarkdown(s: string): string {
  return s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/(^|\s)\*(\S[^*]*?)\*(?=\s|$)/g, '$1$2')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*#]{2,}/g, '')
    .trim();
}
