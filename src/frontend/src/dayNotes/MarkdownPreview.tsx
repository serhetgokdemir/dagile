import { memo } from 'react';
import { highlightMarkdown } from '../highlight';
import ReactMarkdown from 'react-markdown';

export const MarkdownPreview = memo(function MarkdownPreview({ content, query }: { content: string; query?: string }) {
  const safeContent = content.trim();

  if (!safeContent) {
    return <p className="markdown-empty">İçerik yok.</p>;
  }

  return (
    <div className="markdown-rendered">
      <ReactMarkdown rehypePlugins={query ? [[highlightMarkdown, query]] : []}>{safeContent}</ReactMarkdown>
    </div>
  );
});
