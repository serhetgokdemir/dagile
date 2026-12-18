using Dagile.Application.Models;
using Dagile.Domain;

namespace Dagile.Infrastructure.Persistence;

internal static class NoteSearchFilters
{
    public static string NormalizeText(string text) =>
        text.Normalize().Replace('İ', 'i').Replace('ı', 'i');

    public static IQueryable<AgendaNote> FilterDatesAndTags(
        this IQueryable<AgendaNote> notes, AgendaNoteSearchQuery query)
    {
        if (query.From is { } start) notes = notes.Where(n => n.NoteDate >= start);
        if (query.To is { } end) notes = notes.Where(n => n.NoteDate <= end);
        if (query.TagIds.Count > 0)
        {
            var ids = query.TagIds.ToList();
            notes = notes.Where(n => n.Tags.Any(tag => ids.Contains(tag.Id)));
        }

        return notes;
    }

    public static IQueryable<AgendaNote> SearchPage(
        this IQueryable<AgendaNote> notes, AgendaNoteSearchQuery query)
    {
        // The unique last key keeps page boundaries stable even when creation times tie.
        var ordered = query.OldestFirst
            ? notes.OrderBy(n => n.NoteDate).ThenBy(n => n.CreatedAt).ThenBy(n => n.Id)
            : notes.OrderByDescending(n => n.NoteDate).ThenByDescending(n => n.CreatedAt).ThenByDescending(n => n.Id);

        return ordered.Skip(query.Offset).Take(query.Limit);
    }
}
