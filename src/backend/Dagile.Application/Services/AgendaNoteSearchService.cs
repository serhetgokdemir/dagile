using Dagile.Application.Abstractions;
using Dagile.Application.Models;

namespace Dagile.Application.Services;

public sealed class AgendaNoteSearchService(IAgendaNoteSearchRepository repository)
{
    public async Task<AgendaNoteSearchResultDto> SearchAsync(
        SearchAgendaNotesRequest request, CancellationToken cancellationToken)
    {
        var start = ParseDate(request.From);
        var end = ParseDate(request.To);
        if (start > end)
            throw new SearchValidationException("Başlangıç tarihi bitiş tarihinden sonra olamaz.");

        var page = request.Page ?? 1;
        var size = request.PageSize ?? 25;
        if (size is < 1 or > 100)
            throw new SearchValidationException("Sayfa boyutu 1 ile 100 arasında olmalı.");
        if (page < 1 || (long)(page - 1) * size > int.MaxValue)
            throw new SearchValidationException("Geçerli bir sayfa numarası gir.");

        var oldestFirst = request.Sort?.Trim().ToLowerInvariant() switch
        {
            null or "newest" => false,
            "oldest" => true,
            _ => throw new SearchValidationException("Sıralama newest veya oldest olmalı.")
        };

        var text = request.Q?.Trim() ?? string.Empty;
        if (text.Contains('\0'))
            throw new SearchValidationException("Arama metni U+0000 içeremez.");
        var tags = request.TagIds?.Distinct().ToArray() ?? [];
        if (tags.Contains(Guid.Empty))
            throw new SearchValidationException("Etiket kimliği boş olamaz.");

        var query = new AgendaNoteSearchQuery(text, start, end, tags, oldestFirst, (page - 1) * size, size);
        var (rows, count) = await repository.SearchAsync(query, cancellationToken);
        var items = rows.Select(row => new AgendaNoteSearchItemDto(
            row.Summary.Id, row.Date, row.Summary.Title, row.Summary.ContentPreview,
            row.Summary.Tags, row.Summary.UpdatedAt)).ToList();
        return new AgendaNoteSearchResultDto(items, count, page, size);
    }

    private static DateOnly? ParseDate(string? value)
    {
        if (value is null) return null;
        if (!CalendarRange.TryParse(value, out var date))
            throw new SearchValidationException(CalendarRange.DateError);
        return date;
    }
}

public sealed class SearchValidationException(string message) : ArgumentException(message);
