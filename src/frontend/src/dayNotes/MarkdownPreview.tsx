import ReactMarkdown from 'react-markdown';

export function MarkdownPreview({ content }: { content: string }) {
  const safeContent = content.trim();

  if (!safeContent) {
    return <p className="markdown-empty">İçerik yok.</p>;
  }

  return (
    <div className="markdown-rendered">
      <ReactMarkdown>{safeContent}</ReactMarkdown>
    </div>
  );
}
