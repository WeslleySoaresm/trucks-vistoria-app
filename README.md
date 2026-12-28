# CheckFrota

Aplicação de gestão de vistorias veiculares para equipes de campo. O sistema reúne
cadastro de vistorias, registro de evidências, geolocalização, acompanhamento de
produtividade, histórico, checklist de veículos e chat interno.

<p align="center">
  <img src="./public/CheckFrotas.png" alt="Tela inicial do CheckFrota" width="900">
</p>

## Arquitetura

O repositório contém três partes:

- **Frontend web:** React 19 e Vite.
- **Aplicativos nativos:** o mesmo frontend empacotado com Capacitor 8 para Android
  e iOS.
- **API:** ASP.NET Core 9, Entity Framework Core e PostgreSQL.

Supabase Auth é usado para autenticação e acesso ao Storage. A API executa as operações
de usuários, clientes, vistorias e chat. Alguns recursos de produtividade utilizam
Recharts, os relatórios usam XLSX e o chat em tempo real pode ser integrado com Ably.

### Fotografias de uma vistoria

Antes de finalizar, adicione uma fotografia de cada ângulo: frente, traseira,
lateral esquerda, lateral direita, interior e painel com quilometragem. Indique
se existem avarias; em caso afirmativo, adicione também uma fotografia das
avarias. Pode adicionar até 10 fotografias e alterar o ângulo associado a cada
uma, incluindo fotografias recuperadas de um rascunho anterior.

A classificação por ângulo e a resposta sobre avarias são guardadas no rascunho
local. A API existente guarda as fotografias como evidências, mas ainda não guarda
essas classificações depois de a vistoria ser finalizada.

```text
.
├── src/                           # Frontend React
├── public/                        # Assets públicos
├── TrucksVistoria.API/            # Web API ASP.NET Core
├── TrucksVistoria.Domain/         # Entidades de domínio
├── TrucksVistoria.Infrastructure/ # DbContext e migrations
├── android/                       # Projeto Capacitor Android
└── ios/                           # Projeto Capacitor iOS
```

## Requisitos

- Node.js 22 ou mais recente
- npm 10 ou mais recente
- .NET SDK 9
- PostgreSQL ou Supabase PostgreSQL
- Android Studio para Android
- macOS e Xcode para iOS

## Configuração

Crie o arquivo de ambiente do frontend a partir do modelo:

```bash
cp .env.example .env
```

Preencha:

```dotenv
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua_chave_publica_anon
VITE_EMAIL_AD=email_admin_opcional
VITE_ABLY_KEY=chave_publica_ably_opcional
```

- `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` são obrigatórias.
- `VITE_EMAIL_AD` é opcional e define um acesso administrativo de contingência.
- `VITE_ABLY_KEY` só é necessária para a integração em tempo real do chat.
- Nunca use a chave `service_role` no frontend. As variáveis `VITE_*` ficam
  incorporadas ao build entregue ao navegador ou ao aplicativo.

Para a API, forneça a conexão PostgreSQL no ambiente do processo:

```bash
export ConnectionStrings__DefaultConnection='Host=...;Database=...;Username=...;Password=...;SSL Mode=Require;Trust Server Certificate=true'
export Supabase__Url='https://seu-projeto.supabase.co'
export Supabase__AnonKey='sua_chave_publica_anon'
```

Não grave credenciais reais em `appsettings.json`. No Render, cadastre
`ConnectionStrings__DefaultConnection`, `Supabase__Url` e `Supabase__AnonKey`
nas variáveis de ambiente do serviço. A chave anônima é usada somente para
validar a sessão enviada pelo frontend ao consultar ou alterar permissões.

### Supabase Auth

Nos ajustes de URL do projeto Supabase, adicione os callbacks usados pelo aplicativo:

- `http://localhost:5173/login`
- URL pública do frontend terminando em `/login`
- URL pública do frontend terminando em `/atualizar-senha`
- `com.checkfrota.app://auth/callback`
- `com.checkfrota.app://atualizar-senha`

Para login com Google, habilite o provider Google no Supabase e configure o mesmo
conjunto de URLs permitidas.

## Executar localmente

### Frontend

```bash
npm install
npm run dev
```

O Vite inicia o frontend em `http://localhost:5173/`.

## Rotas do frontend

- `/`: página inicial pública do CheckFrota;
- `/login`: autenticação e acesso ao sistema;
- `/demo`: demonstração local com dados fictícios, sem chamadas ao banco;
- `/atualizar-senha`: rota de compatibilidade do fluxo de recuperação do Supabase.

Em hospedagens SPA, direcione rotas não encontradas para `index.html`. O arquivo
`vercel.json` já contém essa configuração para a Vercel.

> As chamadas de dados da aplicação apontam atualmente para a API publicada em
> `https://trucks-vistoria-app-1.onrender.com/api`. Para usar outra API, atualize as
> constantes `API_URL` dos componentes de frontend.

### API

Em outro terminal, com a variável `ConnectionStrings__DefaultConnection` definida:

```bash
dotnet restore TrucksVistoria.API/TrucksVistoria.API.csproj
dotnet run --project TrucksVistoria.API/TrucksVistoria.API.csproj
```

