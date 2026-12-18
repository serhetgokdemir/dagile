using System.Globalization;

namespace Dagile.Domain;

public sealed class AgendaNote
{
    private AgendaNote()
    {
    }

    private AgendaNote(Guid id, DateOnly noteDate, string title, string content, DateTimeOffset createdAt, DateTimeOffset updatedAt, IEnumerable<AgendaTag>? tags)
    {
        Id = id;
        NoteDate = noteDate;
        Title = title;
        Content = content;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
        SetTags(tags);
    }

    public Guid Id { get; private set; }

    public Guid Version { get; private set; } = Guid.NewGuid();

    public DateOnly NoteDate { get; private set; }

    // Zero means unranked. These notes follow manually ordered notes in creation order.
    public int SortOrder { get; private set; }

    public static bool TryReorder(IReadOnlyCollection<AgendaNote> dayNotes, IReadOnlyList<Guid> ids)
    {
        var byId = dayNotes.ToDictionary(note => note.Id);
        if (ids.Count != byId.Count || !byId.Keys.ToHashSet().SetEquals(ids))
        {
            return false;
        }

        for (var i = 0; i < ids.Count; i++)
        {
            byId[ids[i]].SortOrder = i + 1;
        }

        return true;
    }

    public string Title { get; private set; } = string.Empty;

    public string Content { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public ICollection<AgendaTag> Tags { get; private set; } = new List<AgendaTag>();

    public static AgendaNote Create(DateOnly noteDate, string title, string content, DateTimeOffset timestamp, IEnumerable<AgendaTag>? tags = null, Guid? requestId = null)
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
            requestId ?? Guid.NewGuid(),
            noteDate,
            title.Trim(),
            content.Trim(),
            timestamp,
            timestamp,
            tags);
    }

    public static AgendaNote Rehydrate(Guid id, DateOnly noteDate, string title, string content, DateTimeOffset createdAt, DateTimeOffset updatedAt, IEnumerable<AgendaTag>? tags = null)
        => new(id, noteDate, title, content, createdAt, updatedAt, tags);

    public void Update(DateOnly noteDate, string title, string content, DateTimeOffset timestamp, IEnumerable<AgendaTag>? tags = null)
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
        Version = Guid.NewGuid();
        UpdatedAt = timestamp;
        SetTags(tags);
    }

    public void SetTags(IEnumerable<AgendaTag>? tags)
    {
        Tags.Clear();

        if (tags is null)
        {
            return;
        }

        foreach (var tag in tags.GroupBy(item => item.Id).Select(group => group.First()))
        {
            Tags.Add(tag);
        }
    }

    public string MonthLabel() => NoteDate.ToString("MMMM yyyy", CultureInfo.GetCultureInfo("tr-TR"));
}
