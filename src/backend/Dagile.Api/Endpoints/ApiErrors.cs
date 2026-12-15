using System.Data.Common;
using System.Diagnostics;
using Microsoft.EntityFrameworkCore;

namespace Dagile.Api.Endpoints;

internal static class ApiErrors
{
    public static IResult Invalid(string detail) => Results.Problem(statusCode: 400, detail: detail);

    public static IResult Conflict(string detail) => Results.Problem(statusCode: 409, detail: detail);

    public static int StatusCode(Exception exception) => exception switch
    {
        BadHttpRequestException badRequest => badRequest.StatusCode,
        DbUpdateConcurrencyException => 409,
        DbException { IsTransient: true } or DbUpdateException { InnerException: DbException { IsTransient: true } } => 503,
        _ => 500
    };

    public static void Customize(ProblemDetailsContext context)
    {
        var problem = context.ProblemDetails;
        var (title, detail) = problem.Status switch
        {
            400 => ("Geçersiz istek", "İstek bilgilerini ve veri biçimini kontrol et."),
            404 => ("Bulunamadı", "İstenen kayıt veya adres bulunamadı."),
            405 => ("Geçersiz yöntem", "Bu adreste istenen işlem desteklenmiyor."),
            409 => ("Değişiklik çakışması", "Veriler değişmiş. Güncel listeyi yükle."),
            413 => ("İstek çok büyük", "Gönderilen verinin boyutunu küçült."),
            415 => ("Geçersiz içerik türü", "İstek gövdesini JSON olarak gönder."),
            503 => ("Hizmet kullanılamıyor", "Sunucuya geçici olarak erişilemiyor."),
            >= 500 => ("Sunucu hatası", "Sunucu isteği işlerken beklenmeyen bir hata oluştu."),
            _ => ("İstek reddedildi", "İstek tamamlanamadı.")
        };

        problem.Title = title;
        problem.Detail ??= detail;
        problem.Extensions["traceId"] = Activity.Current?.Id ?? context.HttpContext.TraceIdentifier;
    }
}
