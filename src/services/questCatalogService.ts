import { bundledQuestCatalog, bundledQuestCatalogDate } from '../data/questCatalog';
import { fetchQuestCatalog } from './questCatalogSource';
import type { QuestCatalogEntry } from './questCatalogSource';

export type { CatalogDifficulty, QuestCatalogEntry } from './questCatalogSource';

// v2: wiki-based entries (have a `page` field). The old v1 RuneMetrics cache is ignored.
const CATALOG_KEY = 'rs3_quest_catalog_v2';
const CATALOG_UPDATED_KEY = 'rs3_quest_catalog_updated_v2';

/** Newest saved catalogue: a refreshed copy if it's newer than the one built into the app. */
export function getCachedQuestCatalog(): QuestCatalogEntry[] {
  try {
    const raw = localStorage.getItem(CATALOG_KEY);
    const updated = localStorage.getItem(CATALOG_UPDATED_KEY);
    if (raw && updated && updated > bundledQuestCatalogDate) {
      const saved = JSON.parse(raw) as QuestCatalogEntry[];
      if (Array.isArray(saved) && saved.length >= bundledQuestCatalog.length * 0.9) return saved;
    }
  } catch { /* ignore invalid local data */ }
  return bundledQuestCatalog;
}

export function getQuestCatalogUpdatedAt(): string {
  const updated = localStorage.getItem(CATALOG_UPDATED_KEY);
  return updated && updated > bundledQuestCatalogDate ? updated : bundledQuestCatalogDate;
}

export async function refreshQuestCatalog(): Promise<QuestCatalogEntry[]> {
  const catalog = await fetchQuestCatalog(url => fetch(url));
  localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog));
  localStorage.setItem(CATALOG_UPDATED_KEY, new Date().toISOString());
  localStorage.removeItem('rs3_quest_catalog_v1');
  localStorage.removeItem('rs3_quest_catalog_updated_v1');
  return catalog;
}

/** Wiki URL for a quest. Pass the wiki page name when known (catalogue entries have it). */
export function questWikiUrl(titleOrPage: string, quickGuide = false): string {
  const page = `${titleOrPage}${quickGuide ? '/Quick guide' : ''}`.replace(/ /g, '_');
  return `https://runescape.wiki/w/${encodeURIComponent(page).replace(/%2F/g, '/')}`;
}
