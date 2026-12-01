namespace MapAI.Domain.Models.Ai;

public sealed record GeminiImage(string MimeType, string Base64);

public sealed record VisualScanRequest(string? Mode, string? MimeType, string? ImageBase64);

public sealed record VisualScanEntry(
    string Original, string Vietnamese, string English, string? NoteVi, string? NoteEn,
    string? MenuNoticeVi, string? MenuNoticeEn, string? PriceLabel, int? PriceVnd);

public sealed record VisualScanResult(string Mode, bool IsPartial, VisualScanEntry[] Entries);
