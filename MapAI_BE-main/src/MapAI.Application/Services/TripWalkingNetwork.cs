using MapAI.Domain.Models.Trips;

namespace MapAI.Application.Services;

internal sealed class TripWalkingNetwork
{
    public const double SnapLimitMeters = 250;
    private readonly double[][] _nodes;
    private readonly List<(int Node, double Meters)>[] _neighbors;

    public TripWalkingNetwork(TripGraph graph)
    {
        _nodes = graph.Nodes;
        _neighbors = Enumerable.Range(0, _nodes.Length)
            .Select(_ => new List<(int Node, double Meters)>()).ToArray();
        foreach (var road in graph.Roads)
        {
            for (var i = 1; i < road.Nodes.Length; i++)
            {
                int a = road.Nodes[i - 1], b = road.Nodes[i];
                var meters = Distance(_nodes[a][1], _nodes[a][0], _nodes[b][1], _nodes[b][0]);
                _neighbors[a].Add((b, meters));
                _neighbors[b].Add((a, meters));
            }
        }
    }

    public int Closest(TripPlace place)
    {
        var best = double.PositiveInfinity;
        var index = -1;
        var lngScale = Math.Cos(place.Lat * Math.PI / 180);
        for (var i = 0; i < _nodes.Length; i++)
        {
            var dLat = _nodes[i][1] - place.Lat;
            var dLng = (_nodes[i][0] - place.Lng) * lngScale;
            var squared = dLat * dLat + dLng * dLng;
            if (squared >= best) continue;
            best = squared;
            index = i;
        }

        return index >= 0 && Distance(place.Lat, place.Lng, _nodes[index][1], _nodes[index][0]) <= SnapLimitMeters
            ? index : -1;
    }

    public Dictionary<int, double> Distances(int start, IEnumerable<int> stops, CancellationToken ct)
    {
        var pending = stops.ToHashSet();
        var measured = new Dictionary<int, double>();
        var best = new double[_nodes.Length];
        Array.Fill(best, double.PositiveInfinity);
        best[start] = 0;
        var queue = new PriorityQueue<int, double>();
        queue.Enqueue(start, 0);
        while (pending.Count > 0 && queue.TryDequeue(out var node, out var meters))
        {
            ct.ThrowIfCancellationRequested();
            if (meters > best[node]) continue;
            if (pending.Remove(node)) measured.Add(node, meters);
            foreach (var edge in _neighbors[node])
            {
                var next = meters + edge.Meters;
                if (next >= best[edge.Node]) continue;
                best[edge.Node] = next;
                queue.Enqueue(edge.Node, next);
            }
        }
        return measured;
    }

    public static double Distance(double aLat, double aLng, double bLat, double bLng)
    {
        const double rad = Math.PI / 180;
        var dLat = Math.Sin((bLat - aLat) * rad / 2);
        var dLng = Math.Sin((bLng - aLng) * rad / 2);
        var h = dLat * dLat + Math.Cos(aLat * rad) * Math.Cos(bLat * rad) * dLng * dLng;
        return 12_742_000 * Math.Asin(Math.Sqrt(Math.Min(1, h)));
    }
}
