namespace Labirinto.Web.Models;

public sealed record NewMazeRequest(string Difficulty, int Stage);

public sealed record Position(int Row, int Column);

public sealed record MazeTrap(
    string Type,
    Position Position,
    Position[] PatrolPath,
    int PeriodMilliseconds,
    int ActiveMilliseconds,
    int OffsetMilliseconds);

public sealed record MazeResponse(
    string Difficulty,
    int Stage,
    int Size,
    string[] Rows,
    Position Start,
    Position Exit,
    MazeTrap[] Traps);

public sealed record SolveMazeRequest(
    string[] Rows,
    Position Start,
    Position Exit,
    Position[]? Traps = null);

public sealed record SolveMazeResponse(
    bool Solved,
    int ExploredCells,
    Position[] Path);
