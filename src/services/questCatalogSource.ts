// Fetches the full RS3 quest + miniquest list from the RuneScape Wiki's Bucket API.
// Shared by the app (Refresh button) and scripts/update-quest-catalog.mjs (bundled snapshot),
// so it has no imports. (RuneMetrics, the old source, no longer exists as of Dec 2026.)

export type CatalogDifficulty = 'Novice' | 'Intermediate' | 'Experienced' | 'Master' | 'Grandmaster' | 'Special';

export interface QuestCatalogEntry {
  title: string;
  page: string; // wiki page name
  membership: 'free' | 'members';
  difficulty: CatalogDifficulty;
  questPoints: number;
  kind: 'quest' | 'miniquest';
}

const API = 'https://runescape.wiki/api.php?action=bucket&format=json&origin=*&query=';
const difficulties: CatalogDifficulty[] = ['Novice', 'Intermediate', 'Experienced', 'Master', 'Grandmaster', 'Special'];

// Sanity floor: the wiki listed 345 current entries in Dec 2026. Anything far below means a broken response.
export const MIN_CATALOG_SIZE = 300;

type Row = Record<string, unknown>;
type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

async function bucket(fetcher: Fetcher, query: string): Promise<Row[]> {
  const res = await fetcher(API + encodeURIComponent(query));
  if (!res.ok) throw new Error(`Wiki request failed (${res.status})`);
  const data = await res.json() as { bucket?: Row[]; error?: string };
  if (data.error || !Array.isArray(data.bucket)) throw new Error(`Wiki query error: ${data.error ?? 'no data'}`);
  return data.bucket;
}

export async function fetchQuestCatalog(fetcher: Fetcher): Promise<QuestCatalogEntry[]> {
  const [info, rewards, quests] = await Promise.all([
    bucket(fetcher, "bucket('infobox_quest').select('page_name','name','official_difficulty','quest_type','removal_date').limit(5000).run()"),
    bucket(fetcher, "bucket('quest_rewards').select('page_name','quest_points').limit(5000).run()"),
    bucket(fetcher, "bucket('quest').select('page_name','json').limit(5000).run()"),
  ]);

  const qp = new Map(rewards.map(r => [String(r.page_name), Number(r.quest_points) || 0]));
  const members = new Map<string, boolean>();
  for (const q of quests) {
    try { members.set(String(q.page_name), (JSON.parse(String(q.json)) as { members?: string }).members === 'Yes'); }
    catch { /* skip malformed row */ }
  }

  const seen = new Set<string>();
  const catalog: QuestCatalogEntry[] = [];
  for (const r of info) {
    const type = String(r.quest_type ?? '');
    if ((type !== 'quest' && type !== 'miniquest') || r.removal_date) continue; // skip subquests + removed quests
    const page = String(r.page_name);
    const title = String(r.name || page).trim();
    if (seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());
    const diff = String(r.official_difficulty ?? '') as CatalogDifficulty;
    catalog.push({
      title,
      page,
      membership: members.get(page) ? 'members' : 'free',
      difficulty: difficulties.includes(diff) ? diff : 'Novice',
      questPoints: qp.get(page) ?? 0,
      kind: type as 'quest' | 'miniquest',
    });
  }

  if (catalog.length < MIN_CATALOG_SIZE) {
    throw new Error(`Incomplete quest catalogue received (${catalog.length} entries)`);
  }
  return catalog.sort((a, b) => a.title.localeCompare(b.title));
}
