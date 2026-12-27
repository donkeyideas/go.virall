import { HubScreen } from '@/components/layout/HubScreen';

/** Create: the five writers that used to be five menu items. */
export default function CreateScreen() {
  return (
    <HubScreen
      kicker="One place to write anything"
      title="Create"
      rows={[
        { title: 'Idea', sub: 'Hooks and angles for your next posts', route: '/(drawer)/ideas' },
        { title: 'Caption', sub: 'Captions in your voice, sized for each platform', route: '/(drawer)/captions' },
        { title: 'Script', sub: 'Video scripts with a hook, body and timing', route: '/(drawer)/scripts' },
        { title: 'Bio', sub: 'Profile bios that fit each platform', route: '/(drawer)/bio' },
        { title: 'Write and schedule', sub: 'Draft a post, score it, plan when it goes out', route: '/(drawer)/compose' },
      ]}
    />
  );
}
