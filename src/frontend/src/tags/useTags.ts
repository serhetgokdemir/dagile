import { useCallback, useEffect, useState } from 'react';
import { fetchTags, type AgendaTag } from '../api';

export type TagCatalog = {
  tags: AgendaTag[];
  tagsLoading: boolean;
  tagsError: string | null;
};

export function useTags() {
  const [tags, setTags] = useState<AgendaTag[]>([]);
  const [tagsLoading, setTagsLoading] = useState(true);
  const [tagsError, setTagsError] = useState<string | null>(null);

  const loadTags = useCallback(async () => {
    setTagsLoading(true);
    setTagsError(null);

    try {
      const data = await fetchTags();
      setTags(data);
    } catch (error) {
      setTagsError(error instanceof Error ? error.message : 'Etiketler yüklenemedi.');
    } finally {
      setTagsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTags();
  }, [loadTags]);

  return { catalog: { tags, tagsLoading, tagsError }, loadTags };
}
