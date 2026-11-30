# 2STEP · app interno (financeiro2step)

Guia para quem trabalha neste código com o Claude Code, em qualquer computador.
Este repositório é público: nada de segredos, IPs ou dados de clientes aqui.

## O que é

Central de operação da agência 2STEP. Site estático em JavaScript puro (sem build)
+ funções serverless em `api/` (Node, Vercel) + Firebase (Auth por e-mail/senha,
Realtime Database com raiz `2step_financeiro`, Storage para o calendário).

- Produção: https://painel.2stepmidia.com (também responde em interno2step.vercel.app).
- Deploy: todo push na `main` publica na Vercel automaticamente.
- O módulo **Rastreio** (`rastreio.js`) é só a tela: os dados vêm do **motor**
  (API em https://motor.2stepmidia.com), que fica em outro repositório, privado:
  `VitorDalmuth/2step-motor`. O guia de servidor, deploy e operação está lá.

## Regras de trabalho (do Vitor, dono do sistema)

1. **Nada do que existe muda.** Telas, comportamento, cálculos, dados gravados e
   regras do Firebase ficam iguais. Só acrescentar. Mudança em algo existente só
   quando ele pedir explicitamente, e mínima. Isso vale para o servidor também:
   nada novo pode alterar mensagens, horários ou dados que já saem hoje.
2. **Publicar só com "Pode publicar".** Commit local pode ser feito ao terminar;
   `git push` só depois dessa frase, porque push = site no ar.
3. **Ele também sobe arquivos à mão** pelo GitHub ("Add files via upload") e usa
   outras sessões/computadores. Antes de editar qualquer coisa:
   `git fetch origin && git pull --ff-only`.
4. **Regras do Firebase** (`regras.json` e `storage.rules`) não se aplicam sozinhas:
   ele cola no Console. Se uma feature precisar de regra nova, avisar e só
   acrescentar o bloco novo.
5. Não guardar nem repetir dados pessoais de leads/clientes em memórias ou chat.

## Como o código se organiza

- `app.js`: estado `S`, Firebase, papéis (`PAPEIS`: admin, operacao), menu
  (`MODULOS`, cada módulo com `telas`), `render()`, helpers (`modal`, `fecha`,
  `esc`, `toast`, `brl`, `uid`, `addDias`, `listaClientes`, `euSouAdmin`, `$`).
- Cada módulo é um arquivo que se registra no menu no fim (`MODULOS.splice/unshift`
  ou `m.telas.push`): `home.js`, `portal.js` (Mídias), `registros.js`, `saldo.js`,
  `relatorios.js`, `tarefas.js`, `checklist.js`, `calendario.js`, `comercial.js`,
  `rastreio.js`. Ordem de carga em `index.html`.
- Quem cuida só de social media (responsável da frente em Responsáveis, sem ser
  admin nem cuidar do tráfego: `portalSoSocial()` em `portal.js`) vê menos telas:
  ver `SO_SOCIAL_OCULTA` em `app.js` e `homeSoSocial()` em `home.js`.
- `api/`: arquivos com `_` são núcleos importados; os outros viram endpoints.
  Variáveis de ambiente ficam na Vercel (Firebase, Asaas, Meta, Google, Z-API,
  CRON_SECRET). O agendador externo chama `/api/meta-saldo?acao=cron` de hora em
  hora: saldo, relatórios, tarefas dos quadros e agenda pessoal (`_agenda-core.js`).
- WhatsApp do app (alertas de saldo, tarefas, avisos da agenda) sai pela Z-API
  (`enviaWhats` em `api/_meta-core.js`). O Rastreio usa o motor, não a Z-API;
  a exceção é o aviso de número desconectado: o motor chama
  `api/rastreio-alerta.js`, que manda pela Z-API no grupo dos alertas de saldo.

## Testar localmente

Servir a pasta com `python -m http.server 8787 --bind 127.0.0.1` e abrir
http://127.0.0.1:8787. Com login real funciona tudo (o motor aceita localhost no
CORS). Sem login, dá para ver as telas em modo demonstração pelo console do
navegador: `MEM = true; PAPEL = 'admin'; PAPEL_OK = true; EMAIL = 'x@y.z';
seedDemo(); tryLogin();` e depois `go('home')`. Nunca digitar a senha do Vitor.
Se o navegador servir arquivo antigo, abrir pelo outro host (localhost vs
127.0.0.1) ou recarregar o `.js` com `fetch(..., {cache: 'no-store'})`.

Conferir sintaxe antes de commitar:
`node -e "new Function(require('fs').readFileSync('home.js','utf8'))"` para os
arquivos de tela e `node --check api/arquivo.js` para as funções.

## Commits

Mensagens em português, uma linha curta dizendo o que muda para quem usa
(ex.: "Home: faixa de semana com escolha do dia"). Terminar com
`Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.
