using System;

class Program
{
    const int TAMANHO = 21;

    static char[,] labirinto = new char[TAMANHO, TAMANHO];

    static int jogadorLinha = 1;
    static int jogadorColuna = 1;

    static Random random = new Random();

    static void Main()
    {
        while (true)
        {
            Console.Clear();

            Console.WriteLine("======================================");
            Console.WriteLine("          LABIRINTO EM C#");
            Console.WriteLine("======================================");
            Console.WriteLine();
            Console.WriteLine("1 - Jogar");
            Console.WriteLine("2 - Resolver automaticamente");
            Console.WriteLine("3 - Sair");
            Console.WriteLine();

            Console.Write("Escolha uma opção: ");
            string opcao = Console.ReadLine() ?? "";

            if (opcao == "1")
            {
                NovoLabirinto();
                Jogar();
            }
            else if (opcao == "2")
            {
                NovoLabirinto();
                ResolverAutomaticamente();
            }
            else if (opcao == "3")
            {
                Console.WriteLine("\nPrograma encerrado.");
                break;
            }
            else
            {
                Console.WriteLine("\nOpção inválida!");
                Console.WriteLine("Pressione qualquer tecla...");
                Console.ReadKey();
            }
        }
    }

    // =========================================================
    // CRIA UM NOVO LABIRINTO
    // =========================================================

    static void NovoLabirinto()
    {
        jogadorLinha = 1;
        jogadorColuna = 1;

        // Preenche tudo com paredes
        for (int linha = 0; linha < TAMANHO; linha++)
        {
            for (int coluna = 0; coluna < TAMANHO; coluna++)
            {
                labirinto[linha, coluna] = '#';
            }
        }

        // Gera o caminho do labirinto
        GerarLabirinto(1, 1);

        // Entrada
        labirinto[1, 1] = 'P';

        // Saída
        labirinto[TAMANHO - 2, TAMANHO - 2] = 'S';
    }

    // =========================================================
    // GERAÇÃO RECURSIVA DO LABIRINTO
    // =========================================================

    static void GerarLabirinto(int linha, int coluna)
    {
        labirinto[linha, coluna] = '.';

        // Direções:
        // cima, baixo, esquerda e direita
        int[,] direcoes =
        {
            { -2, 0 },
            { 2, 0 },
            { 0, -2 },
            { 0, 2 }
        };

        // Embaralha as direções
        for (int i = 0; i < 4; i++)
        {
            int aleatorio = random.Next(4);

            int tempLinha = direcoes[i, 0];
            int tempColuna = direcoes[i, 1];

            direcoes[i, 0] = direcoes[aleatorio, 0];
            direcoes[i, 1] = direcoes[aleatorio, 1];

            direcoes[aleatorio, 0] = tempLinha;
            direcoes[aleatorio, 1] = tempColuna;
        }

        // Tenta cada direção
        for (int i = 0; i < 4; i++)
        {
            int novaLinha = linha + direcoes[i, 0];
            int novaColuna = coluna + direcoes[i, 1];

            // Verifica se está dentro do labirinto
            if (novaLinha <= 0 ||
                novaLinha >= TAMANHO - 1 ||
                novaColuna <= 0 ||
                novaColuna >= TAMANHO - 1)
            {
                continue;
            }

            // Só passa se ainda for uma parede
            if (labirinto[novaLinha, novaColuna] == '#')
            {
                // Abre a parede entre as duas posições
                int paredeLinha = linha + direcoes[i, 0] / 2;
                int paredeColuna = coluna + direcoes[i, 1] / 2;

                labirinto[paredeLinha, paredeColuna] = '.';

                // Chamada recursiva
                GerarLabirinto(novaLinha, novaColuna);
            }
        }
    }

    // =========================================================
    // MOSTRA O LABIRINTO
    // =========================================================

    static void MostrarLabirinto()
    {
        for (int linha = 0; linha < TAMANHO; linha++)
        {
            for (int coluna = 0; coluna < TAMANHO; coluna++)
            {
                Console.Write(labirinto[linha, coluna] + " ");
            }

            Console.WriteLine();
        }

        Console.WriteLine();
    }

    // =========================================================
    // MODO JOGADOR
    // =========================================================

