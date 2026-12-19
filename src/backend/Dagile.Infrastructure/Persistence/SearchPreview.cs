using System.Globalization;
using Dagile.Application.Services;

namespace Dagile.Infrastructure.Persistence;

internal static class SearchPreview
{
    // A null result asks the caller to batch-load the rest of this note.
    public static string? Create(string content, string title, string term, bool partial = false)
    {
        var prefix = AgendaCalendarService.CreatePreview(content, out var truncated);
        if (!truncated) return partial ? null : prefix;
        if (term.Length == 0 || Contains(title, term) || Contains(prefix[..^3], term)) return prefix;
        if (partial) return null;

        // Folding Turkish I preserves offsets in the NFC string. Slice only at grapheme boundaries.
        var normalized = content.Normalize();
        var match = NoteSearchFilters.NormalizeText(normalized).IndexOf(term, StringComparison.OrdinalIgnoreCase);
        if (match < 0) return prefix;

        var boundaries = StringInfo.ParseCombiningCharacters(normalized);
        var index = Array.BinarySearch(boundaries, match);
        var first = index >= 0 ? index : ~index - 1;
        var endIndex = Array.BinarySearch(boundaries, match + term.Length);
        var after = endIndex >= 0 ? endIndex : ~endIndex;
        const int limit = AgendaCalendarService.PreviewLength;
        var context = Math.Max(0, (limit - (after - first)) / 2);
        var start = Math.Clamp(first - context, 0, Math.Max(0, boundaries.Length - limit));
        var end = start + limit;
        var snippet = normalized[boundaries[start]..(end < boundaries.Length ? boundaries[end] : normalized.Length)];
        return (start > 0 ? "..." : "") + snippet.Trim() + (end < boundaries.Length ? "..." : "");
    }

    private static bool Contains(string value, string term) =>
        NoteSearchFilters.NormalizeText(value).Contains(term, StringComparison.OrdinalIgnoreCase);
}
