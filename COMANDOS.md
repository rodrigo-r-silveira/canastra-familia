# Dicionário de Comandos — Canastra da Família Silveira

Guia rápido de consulta com todos os comandos utilizados no dia a dia para **backup**, **execução local**, **validação** e **publicação na Vercel**.

> **Importante neste computador (Windows PowerShell):**
> - Use sempre **`bun`** (em vez de `npm`).
> - Antes de rodar qualquer comando, entre na pasta do projeto:
>
> ```powershell
> cd "g:\R&S InovaTech\Projeto de Canastra\canastra-web"
> ```

---

## 1. Backup do Banco de Dados (Supabase)

### Rodar backup local completo (JSON + CSV)
```powershell
cd "g:\R&S InovaTech\Projeto de Canastra\canastra-web"
bun run backup
```
- **O que faz:** exporta todas as 14 tabelas do Supabase (`campeonatos`, `jogadores`, `partidas`, `times_partida`, `time_jogadores`, `rodadas`, `estatisticas_historicas`, `campeonato_jogadores`, `campeonato_secretarios`, `configuracoes_partida`, `importacoes_historico`, `admins`, `perfis`, `audit_logs`) em `.json` e `.csv` (compatível com Excel).
- **Onde salva:** cria uma pasta com data/hora dentro de `backups/` (ex.: `backups/backup_2026-12-29_08-00-00/`), que fica ignorada no Git por segurança.
- **Tabelas privadas (`audit_logs`, `admins`, `perfis`):** para incluí-las no backup local, garanta que `SUPABASE_SERVICE_ROLE_KEY=...` esteja descomentada no arquivo `.env.local` (nunca envie essa chave para o Git).

### Backup automático na nuvem (GitHub Actions)
- **Agendamento automático:** todo **domingo às 03:00 (horário de Brasília)** via `.github/workflows/backup-supabase.yml`, ficando guardado por **90 dias** como artefato baixável.
- **Executar manualmente pela web:** acesse **GitHub → Actions → Backup Semanal Supabase → Run workflow** e baixe o `.zip` gerado em *Artifacts*.

---

## 2. Desenvolvimento Local (Testar no Navegador)

### Subir o servidor local (`http://localhost:3000`)
```powershell
cd "g:\R&S InovaTech\Projeto de Canastra\canastra-web"
bun run dev
```
*(Pressione `Ctrl + C` no terminal para encerrar.)*

### Instalar / sincronizar dependências (caso troque de máquina ou adicione pacotes)
```powershell
bun install
```

---

## 3. Verificações de Qualidade e Build (Antes de Publicar)

### Checar tipagem TypeScript (`strict: true`)
```powershell
bun run typecheck
```

### Checar regras do ESLint (erros e avisos)
```powershell
bun run lint
```

### Gerar build de produção localmente (igual ao da Vercel)
```powershell
bun run build
```

### Rodar o build de produção localmente
```powershell
bun run start
```

### Rodar Typecheck + Lint de uma vez (PowerShell)
```powershell
bun run typecheck; if ($LASTEXITCODE -eq 0) { bun run lint }
```

---

## 4. Publicar no GitHub & Deploy Automático na Vercel

Sempre que você fizer `git push origin main`, a Vercel detecta automaticamente e publica a nova versão em **https://canastra-familia-three.vercel.app**.

### Ver quais arquivos foram modificados
```powershell
cd "g:\R&S InovaTech\Projeto de Canastra\canastra-web"
git status
```

### Enviar alterações (Add + Commit + Push)
```powershell
cd "g:\R&S InovaTech\Projeto de Canastra\canastra-web"
git add .
git commit -m "feat: descricao curta do que mudou"
git push origin main
```

### Ver histórico dos últimos commits
```powershell
git log --oneline -10
```

### Baixar atualizações remotas (caso trabalhe em outro PC)
```powershell
git pull origin main
```

---

## 5. Referências Rápidas do Projeto

| Recurso | Local / Endereço |
| :--- | :--- |
| **App em Produção (Vercel)** | https://canastra-familia-three.vercel.app |
| **Repositório (GitHub)** | https://github.com/rodrigo-r-silveira/canastra-familia |
| **Monitor de Armazenamento (500 MB)** | `/admin/armazenamento` |
| **Log de Auditoria (Exportar CSV/JSON)** | `/admin/auditoria` |
| **Script de Backup** | `scripts/backup.ts` |
| **Workflow GitHub Actions** | `.github/workflows/backup-supabase.yml` |
| **Migrations SQL versionadas** | `supabase/migrations/` (`0001` até `0012`) |
| **Variáveis de ambiente (modelo)** | `.env.example` (copiar para `.env.local`) |

