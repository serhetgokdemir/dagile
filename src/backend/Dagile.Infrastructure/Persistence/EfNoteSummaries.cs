using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;
using Microsoft.EntityFrameworkCore;

namespace Dagile.Infrastructure.Persistence;

internal static class EfNoteSummaries
{
    public static async Task<IReadOnlyList<DatedNoteSummary>> ReadSummariesAsync(
        this IQueryable<AgendaNote> range, CancellationToken cancellationToken,
        string searchText = "", IQueryable<AgendaNote>? searchSource = null)
    {
        var term = NoteSearchFilters.NormalizeText(searchText);
        const int prefixLength = 4 * AgendaCalendarService.PreviewLength;

        IQueryable<SummaryRow> Project(IQueryable<AgendaNote> notes, bool limitContent) =>
            notes.Select(note => new SummaryRow(
                note.NoteDate, note.Id, note.Title,
                limitContent ? note.Content.Substring(0, prefixLength) : note.Content,
                note.Tags.Select(tag => new AgendaTagDto(tag.Id, tag.Name, tag.Color)).ToList(),
                note.UpdatedAt));

        var rows = await Project(range, true).ToListAsync(cancellationToken);
        var summaries = new DatedNoteSummary?[rows.Count];
        Dictionary<Guid, int>? incomplete = null;
        for (var i = 0; i < rows.Count; i++)
        {
            var row = rows[i];
            // PostgreSQL counts code points. A prefix may lack complete graphemes or the match.
            var preview = SearchPreview.Create(row.Content, row.Title, term, row.Content.Length >= prefixLength);
            if (preview is null)
                (incomplete ??= new())[row.Id] = i;
            else
                summaries[i] = row.ToSummary(preview);
        }

        if (incomplete is null) return summaries!;

        // Fetch exceptional rows in one batch. Omit any notes deleted between the two reads.
        var ids = incomplete.Keys.ToList();
        // Search runs in repeatable read. Look up only the page IDs without repeating ILIKE or sorting.
        var source = searchSource ?? range;
        var fullRows = await Project(source.Where(n => ids.Contains(n.Id)), false).ToListAsync(cancellationToken);
        foreach (var row in fullRows)
            summaries[incomplete[row.Id]] = row.ToSummary(SearchPreview.Create(row.Content, row.Title, term)!);

        return summaries.OfType<DatedNoteSummary>().ToList();
    }

    private sealed record SummaryRow(DateOnly Date, Guid Id, string Title, string Content,
        IReadOnlyList<AgendaTagDto> Tags, DateTimeOffset UpdatedAt)
    {
        public DatedNoteSummary ToSummary(string preview) =>
            new(Date, new AgendaNoteSummaryDto(Id, Title, preview, Tags, UpdatedAt));
    }
}
