import { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useEditorialTokens as useTokens } from '@/lib/theme';
import { api } from '@/lib/api';
import { HubScreen } from '@/components/layout/HubScreen';

type Score = { value: number; line: string; delta7: number | null; step: { label: string; value: number; text: string; cta: string; href: string; upTo: number } | null } | null;

/** Growth: the score with the next step, then momentum and audience. */
export default function GrowthScreen() {
  const t = useTokens();
  const [score, setScore] = useState<Score>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api.get<{ score: Score }>('/today').then((d) => setScore(d.score)).catch(() => {}).finally(() => setLoaded(true));
  }, []);

  const top = (
    <View style={{ backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.ink, borderRadius: 18, padding: 16, marginBottom: 16 }}>
      <Text style={{ fontFamily: t.fontBody, fontSize: 12.5, color: t.muted }}>Your score, out of 100</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4 }}>
        <Text style={{ fontFamily: t.fontDisplayBold, fontSize: 44, color: t.ink }}>{score ? score.value : loaded ? '--' : '...'}</Text>
        <Text style={{ flex: 1, fontFamily: t.fontBody, fontSize: 13.5, color: t.muted }}>{score ? score.line : loaded ? 'Your first score shows up after the next sync.' : ''}</Text>
      </View>
      {score?.step && (
        <Pressable onPress={() => router.push('/(drawer)/smo-score' as never)} style={{ backgroundColor: t.surfaceAlt, borderRadius: 12, padding: 12, marginTop: 10 }}>
          <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 13.5, color: t.ink }}>Next: {score.step.label} ({score.step.value})</Text>
          <Text style={{ fontFamily: t.fontBody, fontSize: 13.5, lineHeight: 19, color: t.ink, marginTop: 2 }}>{score.step.text}</Text>
          <Text style={{ fontFamily: t.fontBody, fontSize: 12.5, color: t.muted, marginTop: 6 }}>Up to +{score.step.upTo} points</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <HubScreen
      kicker="Score, audience, rivals"
      title="Growth"
      top={top}
      rows={[
        { title: 'Score breakdown', sub: 'All six parts of your score', route: '/(drawer)/smo-score' },
        { title: 'Momentum', sub: 'How hard your posts and followers are moving this week', route: '/(drawer)/go-virall' },
        { title: 'Audience and rivals', sub: 'Who follows you, and accounts to watch', route: '/(drawer)/audience' },
      ]}
    />
  );
}
