/* ============================================================
   2STEP · AVISO DO RASTREIO (WhatsApp desconectado)
   POST /api/rastreio-alerta  { texto }   cabeçalho x-motor-token
   Chamado pelo motor de rastreio (repositório 2step-motor, src/alertas.js)
   quando um número de cliente cai ou volta. Manda o texto pela Z-API
   para o mesmo grupo dos alertas de saldo (meta/config: canal zapi + destino).
   A senha é criada pelo próprio motor em 2step_financeiro/rastreioPriv/motor/segredo,
   nó sem regra: nenhum usuário do app lê, só as contas de serviço.
   Também recebe { tipo: 'post_publicado', cal_id, post_id, origem } do motor
   (src/publicar.js) quando um post do calendário é publicado: dá baixa na
   tarefa de social media e avisa no grupo dela, e { tipo: 'post_erro', cal_id,
   post_id, texto } quando um post agendado não sai (ver _publicacao-social.js).
   ============================================================ */
var crypto = require('crypto');
var core = require('./_asaas-core');
var meta = require('./_meta-core');
var pubSocial = require('./_publicacao-social');

function igual(a, b){
  var x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = async function(req, res){
  res.setHeader('Cache-Control', 'no-store');
  try{
    if(req.method !== 'POST') return res.status(405).json({ ok: false, erro: 'use POST' });
    if(!meta.configStatus().firebase) return res.status(500).json({ ok: false, erro: 'FIREBASE_SERVICE_ACCOUNT não configurada na Vercel' });
    var seg = (await core.ref('rastreioPriv/motor/segredo').once('value')).val();
    if(!seg || !igual(req.headers['x-motor-token'], seg)) return res.status(401).json({ ok: false, erro: 'não autorizado' });
    var b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    if(b.tipo === 'post_erro') return res.status(200).json(await pubSocial.postErro(String(b.cal_id || ''), String(b.post_id || ''), b.texto));
    if(b.tipo === 'post_publicado') return res.status(200).json(await pubSocial.postPublicado(String(b.cal_id || ''), String(b.post_id || ''), b.origem === 'agendamento' ? 'agendamento' : 'agora'));
    var texto = String(b.texto || '').slice(0, 3000);
    if(!texto) return res.status(400).json({ ok: false, erro: 'sem texto' });
    var cfg = (await core.ref('meta/config').once('value')).val() || {};
    if(cfg.canal !== 'zapi' || !cfg.destino) return res.status(400).json({ ok: false, erro: 'Grupo de alertas (Saldo Ads) não configurado' });
    await meta.enviaWhats(texto, { canal: 'zapi', destino: cfg.destino });
    return res.status(200).json({ ok: true });
  }catch(e){
    if(!e.http) console.error('rastreio-alerta', e);
    return res.status(e.http || 500).json({ ok: false, erro: String(e.message || e) });
  }
};
