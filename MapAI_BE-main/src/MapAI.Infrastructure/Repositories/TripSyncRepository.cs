using System.Text.Json;
using MapAI.Domain.Models.Trips;
using MapAI.Domain.Ports;
using Npgsql;
using NpgsqlTypes;

namespace MapAI.Infrastructure.Repositories;

public sealed class TripSyncRepository(NpgsqlDataSource dataSource) : ITripSyncRepository
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private const string Insert = """
        insert into public.trip_plans (user_id, id, revision, mutation_id, deleted, plan)
        values (@owner, @id, 1, @mutation, @deleted, @plan)
        on conflict (user_id, id) do nothing
        """;
    private const string Update = """
        update public.trip_plans
        set revision = revision + 1, mutation_id = @mutation, deleted = @deleted, plan = @plan
        where user_id = @owner and id = @id and revision = @revision and mutation_id <> @mutation
        """;
    private const string Read = """
        select id, revision, mutation_id, deleted, plan
        from public.trip_plans where user_id = @owner order by id
        """;

    public async Task<TripSyncResponse> SyncAsync(
        string owner, IReadOnlyList<TripRevision> changes, CancellationToken cancellationToken)
    {
        await using var connection = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken);
        foreach (var change in changes.OrderBy(change => change.Id))
        {
            await using var write = new NpgsqlCommand(change.Revision == 0 ? Insert : Update, connection, tx);
            write.Parameters.AddWithValue("owner", owner);
            write.Parameters.AddWithValue("id", change.Id);
            write.Parameters.AddWithValue("revision", change.Revision);
            write.Parameters.AddWithValue("mutation", change.MutationId);
            write.Parameters.AddWithValue("deleted", change.Deleted);
            write.Parameters.AddWithValue("plan", NpgsqlDbType.Jsonb,
                change.Plan is null ? DBNull.Value : JsonSerializer.Serialize(change.Plan, JsonOptions));
            await write.ExecuteNonQueryAsync(cancellationToken);
        }

        var trips = new List<TripRevision>();
        await using (var read = new NpgsqlCommand(Read, connection, tx))
        {
            read.Parameters.AddWithValue("owner", owner);
            await using var reader = await read.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                var plan = reader.IsDBNull(4) ? null : JsonSerializer.Deserialize<TripPlan>(reader.GetString(4), JsonOptions);
                trips.Add(new TripRevision(reader.GetGuid(0), reader.GetInt32(1), reader.GetGuid(2), reader.GetBoolean(3), plan));
            }
        }

        await tx.CommitAsync(cancellationToken);
        return new TripSyncResponse(owner, trips);
    }
}
