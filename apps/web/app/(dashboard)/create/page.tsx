import { HubTabs } from '@/components/HubTabs';
import IdeasPage from '../studio/ideas/page';
import CaptionsPage from '../studio/captions/page';
import ScriptsPage from '../studio/scripts/page';
import BioPage from '../studio/bio/page';
import ComposePage from '../compose/page';

const TABS = [
  { id: 'idea', label: 'Idea' },
  { id: 'caption', label: 'Caption' },
  { id: 'script', label: 'Script' },
  { id: 'bio', label: 'Bio' },
  { id: 'schedule', label: 'Write and schedule' },
];

/** Create: the five writers that used to be five menu items. */
export default async function CreatePage({ searchParams }: { searchParams: Promise<{ mode?: string; hook?: string; post?: string }> }) {
  const sp = await searchParams;
  const mode = TABS.some((t) => t.id === sp.mode) ? (sp.mode as string) : 'idea';
  return (
    <>
      <HubTabs base="/create" param="mode" tabs={TABS} active={mode} />
      {mode === 'idea' && <IdeasPage />}
      {mode === 'caption' && <CaptionsPage />}
      {mode === 'script' && <ScriptsPage />}
      {mode === 'bio' && <BioPage />}
      {mode === 'schedule' && <ComposePage searchParams={Promise.resolve({ hook: sp.hook, post: sp.post })} />}
    </>
  );
}
