# 🧩 Labirinto em C#

Projeto desenvolvido em **C#** utilizando o **.NET 10**, com o objetivo de demonstrar na prática os conceitos de **recursividade** e **backtracking** através da geração e resolução de labirintos.

## 🌐 Versão Web

O projeto original de console foi preservado. A nova versão web fica em `web/` e inclui uma interface responsiva, API ASP.NET Core, quatro dificuldades com três fases cada, vidas e armadilhas progressivas. O contrato da API está em [`web/openapi.yaml`](web/openapi.yaml).

### Executar o jogo web

Com o **.NET 10 SDK** instalado, na raiz do repositório execute:

```bash
dotnet run --project web/Labirinto.Web.csproj -- --urls http://localhost:5080
```

Abra [http://localhost:5080](http://localhost:5080) no navegador. A API e o frontend são servidos pelo mesmo processo; o progresso é salvo no `localStorage` do navegador.

### API

* `POST /api/mazes` — gera um labirinto para a dificuldade (`easy`, `medium`, `hard`, `extreme`) e fase (`1` a `3`) informadas.
* `POST /api/mazes/solve` — resolve a matriz enviada por busca recursiva e backtracking, evitando as posições de armadilhas informadas.

Na versão web, o jogador começa com três vidas. Espinhos e fogo ativo causam dano; placas de pressão acendem temporariamente as armadilhas de fogo, e armadilhas móveis aparecem nas dificuldades mais altas. Cada labirinto mantém uma rota segura até a saída, que também pode ser revelada pelo resolvedor automático.

Para executar o console original, continue usando `dotnet run` na raiz.

---

## 📌 Sobre o projeto

O programa gera automaticamente um **labirinto aleatório de 21 × 21 posições**.

A cada nova partida, um labirinto diferente é criado.

O usuário pode:

* 🎮 Jogar manualmente.
* 🤖 Resolver o labirinto automaticamente.
* 🔄 Gerar novos labirintos aleatórios.
* 🚪 Encontrar o caminho até a saída.
* 🧠 Visualizar o funcionamento da resolução recursiva.

---

# 🛠️ Tecnologias utilizadas

* **C#**
* **.NET 10**
* Aplicação de console
* Recursividade
* Backtracking
* Matriz bidimensional
* Git e GitHub

---

# 💻 Requisitos

Antes de executar o projeto, é necessário instalar:

### 1. .NET 10 SDK

O projeto foi desenvolvido utilizando o **.NET 10 SDK**.

Você pode baixar o SDK no site oficial da Microsoft:

[Baixar .NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0?utm_source=chatgpt.com)

Durante a instalação, utilize a versão **SDK**, e não apenas o Runtime.

### 2. Editor de código

Recomendamos o **Visual Studio Code**:

[Baixar Visual Studio Code](https://code.visualstudio.com/?utm_source=chatgpt.com)

Também é recomendado instalar a extensão:

**C# Dev Kit**

Ela fornece suporte para desenvolvimento em C# dentro do VS Code.

---

# 🔍 Verificando a instalação

Depois de instalar o .NET SDK, abra o **Prompt de Comando**, PowerShell ou terminal do VS Code.

Execute:

```bash
dotnet --version
```

Deve aparecer uma versão do .NET 10, por exemplo:

```text
10.0.400
```

Também é possível verificar todos os SDKs instalados com:

```bash
dotnet --list-sdks
```

---

# 📥 Como baixar o projeto

Clone o repositório utilizando:

```bash
git clone https://github.com/SEU_USUARIO/LabirintoCSharp.git
```

Entre na pasta:

```bash
cd LabirintoCSharp
```

---

# ▶️ Como executar o projeto

Depois de entrar na pasta do projeto, execute:

```bash
dotnet run
```

O projeto será compilado e iniciado automaticamente.

O menu principal será exibido:

```text
======================================
          LABIRINTO EM C#
======================================

1 - Jogar
2 - Resolver automaticamente
3 - Sair

Escolha uma opção:
```

---

# 🎮 Como jogar

Escolha a opção:

```text
1
```

O programa irá gerar um novo labirinto aleatório.

### Controles

| Tecla | Ação           |
| ----- | -------------- |
| `W`   | Cima           |
| `S`   | Baixo          |
| `A`   | Esquerda       |
| `D`   | Direita        |
| `Q`   | Voltar ao menu |

O objetivo é levar o jogador `P` até a saída `S`.

---

# 🤖 Resolução automática

No menu principal, escolha:

```text
2
```

O programa irá:

1. Gerar um novo labirinto.
2. Iniciar a busca pela saída.
3. Utilizar recursividade para explorar os caminhos.
4. Voltar quando encontrar um caminho sem saída.
5. Continuar tentando outras possibilidades.
6. Encontrar o caminho até a saída.

O caminho encontrado será representado pelo caractere:

```text
*
```

---

# 🧩 Símbolos do labirinto

| Símbolo | Significado        |
| ------- | ------------------ |
| `#`     | Parede             |
| `.`     | Caminho livre      |
| `P`     | Jogador / início   |
| `S`     | Saída              |
| `*`     | Caminho encontrado |

Exemplo:

```text
#####################
#P#.....#...........#
#.#.###.#.#########.#
#...#...#.......#...#
#####.#########.#.###
#.....#.......#.#...#
#.#####.#####.#.###.#
#.......#...#.#.....#
#.......#...#.......#
#####################
```

---

# 🔄 Como o labirinto é gerado

O programa começa criando uma matriz preenchida com paredes:

```text
#####################
#####################
#####################
#####################
#####################
```

Depois, a função `GerarLabirinto()` utiliza **recursividade** para abrir os caminhos.

A cada etapa, o algoritmo escolhe aleatoriamente uma direção:

* Cima
* Baixo
* Esquerda
* Direita

E chama novamente a própria função para continuar a construção.

---

# 🧠 Recursividade

A recursividade acontece quando uma função chama a si mesma.

Na geração do labirinto:

```csharp
GerarLabirinto(novaLinha, novaColuna);
```

Na resolução:

```csharp
ResolverLabirinto(linha - 1, coluna);
ResolverLabirinto(linha + 1, coluna);
ResolverLabirinto(linha, coluna - 1);
ResolverLabirinto(linha, coluna + 1);
```

Assim, o algoritmo consegue explorar diferentes posições do labirinto.

---

# ↩️ Backtracking

O **backtracking** acontece quando o algoritmo segue um caminho e percebe que não consegue continuar.

Nesse caso, ele retorna para a posição anterior e tenta outra direção.

Na implementação:

```csharp
labirinto[linha, coluna] = '.';

return false;
```

Esse processo permite que o programa volte atrás e procure outro caminho.

---

# 📁 Estrutura do projeto

```text
LabirintoCSharp/
│
├── Program.cs
├── LabirintoCSharp.csproj
├── README.md
└── .gitignore
```

### Program.cs

Contém toda a lógica do jogo:

* Menu
* Geração do labirinto
* Movimentação
* Resolução automática
* Recursividade
* Backtracking

### LabirintoCSharp.csproj

Arquivo de configuração do projeto .NET.

### README.md

Documentação do projeto.

### .gitignore

Define arquivos e pastas que não devem ser enviados para o GitHub.

---

# 🧪 Executando novamente

Sempre que quiser executar o projeto novamente:

```bash
cd LabirintoCSharp
```

Depois:

```bash
dotnet run
```

Não é necessário executar `dotnet new console` novamente.

---

# 🐛 Possíveis problemas

### `dotnet` não é reconhecido

Se aparecer uma mensagem semelhante a:

```text
'dotnet' não é reconhecido como um comando interno
```

Verifique se o **.NET SDK** está instalado corretamente e reinicie o terminal.

Depois teste novamente:

```bash
dotnet --version
```

### O projeto não compila

Execute:

```bash
dotnet restore
```

Depois:

```bash
dotnet build
```

E tente novamente:

```bash
dotnet run
```

---

# 🎯 Objetivo acadêmico

O projeto foi desenvolvido para demonstrar como a **recursividade** pode ser utilizada para resolver problemas que envolvem exploração de diferentes possibilidades.

O labirinto permite visualizar esse conceito de maneira prática:

```text
Recursividade
      ↓
Exploração dos caminhos
      ↓
Encontrou um caminho sem saída
      ↓
Backtracking
      ↓
Retorna e tenta outra possibilidade
      ↓
Encontra a saída
```

---

# 👨‍💻 Autor

Projeto desenvolvido para fins acadêmicos utilizando **C# e .NET 10**.
