using Dagile.Application.Models;
using Dagile.Domain;

namespace Dagile.Application.Services;

public sealed record AgendaTagChanges(IReadOnlyList<AgendaTag> Added, IReadOnlyList<AgendaTag> Removed)
{
    public static AgendaTagChanges? Apply(IReadOnlyCollection<AgendaTag> current, SaveAgendaTagsRequest request)
    {
        // An outdated editor must not remove tags added since it opened.
        if (request.Original.Count != current.Count ||
            !current.Select(AgendaCalendarService.ToTagDto).ToHashSet().SetEquals(request.Original))
        {
            return null;
        }

        var remaining = current.ToDictionary(tag => tag.Id);
        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var additions = new List<AgendaTag>();
        var updates = new List<(AgendaTag Tag, AgendaTagDraft Draft)>();

        foreach (var draft in request.Tags)
        {
            ArgumentNullException.ThrowIfNull(draft);
            var tag = AgendaTag.Create(draft.Name, draft.Color);
            if (tag.Name.Length > 100 || tag.Color.Length > 32 || !names.Add(tag.Name))
            {
                throw new ArgumentException("Invalid or duplicate tag.");
            }

            if (draft.Id is null)
            {
                additions.Add(tag);
            }
            else if (remaining.Remove(draft.Id.Value, out var existing))
            {
                updates.Add((existing, draft));
            }
            else
            {
                throw new ArgumentException("Unknown or duplicate tag ID.");
            }
        }

        // Validate the entire set before changing even the in-memory entities.
        foreach (var (tag, draft) in updates)
        {
            tag.Update(draft.Name, draft.Color);
        }

        return new AgendaTagChanges(additions, remaining.Values.ToList());
    }
}
