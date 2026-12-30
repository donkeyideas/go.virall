import { Text, View } from 'react-native';
import { useTokens } from '@/lib/theme';

/** "Why it works": the principle an AI result leans on. */
export function WhyItWorks({ name, why }: { name?: string | null; why?: string | null }) {
  const t = useTokens();
  if (!name && !why) return null;
  const tk = t as unknown as { fg: string; surfaceAlt?: string; surface: string; fontBody: string; fontBodySemibold?: string };
  return (
    <View style={{ backgroundColor: tk.surfaceAlt ?? tk.surface, borderRadius: 10, padding: 10, marginBottom: 10 }}>
      <Text style={{ fontFamily: tk.fontBody, fontSize: 13, lineHeight: 18, color: tk.fg }}>
        <Text style={{ fontFamily: tk.fontBodySemibold ?? tk.fontBody, fontWeight: '600' }}>{`Why it works${name ? `: ${name}.` : '.'} `}</Text>
        {why ?? ''}
      </Text>
    </View>
  );
}
