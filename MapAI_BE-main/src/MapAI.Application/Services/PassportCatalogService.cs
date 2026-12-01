using System.Globalization;
using System.Text;
using MapAI.Domain.Entities;
using MapAI.Domain.Models.Passport;
using MapAI.Infrastructure.Interfaces;
using Microsoft.Extensions.Caching.Memory;

namespace MapAI.Application.Services;

public sealed class PassportCatalogService(ILocationRepository locations, IMemoryCache cache)
{
    private const string CacheKey = "travel-passport:destinations";

    public async Task<IReadOnlyList<PassportDestination>> GetDestinationsAsync(CancellationToken ct)
    {
        if (cache.TryGetValue<PassportDestination[]>(CacheKey, out var cached) && cached is not null)
            return cached;

        var source = await locations.GetAllAsync();
        ct.ThrowIfCancellationRequested();
        var destinations = source.Select(ToDestination).OfType<PassportDestination>()
            .OrderBy(place => place.Name, StringComparer.OrdinalIgnoreCase).ToArray();
        cache.Set(CacheKey, destinations, TimeSpan.FromMinutes(15));
        return destinations;
    }

    private static PassportDestination? ToDestination(LocationEntity location)
    {
        // Covers the project's Đà Nẵng destinations from Hải Vân to Ngũ Hành Sơn.
        if (location.Latitude is not (>= 15.90 and <= 16.27) ||
            location.Longitude is not (>= 107.85 and <= 108.40) ||
            string.IsNullOrWhiteSpace(location.Title) ||
            string.IsNullOrWhiteSpace(location.Id) || location.Id.Length > 160)
            return null;

        var type = Fold(location.Category + " " + location.Tags);
        var name = Fold(location.Title);
        string? theme = null;
        if (Has(type, "food", "restaurant", "cafe", "coffee", "am thuc", "quan an", "nha hang", "dac san"))
            theme = PassportRules.Food;
        else if (Has(type, "beach", "island", "bai bien", "bien dao", "bai tam", "ban dao") ||
                 Has(name, "bien my khe", "ban dao son tra", "deo hai van", "bai but", "bai rang", "bai bien non nuoc",
                     "bai bien pham van dong", "bai bien man thai"))
            theme = PassportRules.Sea;
        else if (Has(type, "culture", "historic", "museum", "heritage", "monument", "temple", "pagoda",
                     "van hoa", "bao tang", "di tich", "danh thang", "chua") ||
                 Has(name, "cau rong", "ngu hanh son", "cho han", "bao tang", "chua", "lang da non nuoc", "cau song han"))
            theme = PassportRules.Culture;
        else if (Has(name, "mi quang", "my quang", "banh xeo", "bun cha ca", "banh trang cuon", "nha hang", "quan an", "cafe"))
            theme = PassportRules.Food;

        return theme is null ? null : new PassportDestination(location.Id, location.Title.Trim(), theme,
            location.Latitude, location.Longitude, location.Address?.Trim());
    }

    private static bool Has(string words, params string[] terms) =>
        terms.Any(term => words.Contains($" {term} ", StringComparison.Ordinal));

    private static string Fold(string text)
    {
        var parts = text.ToLowerInvariant().Normalize(NormalizationForm.FormD)
            .Where(character => CharUnicodeInfo.GetUnicodeCategory(character) != UnicodeCategory.NonSpacingMark)
            .Select(character => character == 'đ' ? 'd' : char.IsLetterOrDigit(character) ? character : ' ');
        return " " + string.Join(' ', new string(parts.ToArray()).Split(' ', StringSplitOptions.RemoveEmptyEntries)) + " ";
    }
}
