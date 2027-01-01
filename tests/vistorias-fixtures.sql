CREATE SCHEMA "MobileTrucks";
CREATE TABLE "MobileTrucks"."Usuarios" (
  "Id" uuid PRIMARY KEY, "Nome" text NOT NULL, "Email" text NOT NULL,
  "EmpresaNome" text NOT NULL, "PasswordHash" text NOT NULL, "Cargo" text NOT NULL,
  "DataCriacao" timestamptz NOT NULL, "FotoUrl" varchar(255),
  "StatusPresenca" varchar(20) NOT NULL, "TipoUsuario" varchar(30) NOT NULL
);
CREATE TABLE "MobileTrucks"."RolePermissions" (
  "Id" uuid PRIMARY KEY, "EmpresaNome" varchar(120) NOT NULL, "Role" varchar(30) NOT NULL,
  "Permission" varchar(50) NOT NULL, "Enabled" boolean NOT NULL, "UpdatedAtUtc" timestamptz NOT NULL,
  UNIQUE ("EmpresaNome", "Role", "Permission")
);
CREATE TABLE "MobileTrucks"."UserPermissions" (
  "Id" uuid PRIMARY KEY, "EmpresaNome" varchar(120) NOT NULL,
  "UsuarioId" uuid NOT NULL REFERENCES "MobileTrucks"."Usuarios" ("Id") ON DELETE CASCADE,
  "Permission" varchar(50) NOT NULL, "Enabled" boolean NOT NULL, "UpdatedAtUtc" timestamptz NOT NULL,
  UNIQUE ("EmpresaNome", "UsuarioId", "Permission")
);
CREATE TABLE "MobileTrucks"."Veiculos" (
  "Placa" text PRIMARY KEY, "ClienteNome" text NOT NULL,
  "Modelo" text NOT NULL, "DataCadastro" timestamptz NOT NULL
);
CREATE TABLE "MobileTrucks"."Vistorias" (
  "Id" uuid PRIMARY KEY, "Placa" text NOT NULL, "ClienteNome" text NOT NULL,
  "Equipe" text NOT NULL, "TipoServico" text NOT NULL, "Observacao" text NOT NULL,
  "Localizacao" text NOT NULL, "DataCriacao" timestamptz NOT NULL, "Status" text NOT NULL,
  "UsuarioId" uuid NOT NULL REFERENCES "MobileTrucks"."Usuarios" ("Id"),
  "VeiculoPlaca" text REFERENCES "MobileTrucks"."Veiculos" ("Placa"), "EmpresaNome" text
);
CREATE TABLE "MobileTrucks"."Evidencias" (
  "Id" uuid PRIMARY KEY, "UrlFoto" text NOT NULL,
  "VistoriaId" uuid NOT NULL REFERENCES "MobileTrucks"."Vistorias" ("Id")
);
INSERT INTO "MobileTrucks"."Usuarios"
("Id", "Nome", "Email", "PasswordHash", "Cargo", "DataCriacao", "StatusPresenca", "TipoUsuario", "EmpresaNome")
VALUES
('11111111-1111-1111-1111-111111111111', 'Admin A', 'admin-a@example.test', 'fake', 'Admin', now(), 'offline', 'admin', 'Empresa A'),
('22222222-2222-2222-2222-222222222222', 'Equipe A', 'equipe-a@example.test', 'fake', 'Funcionario', now(), 'offline', 'funcionario', 'Empresa A'),
('33333333-3333-3333-3333-333333333333', 'Admin B', 'admin-b@example.test', 'fake', 'Admin', now(), 'offline', 'admin', 'Empresa B'),
('44444444-4444-4444-4444-444444444444', 'Equipe B', 'equipe-b@example.test', 'fake', 'Funcionario', now(), 'offline', 'funcionario', 'Empresa B'),
('55555555-5555-5555-5555-555555555555', 'Gestor A', 'gestor-a@example.test', 'fake', 'Gestor', now(), 'offline', 'gestor', 'Empresa A');
INSERT INTO "MobileTrucks"."Vistorias"
("Id","Placa","ClienteNome","Equipe","TipoServico","Observacao","Localizacao","DataCriacao","Status","UsuarioId","EmpresaNome")
VALUES
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1','AAA1','A','Equipe 1','Teste','Obs A','Local A',now(),'inicial','22222222-2222-2222-2222-222222222222','Empresa A'),
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2','AAA2','A','Equipe 2','Teste','Obs gestor','Local A',now(),'inicial','55555555-5555-5555-5555-555555555555','Empresa A'),
('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1','BBB1','B','Equipe 1','Teste','Obs B','Local B',now(),'inicial','44444444-4444-4444-4444-444444444444','Empresa B'),
('cccccccc-cccc-cccc-cccc-ccccccccccc1','CCC1','Desconhecido','Equipe 1','Teste','Histórico antigo','Local',now(),'inicial','22222222-2222-2222-2222-222222222222',NULL);
INSERT INTO "MobileTrucks"."Evidencias" ("Id", "UrlFoto", "VistoriaId")
VALUES ('dddddddd-dddd-dddd-dddd-ddddddddddd1', 'rascunhos/ficticio/foto.jpg', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1');
