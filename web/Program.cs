using Labirinto.Web.Models;
using Labirinto.Web.Services;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSingleton<MazeService>();

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapPost("/api/mazes", GenerateMaze);

app.MapPost("/api/mazes/solve", SolveMaze);

app.MapFallbackToFile("index.html");

app.Run();

IResult GenerateMaze(NewMazeRequest request, MazeService mazeService)
{
    if (!mazeService.TryGenerate(request.Difficulty, request.Stage, out var maze))
    {
        return Results.BadRequest(new { error = "Dificuldade ou fase inválida." });
    }

    return Results.Ok(maze);
}

IResult SolveMaze(SolveMazeRequest request, MazeService mazeService)
{
    var validationError = mazeService.Validate(request);
    if (validationError is not null)
    {
        return Results.BadRequest(new { error = validationError });
    }

    return Results.Ok(mazeService.Solve(request));
}