Em desenvolvimento, o Swagger fica disponível nas URLs informadas pelo terminal e
no perfil de lançamento da API.

### Docker

O `Dockerfile` publica somente a API na porta 8080:

```bash
docker build -t checkfrota-api .
docker run --rm -p 8080:8080 \
  -e ConnectionStrings__DefaultConnection='sua_connection_string' \
  checkfrota-api
```

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o frontend Vite |
| `npm run build` | Gera o build web em `dist/` |
| `npm run preview` | Serves o build web localmente |
| `npm run lint` | Executa o ESLint |
| `npm run mobile:sync` | Valida o ambiente, cria o build e sincroniza Capacitor |
| `npm run mobile:android` | Sincroniza e abre o projeto no Android Studio |
| `npm run mobile:ios` | Sincroniza e abre o projeto no Xcode |
| `npm run deploy` | Publica `dist/` no GitHub Pages |

## Android

Instale as dependências, configure o `.env` e sincronize os arquivos web:

```bash
npm install
npm run mobile:sync
npm run mobile:android
```

Abra o projeto e execute pela interface do Android Studio. O APK de depuração também
pode ser gerado pela linha de comando:

```bash
cd android
./gradlew assembleDebug
```

O resultado fica em
`android/app/build/outputs/apk/debug/app-debug.apk`.

## iOS

O projeto iOS requer macOS:

```bash
npm install
npm run mobile:sync
npm run mobile:ios
```

No Xcode:

1. Abra o esquema `App`.
2. Selecione o Apple Developer Team.
3. Ajuste a assinatura em **Signing & Capabilities**.
4. Escolha um dispositivo ou simulador e execute.

Sempre rode `npm run mobile:sync` depois de alterar o frontend ou as dependências
do Capacitor. O comando exige as variáveis públicas do Supabase e impede o envio
de um build nativo sem elas.

## Recursos principais

- Autenticação por e-mail/senha e Google.
- Recuperação de senha e abertura de deep links em aplicativos nativos.
- Cadastro de usuários, clientes e veículos.
- Registro de vistorias, fotos, checklist e coordenadas.
- Dashboards separados para gestores e funcionários.
- Histórico, filtros, paginação, exclusão e exportação.
- Consulta de veículos com sincronização da fila offline.
- Chat interno entre usuários da mesma empresa.
- Tema claro/escuro e interface responsiva.

## Deploy

### Frontend

```bash
npm run build
```

Publique o diretório `dist/` em uma hospedagem estática. Configure as variáveis
`VITE_*` no ambiente de build e mantenha HTTPS habilitado para câmera, autenticação
e geolocalização.

### API

O Dockerfile foi preparado para plataformas que recebem conexões na porta 8080.
Configure a connection string por variável de ambiente e execute
`dotnet publish` ou construa a imagem Docker.

## Banco de dados e migrations

As migrations ficam em `TrucksVistoria.Infrastructure/Migrations/`.
Para aplicar mudanças em um banco configurado:

```bash
dotnet ef database update \
  --project TrucksVistoria.Infrastructure \
  --startup-project TrucksVistoria.API
```

A migration `AdicionarPermissoesPorPerfil` cria a tabela de módulos liberados
por empresa e perfil. O administrador é identificado pelo `TipoUsuario` ou
`Cargo` `admin` no banco e pode configurar os perfis `gestor` e `funcionario`
pela tela **Acessos**.

A migration `AdicionarPermissoesPorUsuario` acrescenta ajustes individuais por
empresa, usuário e módulo. Na API, cada ajuste individual substitui o valor do
perfil; remover o ajuste volta a usar o perfil. Somente administradores da mesma
empresa podem consultar ou alterar esses ajustes. As permissões de administradores
e o módulo de administração de acessos não são editáveis individualmente.

Os endpoints autenticados `GET /api/usuario/permissoes/usuarios` e
`GET /api/usuario/permissoes/usuarios/{id}` listam usuários da empresa e os
respectivos acessos. Para atualizar apenas os módulos informados, envie
`PUT /api/usuario/permissoes/usuarios/{id}` com, por exemplo,
`{"permissions":{"dados":true,"nova":false,"historico":null}}`. O valor `null`
remove o ajuste e restaura a herança do perfil.

Na tela **Acessos**, o administrador pode selecionar um usuário e ajustar os
módulos com interruptores ou restaurar o padrão do perfil. Os módulos que a
navegação atual reserva a outro perfil permanecem indisponíveis até que a proteção
dos dados seja implementada. A interface e os endpoints não garantem bloqueio
de dados nas demais rotas da API ou no Storage.

Antes de publicar a API, faça backup e avalie as migrations pendentes, inclusive
`AdicionarPermissoesPorPerfil` e `PersistirPneusChecklist`.

Se o comando `dotnet ef` não estiver instalado:

```bash
dotnet tool install --global dotnet-ef
```

## Segurança

- Não versione `.env` nem credenciais do banco.
- Mantenha somente a chave pública `anon` do Supabase no frontend.
- Restrinja origens, políticas RLS e permissões de Storage no Supabase antes do
  ambiente de produção.
- Revogue e substitua qualquer segredo que tenha sido exposto anteriormente.

