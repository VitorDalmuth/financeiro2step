/* ============================================================
   2STEP · PUBLICAÇÃO DO CALENDÁRIO × TAREFAS DE SOCIAL MEDIA
   - Post agendado no calendário (publicar.modo = 'auto'): aviso no grupo
     do WhatsApp das tarefas de social media (tarefas/config), com cliente,
     tipo do post, data e horário.          -> api/tarefas.js?acao=agendado
   - Post publicado pelo sistema (agendamento ou "Publicar agora"): dá baixa
     na tarefa do dia do post e avisa no mesmo grupo.
                                            -> api/rastreio-alerta.js { tipo: 'post_publicado' } (motor)
   - Post agendado que não saiu (falha na Meta, cliente não aprovou, recusa antes de
     publicar, interrompido, 12 h sem sair): o motor manda o texto e o app repassa
     ao mesmo grupo.                      -> api/rastreio-alerta.js { tipo: 'post_erro' } (motor)
   Sem grupo configurado ou com o WhatsApp das tarefas desligado, não manda nada
   (a baixa da tarefa acontece do mesmo jeito).
   Tarefa do post: mesmo cliente e mesmo dia; stories casa com tarefa que tem
   "stories" no nome; os outros tipos com tarefa que tem o tipo (carrossel,
   reels, imagem) ou "post"/"feed" no nome. A mesma regra está em tarefas.js (selo "Agendado").
   ============================================================ */
var core = require('./_asaas-core');
var meta = require('./_meta-core');
var tar = require('./_tarefas-core');

