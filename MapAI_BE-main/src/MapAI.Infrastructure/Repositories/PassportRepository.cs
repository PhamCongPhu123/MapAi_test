using System.Text.Json;
using MapAI.Domain.Models.Passport;
using MapAI.Domain.Ports;
using Npgsql;
using NpgsqlTypes;

namespace MapAI.Infrastructure.Repositories;

public sealed class PassportRepository(NpgsqlDataSource dataSource) : IPassportRepository
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<PassportSyncResponse> SyncAsync(string ownerId, IReadOnlyList<PassportStampSubmission> submissions,
        IReadOnlyDictionary<string, PassportDestination> catalog, CancellationToken ct)
    {
        await using var connection = await dataSource.OpenConnectionAsync(ct);
        await using var transaction = await connection.BeginTransactionAsync(ct);

        if (submissions.Any(submission => catalog.ContainsKey(submission.LocationId!)))
        {
            await using var insert = new NpgsqlCommand("""
                insert into public.user_passports (user_id) values (@owner) on conflict (user_id) do nothing
                """, connection, transaction);
            insert.Parameters.AddWithValue("owner", ownerId);
            await insert.ExecuteNonQueryAsync(ct);
        }

        PassportStamp[] previousStamps = [];
        PassportBadge[] previousBadges = [];
        await using (var select = new NpgsqlCommand("""
            select stamps, badges from public.user_passports where user_id = @owner for update
            """, connection, transaction))
        {
            select.Parameters.AddWithValue("owner", ownerId);
            await using var reader = await select.ExecuteReaderAsync(ct);
            if (await reader.ReadAsync(ct))
            {
                previousStamps = JsonSerializer.Deserialize<PassportStamp[]>(reader.GetString(0), JsonOptions) ?? [];
                previousBadges = JsonSerializer.Deserialize<PassportBadge[]>(reader.GetString(1), JsonOptions) ?? [];
            }
        }

        var stamps = previousStamps.ToDictionary(stamp => stamp.LocationId, StringComparer.Ordinal);
        var unavailable = new List<string>();
        foreach (var submission in submissions)
        {
            var id = submission.LocationId!;
            var checkedInAt = submission.CheckedInAt.ToUniversalTime();
            if (stamps.TryGetValue(id, out var existing))
            {
                if (checkedInAt < existing.CheckedInAt) stamps[id] = existing with { CheckedInAt = checkedInAt };
            }
            else if (catalog.TryGetValue(id, out var place))
                stamps[id] = new PassportStamp(id, place.Name, place.Theme, checkedInAt);
            else
                unavailable.Add(id);
        }

        var snapshot = stamps.Values.OrderByDescending(stamp => stamp.CheckedInAt)
            .ThenBy(stamp => stamp.LocationId, StringComparer.Ordinal).ToArray();
        var badges = PassportRules.EarnedBadges(snapshot);
        if (!snapshot.SequenceEqual(previousStamps) || !badges.SequenceEqual(previousBadges))
        {
            await using var update = new NpgsqlCommand("""
                update public.user_passports set stamps = @stamps, badges = @badges, updated_at = now()
                where user_id = @owner
                """, connection, transaction);
            update.Parameters.AddWithValue("owner", ownerId);
            update.Parameters.AddWithValue("stamps", NpgsqlDbType.Jsonb, JsonSerializer.Serialize(snapshot, JsonOptions));
            update.Parameters.AddWithValue("badges", NpgsqlDbType.Jsonb, JsonSerializer.Serialize(badges, JsonOptions));
            await update.ExecuteNonQueryAsync(ct);
        }

        await transaction.CommitAsync(ct);
        return new PassportSyncResponse(ownerId, snapshot, badges, unavailable.ToArray());
    }
}
