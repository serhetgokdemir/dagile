using System.Globalization;

namespace Dagile.Application.Services;

public static class CalendarRange
{
    public const int FirstYear = 1900;
    public const int LastYear = 2100;
    public static bool Includes(int year) => year is >= FirstYear and <= LastYear;
    public static bool TryParse(string value, out DateOnly date) =>
        DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out date)
        && Includes(date.Year);
    public static string DateError => $"Geçerli bir tarih gir (yyyy-MM-dd). {Error}";
    public static string Error => $"Yıl {FirstYear} ile {LastYear} arasında olmalı.";
}
