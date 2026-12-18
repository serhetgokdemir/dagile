namespace Dagile.Application.Models;

// The calendar needs the date for grouping, but the wire format already nests notes by day.
public sealed record DatedNoteSummary(DateOnly Date, AgendaNoteSummaryDto Summary);
