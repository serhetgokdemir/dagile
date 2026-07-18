using System.Globalization;

namespace Dagile.Domain;

public sealed class AgendaNote
{
    private AgendaNote()
    {
    }

    private AgendaNote(Guid id, DateOnly noteDate, string title, string content, DateTimeOffset createdAt, DateTimeOffset updatedAt)
    {
        Id = id;
        NoteDate = noteDate;
        Title = title;
        Content = content;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
    }

    public Guid Id { get; private set; }

    public DateOnly NoteDate { get; private set; }

    public string Title { get; private set; } = string.Empty;

    public string Content { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static AgendaNote Create(DateOnly noteDate, string title, string content, DateTimeOffset timestamp)
    {
        if (string.IsNullOrWhiteSpace(title))
        {
            throw new ArgumentException("Title is required.", nameof(title));
        }

        if (string.IsNullOrWhiteSpace(content))
        {
            throw new ArgumentException("Content is required.", nameof(content));
        }

        return new AgendaNote(
            Guid.NewGuid(),
            noteDate,
            title.Trim(),
            content.Trim(),
            timestamp,
            timestamp);
    }

    public static AgendaNote Rehydrate(Guid id, DateOnly noteDate, string title, string content, DateTimeOffset createdAt, DateTimeOffset updatedAt)
        => new(id, noteDate, title, content, createdAt, updatedAt);

    public void Update(DateOnly noteDate, string title, string content, DateTimeOffset timestamp)
    {
        if (string.IsNullOrWhiteSpace(title))
        {
            throw new ArgumentException("Title is required.", nameof(title));
        }

        if (string.IsNullOrWhiteSpace(content))
        {
            throw new ArgumentException("Content is required.", nameof(content));
        }

        NoteDate = noteDate;
        Title = title.Trim();
        Content = content.Trim();
        UpdatedAt = timestamp;
    }

    public string MonthLabel() => NoteDate.ToString("MMMM yyyy", CultureInfo.GetCultureInfo("tr-TR"));
}
