type Props = {
  onDelete: () => void;
  disabled: boolean;
};

export function DeleteNoteButton({ onDelete, disabled }: Props) {
  return (
    <button
      className="icon-button danger"
      type="button"
      onClick={onDelete}
      aria-label="Notu sil"
      title="Sil"
      disabled={disabled}
    >
      <img src="/icons/trash.svg" alt="" aria-hidden="true" />
    </button>
  );
}
