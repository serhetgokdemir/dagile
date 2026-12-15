type Props = {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  busy?: boolean;
};

export function ErrorNotice({ message, onRetry, retryLabel = 'Tekrar dene', busy }: Props) {
  return (
    <div role="alert" className="status-box error">
      {message}{' '}
      {onRetry && (
        <button className="ghost-button" type="button" onClick={onRetry} disabled={busy}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}
