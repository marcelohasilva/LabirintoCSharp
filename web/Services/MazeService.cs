using Labirinto.Web.Models;

namespace Labirinto.Web.Services;

public sealed class MazeService
{
    private static readonly IReadOnlyDictionary<string, int[]> SizesByDifficulty =
        new Dictionary<string, int[]>(StringComparer.OrdinalIgnoreCase)
        {
            ["easy"] = [15, 17, 21],
            ["medium"] = [23, 25, 29],
            ["hard"] = [31, 35, 39],
            ["extreme"] = [43, 47, 51]
        };

    private static readonly (int Row, int Column)[] Directions =
    [
        (-2, 0),
        (2, 0),
        (0, -2),
        (0, 2)
    ];

    private readonly Random _random = Random.Shared;

    public bool TryGenerate(string difficulty, int stage, out MazeResponse maze)
    {
        maze = null!;

        if (string.IsNullOrWhiteSpace(difficulty) ||
            !SizesByDifficulty.TryGetValue(difficulty, out var sizes) ||
            stage < 1 ||
            stage > sizes.Length)
        {
            return false;
        }

        var size = sizes[stage - 1];
        var grid = new char[size, size];
        for (var row = 0; row < size; row++)
        {
            for (var column = 0; column < size; column++)
            {
                grid[row, column] = '#';
            }
        }

        GenerateFrom(grid, 1, 1, size);

        var rows = new string[size];
        for (var row = 0; row < size; row++)
        {
            var line = new char[size];
            for (var column = 0; column < size; column++)
            {
                line[column] = grid[row, column];
            }

            rows[row] = new string(line);
        }

        var start = new Position(1, 1);
        var exit = new Position(size - 2, size - 2);
        var safePath = FindPath(rows, start, exit);
        maze = new MazeResponse(
            difficulty.ToLowerInvariant(),
            stage,
            size,
            rows,
            start,
            exit,
            GenerateTraps(difficulty, stage, rows, safePath));
        return true;
    }

    public string? Validate(SolveMazeRequest request)
    {
        if (request.Rows is null || request.Start is null || request.Exit is null)
        {
            return "O labirinto, a entrada e a saída são obrigatórios.";
        }

        var size = request.Rows.Length;
        if (size < 5 || size > 51 || size % 2 == 0 ||
            request.Rows.Any(row => row is null || row.Length != size))
        {
            return "O labirinto deve ser uma matriz quadrada ímpar entre 5 e 51.";
        }

        if (request.Rows.Any(row => row.Any(cell => cell is not '#' and not '.')))
        {
            return "A matriz aceita apenas paredes (#) e caminhos (.).";
        }

        if (!IsInside(request.Start, size) ||
            !IsInside(request.Exit, size) ||
            request.Start == request.Exit ||
            request.Rows[request.Start.Row][request.Start.Column] != '.' ||
            request.Rows[request.Exit.Row][request.Exit.Column] != '.')
        {
            return "A entrada e a saída devem apontar para caminhos válidos.";
        }

        if (request.Traps?.Any(trap =>
                trap is null ||
                !IsInside(trap, size) ||
                trap == request.Start ||
                trap == request.Exit ||
                request.Rows[trap.Row][trap.Column] != '.') == true)
        {
            return "As armadilhas devem apontar para caminhos válidos, fora da entrada e da saída.";
        }

        return null;
    }

    public SolveMazeResponse Solve(SolveMazeRequest request)
    {
        var size = request.Rows.Length;
        var visited = new bool[size, size];
        var path = new List<Position>();
        var traps = request.Traps?.ToHashSet() ?? [];
        var exploredCells = 0;
        var solved = Search(request.Start.Row, request.Start.Column);

        return new SolveMazeResponse(solved, exploredCells, solved ? path.ToArray() : []);

        bool Search(int row, int column)
        {
            if (row < 0 || row >= size ||
                column < 0 || column >= size ||
                visited[row, column] ||
                request.Rows[row][column] == '#' ||
                traps.Contains(new Position(row, column)))
            {
                return false;
            }

            visited[row, column] = true;
            exploredCells++;
            path.Add(new Position(row, column));

            if (row == request.Exit.Row && column == request.Exit.Column)
            {
                return true;
            }

            if (Search(row - 1, column) ||
                Search(row + 1, column) ||
                Search(row, column - 1) ||
                Search(row, column + 1))
            {
                return true;
            }

            path.RemoveAt(path.Count - 1);
            return false;
        }
    }

