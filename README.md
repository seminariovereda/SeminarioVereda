# 🕊️ Seminário Veredas — Sistema de Lista de Presença

Sistema completo de gestão de presença hospedado no GitHub Pages, com dados em CSV.

## 🚀 Configuração Rápida

### 1. Criar o repositório no GitHub
- Crie um repositório **público** (ex: `seminario-veredas`)
- Habilite **GitHub Pages** em: `Settings → Pages → Source: main branch`

### 2. Gerar Personal Access Token (PAT)
- Acesse: [github.com/settings/tokens](https://github.com/settings/tokens)
- Clique em **Generate new token (classic)**
- Marque a permissão: ✅ `repo`
- Copie o token gerado (`ghp_...`)

### 3. Fazer upload dos arquivos
- Faça push de todos os arquivos desta pasta para o repositório
- Ou use: `git push origin main`

### 4. Primeiro acesso
- Acesse: `https://SEU_USUARIO.github.io/seminario-veredas/`
- Preencha a tela de configuração com os dados do repositório e PAT
- Defina a senha do administrador
- Salve e comece a usar!

## 📁 Estrutura dos Arquivos

| Arquivo | Descrição |
|---------|-----------|
| `index.html` | SPA principal (todo o sistema) |
| `alunos.csv` | Cadastro de alunos |
| `presencas.csv` | Registro de presenças consolidado |
| `presencas_fila.csv` | Fila anti-conflito para gravações simultâneas |
| `modulos.csv` | Módulos/disciplinas do curso |
| `aulas.csv` | Calendário de aulas com links de check-in |
| `css/style.css` | Estilos da interface |
| `js/*.js` | Módulos JavaScript |
| `.github/workflows/processar_fila.yml` | Action de consolidação da fila |

## 📱 Fluxo do Aluno (WhatsApp)

1. Admin gera o link da aula no painel (Aulas → botão 🟢)
2. Cola o link no grupo do WhatsApp
3. Aluno clica → página de check-in abre
4. Aluno informa o e-mail cadastrado
5. Sistema confirma presença → exibe **ticket com código único**
6. Aluno pode compartilhar o ticket ou receber por e-mail

## 🔐 Segurança
- O PAT fica no `localStorage` do navegador do admin (nunca exposto para alunos)
- Alunos acessam apenas dados raw (CSV público) via GitHub raw URL
- Código do ticket é `SHA-256(aluno_id + data + codigo_dia)[0..8]`

## 📊 Funcionalidades

- ✅ CRUD de Alunos (nome, telefone, email, gênero, bairro, foto, adimplência)
- ✅ CRUD de Módulos/Disciplinas (professor, foto, ementa, datas)
- ✅ Calendário automático de terças por 2 anos
- ✅ Links de check-in por aula com código do dia
- ✅ Check-in público (aluno sem login) via WhatsApp
- ✅ Ticket de comprovante com QR Code + compartilhar + email
- ✅ Dashboard por Turma (gráficos, ranking de frequência)
- ✅ Dashboard por Aluno (% frequência, % adimplência, histórico)
- ✅ Anti-conflito de gravação simultânea (retry + GitHub Action)
