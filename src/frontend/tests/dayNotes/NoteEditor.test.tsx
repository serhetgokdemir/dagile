import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NoteEditor } from '../../src/dayNotes/NoteEditor';
import { details, tag } from '../fixtures';

function renderEditor() {
  const work = tag('İş');
  const note = { ...details('Plan'), tags: [work] };
  const catalog = { tags: [work, tag('Ev')], tagsLoading: false, tagsError: null, reloadTags: vi.fn() };
  const onSave = vi.fn();
  const initial = { title: note.title, content: note.content, tagIds: [work.id] };
  function TestEditor() {
    const [draft, setDraft] = useState(initial);
    return <NoteEditor note={note} catalog={catalog} saving={false}
      draft={draft} dirty={draft !== initial} restored={false}
      onChange={patch => setDraft({ ...draft, ...patch })}
      onBack={vi.fn()} onDelete={vi.fn()} onSave={() => onSave(draft)} />;
  }
  render(<TestEditor />);
  const save = screen.getByRole<HTMLButtonElement>('button', { name: /Değişiklikleri Kaydet/ });
  return { save, onSave };
}

describe('NoteEditor', () => {
  it('shows existing tags and disables save until the draft changes', () => {
    const { save, onSave } = renderEditor();
    expect(screen.getByText('İş')).toBeTruthy();
    expect(save.disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'İş etiketini kaldır' }));
    expect(save.disabled).toBe(false);
    fireEvent.click(save);

    expect(onSave).toHaveBeenCalledWith({ title: 'Plan', content: '**Tam metin**', tagIds: [] });
  });

  it('discards unconfirmed tag selections', () => {
    const { save } = renderEditor();
    fireEvent.click(screen.getByRole('button', { name: 'Ekle' }));
    const picker = within(screen.getByRole('dialog'));
    fireEvent.click(picker.getByRole('button', { name: 'Ev' }));
    fireEvent.click(picker.getByRole('button', { name: 'Vazgeç' }));

    expect(screen.queryByText('Ev')).toBeNull();
    expect(screen.getByText('İş')).toBeTruthy();
    expect(save.disabled).toBe(true);
  });

  it('renders a Markdown preview but saves the original source with its line breaks', () => {
    const { save, onSave } = renderEditor();
    const markdown = '# Günlük\n\n- İlk\n- İkinci';
    fireEvent.change(screen.getByPlaceholderText(/madde 1/), { target: { value: markdown } });
    expect(screen.getByRole('heading', { name: 'Günlük' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(save);

    expect(onSave).toHaveBeenCalledWith({ title: 'Plan', content: markdown, tagIds: ['İş'] });
  });
});
