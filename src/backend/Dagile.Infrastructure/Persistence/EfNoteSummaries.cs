using Dagile.Application.Models;
using Dagile.Application.Services;
using Dagile.Domain;
using Microsoft.EntityFrameworkCore;

namespace Dagile.Infrastructure.Persistence;

internal static class EfNoteSummaries
{
    public static async Task<IReadOnlyList<DatedNoteSummary>> ReadSummariesAsync(
        this IQueryable<AgendaNote> range, CancellationToken cancellationToken)
    {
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
            var preview = AgendaCalendarService.CreatePreview(row.Content, out var truncated);
            // PostgreSQL counts code points. Even 384 can represent fewer than 97 graphemes.
            if (!truncated && row.Content.Length >= prefixLength)
                (incomplete ??= new())[row.Id] = i;
            else
                summaries[i] = row.ToSummary(preview);
        }

        if (incomplete is null) return summaries!;

        // Fetch exceptional rows in one batch. Omit any notes deleted between the two reads.
        var ids = incomplete.Keys.ToList();
        var fullRows = await Project(range.Where(n => ids.Contains(n.Id)), false).ToListAsync(cancellationToken);
        foreach (var row in fullRows)
            summaries[incomplete[row.Id]] = row.ToSummary(AgendaCalendarService.CreatePreview(row.Content, out _));

        return summaries.OfType<DatedNoteSummary>().ToList();
    }

    private sealed record SummaryRow(DateOnly Date, Guid Id, string Title, string Content,
        IReadOnlyList<AgendaTagDto> Tags, DateTimeOffset UpdatedAt)
    {
        public DatedNoteSummary ToSummary(string preview) =>
            new(Date, new AgendaNoteSummaryDto(Id, Title, preview, Tags, UpdatedAt));
    }
}