    private MazeTrap[] GenerateTraps(
        string difficulty,
        int stage,
        string[] rows,
        Position[] safePath)
    {
        var safePathSet = safePath.ToHashSet();
        var available = new List<Position>();
        for (var row = 1; row < rows.Length - 1; row++)
        {
            for (var column = 1; column < rows.Length - 1; column++)
            {
                var position = new Position(row, column);
                if (rows[row][column] == '.' && !safePathSet.Contains(position))
                {
                    available.Add(position);
                }
            }
        }

        var traps = new List<MazeTrap>();
        var reserved = new HashSet<Position>();
        var mobileCount = difficulty.ToLowerInvariant() switch
        {
            "hard" => 1,
            "extreme" => 2,
            _ => 0
        };

        var patrolPairs = new List<(Position First, Position Second)>();
        foreach (var position in available)
        {
            foreach (var (row, column) in new[] { (1, 0), (0, 1) })
            {
                var neighbor = new Position(position.Row + row, position.Column + column);
                if (available.Contains(neighbor))
                {
                    patrolPairs.Add((position, neighbor));
                }
            }
        }
        Shuffle(patrolPairs);

        foreach (var pair in patrolPairs)
        {
            if (traps.Count >= mobileCount)
            {
                break;
            }

            if (reserved.Contains(pair.First) || reserved.Contains(pair.Second))
            {
                continue;
            }

            reserved.Add(pair.First);
            reserved.Add(pair.Second);
            var patrolPath = new[] { pair.First, pair.Second };
            traps.Add(new MazeTrap("mobile", pair.First, patrolPath, 0, 0, 0));
        }

        var candidates = available.Where(position => !reserved.Contains(position)).ToList();
        Shuffle(candidates);
        var candidateIndex = 0;

        void AddTraps(string type, int count)
        {
            for (var index = 0; index < count && candidateIndex < candidates.Count; index++)
            {
                var position = candidates[candidateIndex++];
                var period = type == "fire" ? _random.Next(2400, 4201) : 0;
                var active = type == "fire" ? _random.Next(1000, Math.Max(1001, period / 2)) : 0;
                var offset = type == "fire" ? _random.Next(period) : 0;
                traps.Add(new MazeTrap(type, position, [], period, active, offset));
            }
        }

        switch (difficulty.ToLowerInvariant())
        {
            case "easy":
                AddTraps("spikes", 2 + stage);
                AddTraps("pressure", 1);
                break;
            case "medium":
                AddTraps("spikes", 3 + stage);
                AddTraps("fire", 1 + stage);
                AddTraps("pressure", 1);
                break;
            case "hard":
                AddTraps("spikes", 4 + stage);
                AddTraps("fire", 2 + stage);
                AddTraps("pressure", 2);
                break;
            case "extreme":
                AddTraps("spikes", 5 + stage);
                AddTraps("fire", 3 + stage);
                AddTraps("pressure", 3);
                break;
        }

        return traps.ToArray();
    }

    private Position[] FindPath(string[] rows, Position start, Position exit)
    {
        var size = rows.Length;
        var visited = new bool[size, size];
        var parents = new Position?[size, size];
        var queue = new Queue<Position>();
        visited[start.Row, start.Column] = true;
        queue.Enqueue(start);
        var directions = new[] { (-1, 0), (1, 0), (0, -1), (0, 1) };

        while (queue.TryDequeue(out var current))
        {
            if (current == exit)
            {
                break;
            }

            foreach (var (rowOffset, columnOffset) in directions)
            {
                var row = current.Row + rowOffset;
                var column = current.Column + columnOffset;
                if (row < 0 || row >= size ||
                    column < 0 || column >= size ||
                    visited[row, column] ||
                    rows[row][column] == '#')
                {
                    continue;
                }

                var next = new Position(row, column);
                visited[row, column] = true;
                parents[row, column] = current;
                queue.Enqueue(next);
            }
        }

        var path = new List<Position>();
        var position = exit;
        while (position != start)
        {
            path.Add(position);
            position = parents[position.Row, position.Column]!;
        }

        path.Add(start);
        path.Reverse();
        return path.ToArray();
    }

    private void Shuffle<T>(IList<T> items)
    {
        for (var index = items.Count - 1; index > 0; index--)
        {
            var other = _random.Next(index + 1);
            (items[index], items[other]) = (items[other], items[index]);
        }
    }

    private void GenerateFrom(char[,] grid, int row, int column, int size)
    {
        grid[row, column] = '.';
        var directions = Directions.ToArray();
        for (var index = directions.Length - 1; index > 0; index--)
        {
            var other = _random.Next(index + 1);
            (directions[index], directions[other]) = (directions[other], directions[index]);
        }

        foreach (var direction in directions)
        {
            var nextRow = row + direction.Row;
            var nextColumn = column + direction.Column;

            if (nextRow <= 0 || nextRow >= size - 1 ||
                nextColumn <= 0 || nextColumn >= size - 1 ||
                grid[nextRow, nextColumn] != '#')
            {
                continue;
            }

            grid[row + direction.Row / 2, column + direction.Column / 2] = '.';
            GenerateFrom(grid, nextRow, nextColumn, size);
        }
    }

    private static bool IsInside(Position position, int size) =>
        position.Row >= 0 && position.Row < size &&
        position.Column >= 0 && position.Column < size;
}
