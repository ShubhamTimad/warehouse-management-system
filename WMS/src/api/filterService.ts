import { InteractionManager } from 'react-native';

import { api } from './config';
import { ENDPOINTS } from './endpoints';

export type FilterKind =
  | 'materials'
  | 'suppliers'
  | 'racks'
  | 'storage_locations';

type FilterOptionRow = {
  code: string;
  name: string;
};

const PAGE_SIZE = 20;

function formatOption(row: FilterOptionRow): string {
  const code = String(row?.code || '').trim();
  const name = String(row?.name || '').trim();
  if (code && name) {
    return `${code} - ${name}`;
  }
  return code || name;
}

class FilterService {
  private cache: Record<FilterKind, string[]> = {
    materials: [],
    suppliers: [],
    racks: [],
    storage_locations: [],
  };
  private hasMore: Record<FilterKind, boolean> = {
    materials: true,
    suppliers: true,
    racks: true,
    storage_locations: true,
  };
  private prefetched = false;
  private prefetchPromise: Promise<void> | null = null;

  getCached(kind: FilterKind): string[] {
    return this.cache[kind];
  }

  hasMoreCached(kind: FilterKind): boolean {
    return this.hasMore[kind];
  }

  /**
   * Prefetch first 20 materials + 20 suppliers in one call, then load
   * the next page when the UI is idle so opening filters feels instant.
   */
  async prefetchFilters(): Promise<void> {
    if (this.prefetched) {
      return;
    }
    if (this.prefetchPromise) {
      return this.prefetchPromise;
    }

    this.prefetchPromise = (async () => {
      try {
        const res = await api.get(ENDPOINTS.LABEL.FILTERS, {
          params: { type: 'all', offset: 0, limit: PAGE_SIZE },
        });
        const mats = Array.isArray(res.data?.materials)
          ? res.data.materials.map(formatOption).filter(Boolean)
          : [];
        const sups = Array.isArray(res.data?.suppliers)
          ? res.data.suppliers.map(formatOption).filter(Boolean)
          : [];

        this.cache.materials = mats;
        this.cache.suppliers = sups;
        this.hasMore.materials = mats.length === PAGE_SIZE;
        this.hasMore.suppliers = sups.length === PAGE_SIZE;
        this.prefetched = true;

        // Warm page 2 in the background once interactions settle.
        if (this.hasMore.materials || this.hasMore.suppliers) {
          InteractionManager.runAfterInteractions(() => {
            this.prefetchIdlePage().catch(() => {});
          });
        }
      } catch (error) {
        console.log('Filter prefetch error:', error);
      } finally {
        this.prefetchPromise = null;
      }
    })();

    return this.prefetchPromise;
  }

  private async prefetchIdlePage(): Promise<void> {
    const res = await api.get(ENDPOINTS.LABEL.FILTERS, {
      params: { type: 'all', offset: PAGE_SIZE, limit: PAGE_SIZE },
    });
    const mats = Array.isArray(res.data?.materials)
      ? res.data.materials.map(formatOption).filter(Boolean)
      : [];
    const sups = Array.isArray(res.data?.suppliers)
      ? res.data.suppliers.map(formatOption).filter(Boolean)
      : [];

    if (mats.length) {
      this.cache.materials = Array.from(new Set([...this.cache.materials, ...mats]));
    }
    if (sups.length) {
      this.cache.suppliers = Array.from(new Set([...this.cache.suppliers, ...sups]));
    }
    this.hasMore.materials = mats.length === PAGE_SIZE;
    this.hasMore.suppliers = sups.length === PAGE_SIZE;
  }

  async fetchPage(
    kind: FilterKind,
    search: string,
    offset: number,
    limit: number = PAGE_SIZE,
  ): Promise<string[]> {
    const trimmed = search.trim();

    // Serve from memory cache when no search query and requested slice is already cached.
    if (!trimmed && offset < this.cache[kind].length) {
      return this.cache[kind].slice(offset, offset + limit);
    }

    const res = await api.get(ENDPOINTS.LABEL.FILTERS, {
      params: {
        type: kind,
        search: trimmed || undefined,
        offset,
        limit,
      },
    });

    const raw = Array.isArray(res.data?.[kind]) ? res.data[kind] : [];
    const list = raw.map(formatOption).filter(Boolean);

    if (!trimmed) {
      this.cache[kind] = Array.from(new Set([...this.cache[kind], ...list]));
      this.hasMore[kind] = list.length === limit;
    }

    return list;
  }
}

export default new FilterService();
