import { useState } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { useEditorialTokens } from '@/lib/theme';
import { api } from '@/lib/api';

type Result = { top: { id: string; name: string; fix: string; rewrite: string }; checks: { id: string; name: string; pass: boolean; note: string }[] };

/** "Check my hook": AI read of the draft against why posts spread, plus a rewritten opening. */
export function HookCheckCard({ platform, hook, caption, onUse }: { platform: string; hook: string; caption: string; onUse: (rewrite: string) => void }) {
  const t = useEditorialTokens();
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ready = hook.trim().length >= 3;

  return (
    <View style={{ marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: t.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 15, color: t.ink }}>Hook check</Text>
          <Text style={{ fontFamily: t.fontBody, fontSize: 12, color: t.muted }}>Why would someone stop, save or share this?</Text>
        </View>
        <Pressable
          disabled={!ready || busy}
          onPress={async () => {
            setBusy(true);
            setErr('');
            try {
              setRes(await api.post<Result>('/score/hook-check', { platform, hook, caption }));
            } catch (e) {
              setErr(e instanceof Error ? e.message : 'Try again in a minute.');
            }
            setBusy(false);
          }}
          style={{ borderWidth: 1.5, borderColor: t.ink, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: ready ? t.ink : 'transparent', opacity: busy ? 0.6 : 1 }}
        >
          {busy ? <ActivityIndicator size="small" color={t.bg} /> : <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 13, color: ready ? t.bg : t.muted }}>{res ? 'Check again' : 'Check my hook'}</Text>}
        </Pressable>
      </View>
      {!!err && <Text style={{ fontFamily: t.fontBody, fontSize: 13, color: t.bad, marginTop: 8 }}>{err}</Text>}
      {res && (
        <View style={{ marginTop: 12 }}>
          <View style={{ backgroundColor: t.surfaceAlt, borderRadius: 12, padding: 12, marginBottom: 10 }}>
            <Text style={{ fontFamily: t.fontBody, fontSize: 12, color: t.muted }}>Biggest win: {res.top.name}</Text>
            <Text style={{ fontFamily: t.fontBody, fontSize: 13.5, lineHeight: 19, color: t.ink, marginTop: 4 }}>{res.top.fix}</Text>
            {!!res.top.rewrite && (
              <>
                <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 13.5, lineHeight: 19, color: t.ink, marginTop: 8 }}>{`\u201C${res.top.rewrite}\u201D`}</Text>
                <Pressable onPress={() => onUse(res.top.rewrite)} style={{ marginTop: 6 }}>
                  <Text style={{ fontFamily: t.fontBodySemibold, fontSize: 13, color: t.ink, textDecorationLine: 'underline' }}>Use this opening</Text>
                </Pressable>
              </>
            )}
          </View>
          {res.checks.map((c) => (
            <View key={c.id} style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
              <Text style={{ width: 26, fontFamily: t.fontBodySemibold, fontSize: 12.5, color: c.pass ? t.good : t.muted }}>{c.pass ? 'Yes' : '--'}</Text>
              <Text style={{ flex: 1, fontFamily: t.fontBody, fontSize: 12.5, lineHeight: 17, color: t.ink }}>
                <Text style={{ fontFamily: t.fontBodySemibold }}>{`${c.name}. `}</Text>
                <Text style={{ color: t.muted }}>{c.note}</Text>
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
