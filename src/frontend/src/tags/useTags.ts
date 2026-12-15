import { useCallback, useEffect, useRef, useState } from 'react';
import { readError } from '../http';
import { fetchTags, type AgendaTag } from '../api';

export type TagCatalog = {
  tags: AgendaTag[];
  tagsLoading: boolean;
  tagsError: string | null;
  reloadTags: (afterSave?: boolean) => Promise<void>;
};

export function useTags() {
  const [tags, setTags] = useState<AgendaTag[]>([]);
  const [tagsLoading, setTagsLoading] = useState(true);
  const [tagsError, setTagsError] = useState<string | null>(null);

  const latest = useRef(0);

  const reloadTags = useCallback(async (afterSave = false) => {
    const request = ++latest.current;
    setTagsLoading(true);
    setTagsError(null);

    try {
      const data = await fetchTags();
      if (request === latest.current) setTags(data);
    } catch (error) {
      if (request !== latest.current) return;
      const context = afterSave ? 'Etiketler kaydedildi ancak liste yenilenemedi.' : 'Etiketler yüklenemedi.';
      setTagsError(readError(error, context));
    } finally {
      if (request === latest.current) setTagsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadTags();
    return () => { latest.current++; };
  }, [reloadTags]);

  return { tags, tagsLoading, tagsError, reloadTags };
}