    static void Jogar()
    {
        while (true)
        {
            Console.Clear();

            Console.WriteLine("======================================");
            Console.WriteLine("              JOGANDO");
            Console.WriteLine("======================================");
            Console.WriteLine();

            MostrarLabirinto();

            Console.WriteLine("W = Cima");
            Console.WriteLine("S = Baixo");
            Console.WriteLine("A = Esquerda");
            Console.WriteLine("D = Direita");
            Console.WriteLine("Q = Voltar ao menu");
            Console.WriteLine();

            Console.Write("Movimento: ");

            char tecla = char.ToLower(Console.ReadKey().KeyChar);

            if (tecla == 'q')
            {
                return;
            }

            int novaLinha = jogadorLinha;
            int novaColuna = jogadorColuna;

            if (tecla == 'w')
            {
                novaLinha--;
            }
            else if (tecla == 's')
            {
                novaLinha++;
            }
            else if (tecla == 'a')
            {
                novaColuna--;
            }
            else if (tecla == 'd')
            {
                novaColuna++;
            }

            // Verifica limites
            if (novaLinha < 0 ||
                novaLinha >= TAMANHO ||
                novaColuna < 0 ||
                novaColuna >= TAMANHO)
            {
                continue;
            }

            // Não permite atravessar paredes
            if (labirinto[novaLinha, novaColuna] == '#')
            {
                continue;
            }

            // Remove o jogador da posição anterior
            labirinto[jogadorLinha, jogadorColuna] = '.';

            jogadorLinha = novaLinha;
            jogadorColuna = novaColuna;

            // Verifica se chegou na saída
            if (labirinto[jogadorLinha, jogadorColuna] == 'S')
            {
                labirinto[jogadorLinha, jogadorColuna] = 'P';

                Console.Clear();

                Console.WriteLine("======================================");
                Console.WriteLine("             VITÓRIA!");
                Console.WriteLine("======================================");
                Console.WriteLine();

                MostrarLabirinto();

                Console.WriteLine("Você encontrou a saída!");
                Console.WriteLine();
                Console.WriteLine("Pressione qualquer tecla...");

                Console.ReadKey();

                return;
            }

            labirinto[jogadorLinha, jogadorColuna] = 'P';
        }
    }

    // =========================================================
    // RESOLUÇÃO RECURSIVA
    // =========================================================

    static bool ResolverLabirinto(int linha, int coluna)
    {
        // Saiu dos limites
        if (linha < 0 ||
            linha >= TAMANHO ||
            coluna < 0 ||
            coluna >= TAMANHO)
        {
            return false;
        }

        // Encontrou a saída
        if (labirinto[linha, coluna] == 'S')
        {
            return true;
        }

        // Só pode andar em caminhos
        if (labirinto[linha, coluna] != '.')
        {
            return false;
        }

        // Marca como parte do caminho
        labirinto[linha, coluna] = '*';

        // Cima
        if (ResolverLabirinto(linha - 1, coluna))
        {
            return true;
        }

        // Baixo
        if (ResolverLabirinto(linha + 1, coluna))
        {
            return true;
        }

        // Esquerda
        if (ResolverLabirinto(linha, coluna - 1))
        {
            return true;
        }

        // Direita
        if (ResolverLabirinto(linha, coluna + 1))
        {
            return true;
        }

        // Se não encontrou saída,
        // volta para trás.
        labirinto[linha, coluna] = '.';

        return false;
    }

    // =========================================================
    // RESOLVE AUTOMATICAMENTE
    // =========================================================

    static void ResolverAutomaticamente()
    {
        Console.Clear();

        Console.WriteLine("======================================");
        Console.WriteLine("       RESOLUÇÃO RECURSIVA");
        Console.WriteLine("======================================");
        Console.WriteLine();

        // Libera a posição inicial
        labirinto[1, 1] = '.';

        bool encontrou = ResolverLabirinto(1, 1);

        if (encontrou)
        {
            labirinto[1, 1] = 'P';

            Console.WriteLine("Caminho encontrado!");
            Console.WriteLine();

            MostrarLabirinto();

            Console.WriteLine("* = caminho encontrado");
            Console.WriteLine("P = início");
            Console.WriteLine("S = saída");
        }
        else
        {
            Console.WriteLine("Não foi possível encontrar a saída.");
        }

        Console.WriteLine();
        Console.WriteLine("Pressione qualquer tecla...");

        Console.ReadKey();
    }
}