using Dagile.Application.Abstractions;
using Dagile.Application.Models;
using Dagile.Application.Services;

namespace Dagile.Infrastructure.Persistence;

public sealed class InMemoryAgendaNoteSearchRepository(InMemoryAgendaDataStore store) : IAgendaNoteSearchRepository
{
    public Task<(IReadOnlyList<DatedNoteSummary> Items, int TotalCount)> SearchAsync(
        AgendaNoteSearchQuery query, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var notes = store.Notes.Values.AsQueryable().FilterDatesAndTags(query);
        if (query.Text.Length > 0)
        {
            var text = NoteSearchFilters.NormalizeText(query.Text);
            notes = notes.Where(n =>
                NoteSearchFilters.NormalizeText(n.Title).Contains(text, StringComparison.OrdinalIgnoreCase) ||
                NoteSearchFilters.NormalizeText(n.Content).Contains(text, StringComparison.OrdinalIgnoreCase));
        }

        var matches = notes.ToList();
        IReadOnlyList<DatedNoteSummary> items = matches.AsQueryable().SearchPage(query)
            .Select(n => new DatedNoteSummary(n.NoteDate, AgendaCalendarService.ToSummary(n))).ToList();
        return Task.FromResult((items, matches.Count));
    }
}