var ref = core.ref;
var TIPOS = { imagem: 'Imagem', carrossel: 'Carrossel', reels: 'Reels', stories: 'Stories' };
var SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function erro(msg, http){ return Object.assign(new Error(msg), { http: http }); }
function norm(s){ return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
function dataBR(d){ d = String(d || ''); return SEMANA[new Date(d + 'T12:00:00Z').getUTCDay()] + ', ' + d.slice(8, 10) + '/' + d.slice(5, 7); }
function nomeTipo(t){ return TIPOS[t] || 'Post'; }

/* quanto a tarefa combina com o tipo do post (0 = não combina) */
function nota(titulo, tipo){
  var t = norm(titulo);
  if(tipo === 'stories') return /stor/.test(t) ? 3 : 0;
  if(/stor/.test(t)) return 0;
  var chave = { carrossel: /carross/, reels: /reel/, imagem: /imagem|foto/ }[tipo];
  if(chave && chave.test(t)) return 3;
  return /\bpost|feed|publica/.test(t) ? 2 : 0;
}
/* melhor tarefa (de preferência ainda não feita) do cliente para o post */
function casaTarefa(ts, clienteId, tipo){
  var melhor = null, mn = 0;
  ts.forEach(function(t){
    if(t.clienteId !== clienteId) return;
    var n = nota(t.titulo, tipo); if(!n) return;
    n += t.feita ? 0 : 10;
    if(n > mn){ mn = n; melhor = t; }
  });
  return melhor;
}

async function lePost(calId, postId){
  if(!/^[A-Za-z0-9_-]{1,40}$/.test(String(calId || '')) || !/^[A-Za-z0-9_-]{1,40}$/.test(String(postId || ''))) throw erro('Post inválido', 400);
  var cal = (await ref('calendarios/' + calId).once('value')).val();
  var post = cal && (cal.posts || {})[postId];
  if(!post) throw erro('Post não encontrado', 404);
  var cli = (await ref('clientes/' + cal.clienteId).once('value')).val() || {};
  return { cal: cal, post: post, cliente: cli.nome || 'Cliente' };
}
async function destinoSocial(){
  var cfg = (await ref(tar.QUADROS.social.raiz + '/config').once('value')).val() || {};
  var d = cfg.grupo || String(cfg.fone || '').replace(/\D/g, '');
  return cfg.ligado && d ? { canal: 'zapi', destino: d } : null;
}
async function nomeUsuario(email){
  if(!email) return '';
  try{ var u = (await ref('usuarios/' + String(email).toLowerCase().replace(/\./g, ',')).once('value')).val() || {}; return u.nome || String(email).split('@')[0]; }
  catch(e){ return String(email).split('@')[0]; }
}
function redes(pr){ return [pr.instagram !== false ? 'Instagram' : '', pr.facebook ? 'Facebook' : ''].filter(Boolean).join(' e '); }

/* ---------- post agendado (chamado pela tela do calendário depois de salvar) ---------- */
/* antes = { data, horario } quando o post agendado foi movido de dia (calendário › Mover para outro dia) */
async function avisaAgendado(calId, postId, email, antes){
  var x = await lePost(calId, postId), p = x.post, pr = p.publicar || {};
  if(pr.modo !== 'auto') throw erro('Esse post não está agendado', 400);
  var dest = await destinoSocial();
  if(!dest) return { ok: true, avisou: false };
  var quem = await nomeUsuario(email);
  var movido = antes && /^\d{4}-\d{2}-\d{2}$/.test(String(antes.data || '')) && (antes.data !== p.data || (antes.horario && antes.horario !== pr.horario));
  var txt = '📅 *Post ' + (movido ? 'reagendado' : 'agendado') + '*\n\n*' + x.cliente + '*\n' + nomeTipo(p.tipo) + ' · ' + dataBR(p.data) + ' às ' + (pr.horario || '') + '\n' +
    (movido ? 'Antes: ' + dataBR(antes.data) + (/^\d{2}:\d{2}$/.test(String(antes.horario || '')) ? ' às ' + antes.horario : '') + '\n' : '') +
    (redes(pr) ? redes(pr) + '\n' : '') +
    (p.status !== 'aprovado' ? 'Publica depois que o cliente aprovar.\n' : '') +
    (quem ? '\n' + (movido ? 'Reagendado' : 'Agendado') + ' por ' + quem : '');
  try{ await meta.enviaWhats(txt, dest); return { ok: true, avisou: true }; }
  catch(e){ return { ok: true, avisou: false, aviso: 'Agendado, mas o aviso no grupo não foi enviado: ' + e.message }; }
}

/* ---------- post publicado pelo sistema (chamado pelo motor) ---------- */
async function postPublicado(calId, postId, origem){
  var x = await lePost(calId, postId), p = x.post, pr = p.publicar || {}, pc = p.publicacao || {};
  if(pc.status !== 'publicado') throw erro('O post não está publicado', 400);
  var Q = tar.QUADROS.social, data = String(p.data || '');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw erro('Post sem data', 400);
  var t = (await ref(Q.raiz).once('value')).val() || {}, clientes = (await ref('clientes').once('value')).val() || {};
  var base = { config: t.config || {}, rotinas: t.rotinas || {}, avulsas: t.avulsas || {}, excecoes: {}, feitas: {}, clientes: clientes };
  base.excecoes[data] = ((t.excecoes || {})[data]) || {};
  base.feitas[data] = ((t.feitas || {})[data]) || {};
  var ts = tar.tarefasDoDia(data, base, true), tf = casaTarefa(ts, x.cal.clienteId, p.tipo), baixa = null;
  if(tf && tf.feita && tf.feita.post === calId + '/' + postId) return { ok: true, repetido: true };   /* já avisado */
  if(tf && !tf.feita){
    var marca = { em: new Date().toISOString(), por: origem === 'agendamento' ? 'agendamento' : (pc.por || 'calendário'), post: calId + '/' + postId };
    await ref(Q.raiz + '/feitas/' + data + '/' + tf.chave).set(marca);
    tf.feita = marca; baixa = tf;
  }
  var dest = await destinoSocial();
  if(!dest) return { ok: true, baixa: baixa ? baixa.chave : null, avisou: false };
  var links = [pc.instagram && pc.instagram.permalink ? 'Instagram: ' + pc.instagram.permalink : (pc.instagram && pc.instagram.stories ? 'Instagram: ' + pc.instagram.stories + ' story(s)' : ''),
    pc.facebook && pc.facebook.permalink ? 'Facebook: ' + pc.facebook.permalink : ''].filter(Boolean).join('\n');
  var restantes = ts.filter(function(y){ return !y.feita; }).length, hoje = data === tar.hojeSP();
  var txt = '✅ *Post realizado ' + (origem === 'agendamento' ? 'via agendamento' : 'pelo calendário') + '*\n\n*' + x.cliente + '*\n' +
    nomeTipo(p.tipo) + ' · ' + dataBR(data) + (origem === 'agendamento' && pr.horario ? ' às ' + pr.horario : '') + '\n' + (links ? links + '\n' : '') +
    (pc.erro ? '⚠️ ' + String(pc.erro).slice(0, 300) + '\n' : '') +
    (baixa ? '\nTarefa "' + baixa.titulo + '" marcada como feita. ' + (restantes ? 'Falta' + (restantes > 1 ? 'm ' : ' ') + restantes + ' tarefa' + (restantes > 1 ? 's' : '') + (hoje ? ' hoje.' : ' nesse dia.') : '🎉 Todas as tarefas ' + (hoje ? 'de hoje' : 'desse dia') + ' foram concluídas!') : '');
  try{ await meta.enviaWhats(txt.trim(), dest); return { ok: true, baixa: baixa ? baixa.chave : null, avisou: true }; }
  catch(e){ return { ok: true, baixa: baixa ? baixa.chave : null, avisou: false, aviso: e.message }; }
}

/* ---------- post agendado que não saiu (texto montado pelo motor) ---------- */
async function postErro(calId, postId, texto){
  await lePost(calId, postId);   /* só para post que existe */
  texto = String(texto || '').slice(0, 1500);
  if(!texto) throw erro('sem texto', 400);
  var dest = await destinoSocial();
  if(!dest) return { ok: true, avisou: false };
  await meta.enviaWhats(texto, dest);
  return { ok: true, avisou: true };
}

module.exports = { avisaAgendado: avisaAgendado, postPublicado: postPublicado, postErro: postErro, casaTarefa: casaTarefa, _nota: nota };
