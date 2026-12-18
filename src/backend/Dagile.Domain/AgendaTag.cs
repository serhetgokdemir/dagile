namespace Dagile.Domain;

public sealed class AgendaTag
{
    private AgendaTag()
    {
    }

    private AgendaTag(Guid id, string name, string color)
    {
        Id = id;
        Name = name;
        Color = color;
    }

    public Guid Id { get; private set; }

    public string Name { get; private set; } = string.Empty;

    public string Color { get; private set; } = "#f3e2e2";

    public ICollection<AgendaNote> Notes { get; private set; } = new List<AgendaNote>();

    // Fold all Turkish I variants consistently with the database and the editor.
    public static string NameKey(string name) =>
        name.Trim().Normalize().Replace('İ', 'i').Replace('ı', 'i').ToLowerInvariant();

    public static AgendaTag Create(string name, string color)
    {
        Validate(name, color);
        return new AgendaTag(Guid.NewGuid(), name.Trim(), NormalizeColor(color));
    }

    public static AgendaTag Rehydrate(Guid id, string name, string color)
        => new(id, name.Trim(), NormalizeColor(color));

    public void Update(string name, string color)
    {
        Validate(name, color);
        Name = name.Trim();
        Color = NormalizeColor(color);
    }

    private static void Validate(string name, string color)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Contains('\0'))
        {
            throw new ArgumentException("Tag name is required.", nameof(name));
        }

        if (name.Trim().Length > 100)
        {
            throw new ArgumentException("Tag name is too long.", nameof(name));
        }

        if (string.IsNullOrWhiteSpace(color) || color.Contains('\0'))
        {
            throw new ArgumentException("Tag color is required.", nameof(color));
        }

        if (NormalizeColor(color).Length > 32)
        {
            throw new ArgumentException("Tag color is too long.", nameof(color));
        }
    }

    private static string NormalizeColor(string color)
    {
        var normalized = color.Trim();
        return normalized.StartsWith('#') ? normalized : $"#{normalized}";
    }
}