/* ============================================================
   2STEP · CALENDÁRIO DE POSTAGENS (social media)
   A social media monta o calendário do período, sobe o material de
   cada post e gera um link para o cliente aprovar ou pedir edição.
   Entra no módulo Operacional, para admin e operação.
   Depende de app.js (S, DB, MEM, EMAIL, PAPEL, ROOT, MODULOS, ouve,
   save, del, render, modal, fecha, esc, uid, dLabel, hoje, addDias,
   addMesesD, toast, listaClientes, $).
   Dados novos: 2step_financeiro/calendarios/{id}
   Arquivos:    Firebase Storage, em calendarios/{id}/{post}/...
   A página do cliente é aprovacao.html, servida por api/calendario.js.
   ============================================================ */

var CAL = { c: {}, ligado: false, sel: '', limpou: false, enviando: false,
            fila: [],     // arquivos escolhidos, na ordem em que vão subir
            arr: null };  // miniatura sendo arrastada

var CAL_TIPOS = {
  imagem:    { n:'Imagem',    accept:'image/*',         multi:false, ic:'▣' },
  carrossel: { n:'Carrossel', accept:'image/*,video/*', multi:true,  ic:'❐' },
  reels:     { n:'Reels',     accept:'video/*',         multi:false, ic:'▶' },
  stories:   { n:'Stories',   accept:'image/*,video/*', multi:true,  ic:'◷' }
};
var CAL_ST = {
  pendente: { n:'Aguardando cliente', pill:'p-av', cor:'var(--amber)' },
  aprovado: { n:'Aprovado',           pill:'p-on', cor:'var(--mint)' },
  ajuste:   { n:'Pediu edição',       pill:'p-cr', cor:'var(--coral)' }
};
var CAL_MAX_IMG = 30 * 1024 * 1024, CAL_MAX_VID = 300 * 1024 * 1024;
var CAL_DIAS_ARQUIVO = 60;   /* arquivos são apagados 60 dias depois do fim do período */
var CAL_SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/* estilos só deste módulo */
(function(){
  var css = '' +
  '.cal-g{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px}' +
  '.cal-h{font-size:10px;color:var(--mute2);text-transform:uppercase;letter-spacing:.1em;text-align:center;padding:2px 0 4px;font-weight:700}' +
  '.cal-d{background:var(--slab);border:1px solid var(--line);border-radius:9px;min-height:96px;padding:6px;text-align:left;display:flex;flex-direction:column;gap:5px;transition:.13s;width:100%;min-width:0}' +
  '.cal-d.in{cursor:pointer}.cal-d.in:hover{border-color:var(--volt);background:var(--slab2)}' +
  '.cal-d.out{opacity:.22;cursor:default}' +
  '.cal-d.hj .cal-n{color:var(--volt)}' +
  '.cal-n{font-family:var(--mono);font-size:11px;color:var(--mute);font-weight:700;display:flex;justify-content:space-between}' +
  '.cal-t{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}' +
  '.cal-t i{aspect-ratio:1;border-radius:6px;background:var(--slab3) center/cover no-repeat;border:2px solid var(--line2);font-style:normal;font-size:12px;display:flex;align-items:center;justify-content:center;color:var(--ink);overflow:hidden}' +
  '.cal-mais{font-size:10px;color:var(--mute);font-weight:700}' +
  /* etiqueta interna do post (só a equipe vê): ao lado da miniatura; no celular, abaixo */
  '.cal-er{display:flex;flex-direction:column;gap:4px}' +
  '.cal-et{font-size:11px;line-height:1.3;color:#ddd6fe;background:var(--volt-dim);border:1px solid rgba(124,92,255,.35);border-radius:6px;padding:4px 6px;align-self:center;overflow:hidden;display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;word-break:break-word}' +
  'html[data-tema=claro] .cal-et{color:#4c1d95}.cal-etd{align-self:stretch;flex:none}' +
  '.cal-post{background:var(--slab2);border:1px solid var(--line);border-radius:10px;padding:12px;margin-bottom:10px}' +
  '.cal-pub{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:var(--slab);border:1px solid var(--line);border-radius:10px;padding:10px 14px;font-size:13px}' +
  '.cal-pubbox{margin-top:12px;padding-top:10px;border-top:1px dashed var(--line)}' +
  '.cal-pubpost{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px}.cal-pubpost .fi{width:auto;padding:6px 10px;font-size:12.5px}.cal-pubpost .chk{padding:5px 9px;font-size:12px}' +
  '.cal-contas{max-height:52vh;overflow:auto;display:flex;flex-direction:column;gap:6px}' +
  '.cal-conta{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--line);border-radius:9px;background:var(--slab2)}' +
  '.cal-conta img,.cal-conta i{width:34px;height:34px;border-radius:50%;object-fit:cover;flex-shrink:0;background:var(--slab3)}' +
  '.cal-car{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px}' +
  '.cal-car>*{scroll-snap-align:start;flex:0 0 auto;height:220px;max-width:85%;border-radius:8px;background:#000;object-fit:contain}' +
  '.cal-bar{height:6px;background:var(--slab3);border-radius:6px;overflow:hidden;margin-top:8px}.cal-bar i{display:block;height:100%;background:var(--volt);transition:.2s}' +
  '.cal-fila{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:8px;margin-top:8px}' +
  '.cal-fi{position:relative;aspect-ratio:1;border-radius:8px;background:#000;border:1px solid var(--line2);overflow:hidden;cursor:grab;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:manipulation}' +
  '.cal-fi img,.cal-fi video{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}' +
  '.cal-fi b{position:absolute;top:4px;left:4px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:rgba(10,12,16,.82);color:#fff;font-family:var(--mono);font-size:11px;display:flex;align-items:center;justify-content:center}' +
  '.cal-vd{position:absolute;top:4px;right:5px;font-size:11px;color:#fff;text-shadow:0 1px 3px #000}' +
  '.cal-fs{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;padding:3px}' +
  '.cal-fs button{width:28px;height:28px;border-radius:7px;background:rgba(10,12,16,.78);color:#fff;font-size:17px;line-height:1;display:flex;align-items:center;justify-content:center}' +
  '.cal-fs button:disabled{opacity:0;pointer-events:none}' +
  '.cal-fx{position:absolute;top:4px;right:4px;display:flex;gap:3px}' +
  '.cal-fx button{width:23px;height:23px;border-radius:7px;background:rgba(10,12,16,.82);color:#fff;font-size:13px;line-height:1;display:flex;align-items:center;justify-content:center}' +
  '.cal-fx button:hover{background:var(--volt)}' +
  '.cal-nv{position:absolute;left:4px;bottom:34px;padding:1px 6px;border-radius:6px;background:var(--volt);color:#fff;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}' +
  '.cal-fi.arr .cal-fx{display:none}' +
  '.cal-fi.arr{z-index:5;cursor:grabbing;border-color:var(--volt);box-shadow:0 12px 28px rgba(0,0,0,.6);opacity:.94}' +
  '.cal-fi.arr .cal-fs{display:none}' +
  '@media(max-width:820px){.cal-d{min-height:58px;padding:4px}.cal-t{grid-template-columns:1fr}.cal-t i:nth-child(n+2){display:none}.cal-h{font-size:9px;letter-spacing:0}' +
    '.cal-er .cal-t:nth-child(n+2){display:none}.cal-et{font-size:8.5px;line-height:1.25;padding:2px 3px;-webkit-line-clamp:4;align-self:stretch;word-break:normal;overflow-wrap:normal;hyphens:auto}.cal-etd{overflow-wrap:anywhere}}';
  var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
  /* no celular, enquanto arrasta uma miniatura a tela não rola */
  document.addEventListener('touchmove', function(e){ if(CAL.arr && CAL.arr.ativo) e.preventDefault(); }, { passive: false });
})();

/* ---------- dados ---------- */
function calLiga(){
  if(CAL.ligado || MEM || !DB || PAPEL === 'sem-acesso') return;
  CAL.ligado = true;
  ouve('calendarios', function(v){ CAL.c = v; calLimpaAntigos(); });
}
function calLista(){
  return Object.keys(CAL.c).map(function(k){ return CAL.c[k]; }).filter(Boolean)
    .sort(function(a, b){ return String(b.inicio || '').localeCompare(String(a.inicio || '')); });
}
function calPosts(cal){
  var p = cal.posts || {};
  return Object.keys(p).map(function(k){ return p[k]; }).filter(Boolean)
    .sort(function(a, b){ return String(a.data).localeCompare(String(b.data)) || String(a.criadoEm || '').localeCompare(String(b.criadoEm || '')); });
}
function calConta(cal){
  var ps = calPosts(cal), o = { total: ps.length, aprovado: 0, ajuste: 0, pendente: 0 };
  ps.forEach(function(p){ o[p.status || 'pendente']++; });
  return o;
}
function calBadge(){ calLiga(); return calLista().reduce(function(a, c){ return a + (c.status === 'enviado' ? calConta(c).ajuste : 0); }, 0); }
function calClientesSocial(){
  return listaClientes().filter(function(c){ return c.socialMedia && c.status !== 'encerrado'; })
    .sort(function(a, b){ return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
}
function calNomeCliente(cal){ return (S.clientes[cal.clienteId] || {}).nome || 'Cliente removido'; }
function calLink(cal){ return location.origin + '/aprovacao.html?id=' + encodeURIComponent(cal.id) + '&k=' + encodeURIComponent(cal.token); }
function calToken(){
  var a = '', ch = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  var r = new Uint32Array(32);
  (window.crypto || window.msCrypto).getRandomValues(r);
  for(var i = 0; i < r.length; i++) a += ch[r[i] % ch.length];
  return a;
}

/* grava só os campos passados, sem apagar o que o cliente respondeu */
function calUpd(caminho, obj){
  if(MEM || !DB){ render(); return Promise.resolve(); }
  return DB.ref(ROOT + '/' + caminho).update(obj);
}

/* ---------- arquivos (Firebase Storage) ---------- */
function calStorage(){
  try{ return (!MEM && firebase.storage) ? firebase.storage() : null; }catch(e){ return null; }
}
function calSobe(calId, postId, file, aoProgresso){
  var st = calStorage();
  var video = /^video\//.test(file.type);
  if(!st) return Promise.resolve({ url: URL.createObjectURL(file), path: '', tipo: video ? 'video' : 'imagem', nome: file.name });
  var ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5);
  var path = 'calendarios/' + calId + '/' + postId + '/' + uid() + '.' + ext;
  return new Promise(function(ok, falha){
    var t = st.ref(path).put(file, { contentType: file.type });
    t.on('state_changed', function(s){ if(aoProgresso) aoProgresso(s.bytesTransferred / (s.totalBytes || 1)); }, falha, function(){
      t.snapshot.ref.getDownloadURL().then(function(url){ ok({ url: url, path: path, tipo: video ? 'video' : 'imagem', nome: file.name }); }, falha);
    });
  });
}
function calApagaArquivos(midias){
  var st = calStorage();
  if(!st) return Promise.resolve();
  return Promise.all((midias || []).filter(function(m){ return m && m.path; }).map(function(m){
    return st.ref(m.path).delete().catch(function(){ /* já não existe: segue */ });
  }));
}
/* apaga os arquivos dos calendários cujo período acabou há mais de 60 dias.
   Roda quando alguém da equipe abre o app; o registro de aprovações fica. */
function calLimpaAntigos(){
  if(CAL.limpou || !calStorage()) return;
  CAL.limpou = true;
  var lim = addDias(hoje(), -CAL_DIAS_ARQUIVO);
  calLista().forEach(function(cal){
    if(cal.arquivosApagados || !cal.fim || cal.fim >= lim) return;
    var todas = [];
    calPosts(cal).forEach(function(p){ todas = todas.concat(p.midias || []); });
    calApagaArquivos(todas).then(function(){ return calUpd('calendarios/' + cal.id, { arquivosApagados: true }); });
  });
}
function calValidaArquivos(files, tipo){
  var t = CAL_TIPOS[tipo];
  if(!files.length) return 'Escolha o arquivo';
  if(!t.multi && files.length > 1) return t.n + ' leva um arquivo só';
  for(var i = 0; i < files.length; i++){
    var f = files[i], v = /^video\//.test(f.type), im = /^image\//.test(f.type);
    if(!v && !im) return f.name + ' não é imagem nem vídeo';
    if(tipo === 'reels' && !v) return 'Reels precisa ser vídeo';
    if(tipo === 'imagem' && !im) return 'Escolha uma imagem (para vídeo use Reels)';
    if(im && f.size > CAL_MAX_IMG) return f.name + ' passa de 30 MB';
    if(v && f.size > CAL_MAX_VID) return f.name + ' passa de 300 MB';
  }
  return '';
}
/* carrossel na ordem do nome do arquivo: 1.jpg, 2.jpg, 10.jpg */
function calOrdena(files){
  return [].slice.call(files).sort(function(a, b){ return a.name.localeCompare(b.name, 'pt-BR', { numeric: true }); });
}

/* ---------- navegação ---------- */
function calAbrir(id){ CAL.sel = id; render(); window.scrollTo(0, 0); }
function calVoltar(){ CAL.sel = ''; render(); }
function vCal(){
  calLiga();
  return CAL.sel && CAL.c[CAL.sel] ? vCalEditor(CAL.c[CAL.sel]) : vCalLista();
}

/* ---------- lista ---------- */
function vCalLista(){
  var cals = calLista();
  var social = calClientesSocial();
  var semCal = social.filter(function(c){
    return !cals.some(function(k){ return k.clienteId === c.id && k.fim >= hoje(); });
  });

  var cards = cals.map(function(cal){
    var n = calConta(cal);
    var st;
    if(cal.status !== 'enviado') st = '<span class="pill p-off">rascunho</span>';
    else if(n.total && n.aprovado === n.total) st = '<span class="pill p-on">tudo aprovado</span>';
    else if(n.ajuste) st = '<span class="pill p-cr">' + n.ajuste + ' pediu edição</span>';
    else st = '<span class="pill p-av">aguardando cliente</span>';
    var pct = n.total ? Math.round(n.aprovado / n.total * 100) : 0;
    return '<button class="pc" onclick="calAbrir(\'' + cal.id + '\')">' +
      '<div class="pc-n">' + esc(calNomeCliente(cal)) + '</div>' +
      '<div class="pc-s">' + dLabel(cal.inicio) + ' a ' + dLabel(cal.fim) + '</div>' +
      '<div class="flx mt12" style="gap:6px">' + st + (cal.arquivosApagados ? '<span class="pill p-off">arquivos apagados</span>' : '') + '</div>' +
      '<div class="flx sp" style="margin-top:12px;font-size:11.5px;color:var(--mute)"><span>' + n.total + ' post(s)</span><span>' + n.aprovado + ' aprovado(s)</span></div>' +
      '<div class="bar" style="margin-top:6px"><i style="width:' + pct + '%;background:var(--mint)"></i></div>' +
      '</button>';
  }).join('');

  return '' +
  '<div class="hd"><div><h1>Calendário de postagens</h1><p>Monte o calendário, mande o link e acompanhe a aprovação do cliente</p></div>' +
  '<div class="hd-act"><button class="btn btn-p" onclick="mCalNovo()">+ Novo calendário</button></div></div>' +

  (!social.length ? '<div class="note">Nenhum cliente com Social media marcado. Um administrador marca em Financeiro › Clientes › Editar › Linhas de serviço.</div>' :
    (semCal.length ? '<div class="note">Sem calendário para o período atual: ' + semCal.map(function(c){ return esc(c.nome); }).join(', ') + '.</div>' : '')) +

  (cards ? '<div class="pg">' + cards + '</div>' :
    '<div class="tw"><div class="empty"><b>Nenhum calendário ainda</b>Clique em <b style="display:inline;font-size:13px">+ Novo calendário</b>, escolha o cliente e o período.</div></div>');
}

/* ---------- criar / editar período ---------- */
function mCalNovo(){
  var cs = calClientesSocial();
  if(!cs.length) return toast('Nenhum cliente com Social media marcado no cadastro', 'err');
  var ini = addDias(hoje(), 1);
  modal('Novo calendário',
    '<div class="fg"><label class="fl">Cliente</label><select class="fi" id="k_cli"><option value="">Escolha o cliente</option>' +
      cs.map(function(c){ return '<option value="' + esc(c.id) + '">' + esc(c.nome) + '</option>'; }).join('') + '</select>' +
      '<div class="hint">Aparecem os clientes com Social media marcado no cadastro.</div></div>' +
    '<div class="fr fr2">' +
      '<div class="fg"><label class="fl">Começa em</label><input type="date" class="fi" id="k_ini" value="' + ini + '" onchange="var f=$(\'k_fim\'); if(!f.dataset.mexeu) f.value=addMesesD(this.value,1)"></div>' +
      '<div class="fg"><label class="fl">Termina em</label><input type="date" class="fi" id="k_fim" value="' + addMesesD(ini, 1) + '" onchange="this.dataset.mexeu=1"></div>' +
    '</div>',
    '<button class="btn" onclick="fecha()">Cancelar</button><button class="btn btn-p" onclick="calCriar()">Criar e montar</button>');
}
function calCriar(){
  var cli = $('k_cli').value, ini = $('k_ini').value, fim = $('k_fim').value;
  if(!cli) return toast('Escolha o cliente', 'err');
  if(!ini || !fim || fim < ini) return toast('Confira o período', 'err');
  if(addMesesD(ini, 4) < fim) return toast('Período longo demais: até 4 meses', 'err');
  var cal = { id: uid(), clienteId: cli, inicio: ini, fim: fim, status: 'rascunho', token: calToken(),
              criadoEm: new Date().toISOString(), criadoPor: EMAIL || '', posts: {} };
  CAL.c[cal.id] = cal;
  save('calendarios/' + cal.id, cal);
  fecha();
  calAbrir(cal.id);
  toast('Calendário criado. Clique nos dias para adicionar os posts.', 'ok');
}
function mCalPeriodo(id){
  var cal = CAL.c[id];
  modal('Período do calendário',
    '<div class="fr fr2">' +
      '<div class="fg"><label class="fl">Começa em</label><input type="date" class="fi" id="k_ini" value="' + cal.inicio + '"></div>' +
      '<div class="fg"><label class="fl">Termina em</label><input type="date" class="fi" id="k_fim" value="' + cal.fim + '"></div>' +
    '</div>',
    '<button class="btn" onclick="fecha()">Cancelar</button><button class="btn btn-p" onclick="calSalvaPeriodo(\'' + id + '\')">Salvar</button>');
}
function calSalvaPeriodo(id){
  var cal = CAL.c[id], ini = $('k_ini').value, fim = $('k_fim').value;
  if(!ini || !fim || fim < ini) return toast('Confira o período', 'err');
  if(addMesesD(ini, 4) < fim) return toast('Período longo demais: até 4 meses', 'err');
  var fora = calPosts(cal).filter(function(p){ return p.data < ini || p.data > fim; });
  if(fora.length) return toast(fora.length + ' post(s) ficariam fora do período. Mova ou exclua antes.', 'err');
  cal.inicio = ini; cal.fim = fim;
  calUpd('calendarios/' + id, { inicio: ini, fim: fim });
  fecha(); render(); toast('Período atualizado', 'ok');
}

/* ---------- editor ---------- */
function calGrade(cal, celula){
  var ini = cal.inicio, fim = cal.fim;
  var d0 = addDias(ini, -new Date(ini + 'T12:00:00').getDay());
  var d1 = addDias(fim, 6 - new Date(fim + 'T12:00:00').getDay());
  var h = CAL_SEM.map(function(s){ return '<div class="cal-h">' + s + '</div>'; }).join('');
  var dias = '', d = d0, guard = 0, ms = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  while(d <= d1 && guard++ < 200){
    var dentro = d >= ini && d <= fim;
    var rot = +d.slice(8) + ((d.slice(8) === '01' || d === d0) ? ' ' + ms[+d.slice(5, 7) - 1] : '');
    dias += celula(d, dentro, rot);
    d = addDias(d, 1);
  }
  return '<div class="cal-g">' + h + dias + '</div>';
}
function calMiniatura(p){
  var m = (p.midias || [])[0];
  var cor = (CAL_ST[p.status || 'pendente'] || CAL_ST.pendente).cor;
  var bg = m && m.tipo === 'imagem' && m.url ? 'background-image:url(\'' + esc(m.url) + '\');' : '';
  return '<i style="' + bg + 'border-color:' + cor + '" title="' + CAL_TIPOS[p.tipo].n + ' · ' + (CAL_ST[p.status || 'pendente'] || {}).n + '">' +
    (bg ? '' : CAL_TIPOS[p.tipo].ic) + '</i>';
}
function calLinhasEtiqueta(lst){
  return '<div class="cal-er">' + lst.map(function(p){
    return '<div class="cal-t">' + calMiniatura(p) + (p.etiqueta ? '<span class="cal-et" title="' + esc(p.etiqueta) + '">' + esc(p.etiqueta) + '</span>' : '<span></span>') + '</div>';
  }).join('') + '</div>';
}
/* etiqueta do dia: anotação interna mesmo sem post (ideia a desenvolver). Fica em
   calendarios/{id}/notas/{AAAA-MM-DD}, fora dos posts: a página do cliente não recebe. */
function calNota(cal, data){ return String(((cal && cal.notas) || {})[data] || ''); }
function calNotaHTML(calId, data, temPost){
  var v = calNota(CAL.c[calId], data);
  if(temPost && !v) return '';   /* dia com post já tem a etiqueta de cada post */
  return '<div class="cal-post"><label class="fl">Etiqueta do dia <span style="text-transform:none;letter-spacing:0;font-weight:500;color:var(--mute2)">· só a equipe vê, o cliente não</span></label>' +
    '<textarea class="fi" id="k_nota" maxlength="200" rows="2" placeholder="Ex.: post sobre a promoção de Natal · pedir fotos para o cliente" onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();calSalvaNota(\'' + calId + '\',\'' + data + '\')}">' + esc(v) + '</textarea>' +
    '<div class="flx" style="justify-content:flex-end;gap:6px;margin-top:6px">' +
      (v ? '<button class="btn btn-s btn-d" onclick="$(\'k_nota\').value=\'\';calSalvaNota(\'' + calId + '\',\'' + data + '\')">Remover</button>' : '') +
      '<button class="btn btn-s" onclick="calSalvaNota(\'' + calId + '\',\'' + data + '\')">Salvar etiqueta</button></div></div>';
}
function calSalvaNota(calId, data){
  var cal = CAL.c[calId]; if(!cal) return;
  var t = $('k_nota'), v = String((t && t.value) || '').replace(/\s+/g, ' ').trim().slice(0, 200), antes = calNota(cal, data);
  if(v === antes) return toast('A etiqueta não mudou');
  var mud = {}; mud[data] = v || null;
  calUpd('calendarios/' + calId + '/notas', mud).then(function(){
    var c = CAL.c[calId]; if(!c) return;
    c.notas = c.notas || {}; if(v) c.notas[data] = v; else delete c.notas[data];
    toast(v ? 'Etiqueta salva' : 'Etiqueta removida', 'ok'); mCalDia(calId, data); render();
  }, function(e){ toast((e && e.message) || 'Falhou ao salvar', 'err'); });
}
function vCalEditor(cal){
  var ps = calPosts(cal), n = calConta(cal);
  var porDia = {};
  ps.forEach(function(p){ (porDia[p.data] = porDia[p.data] || []).push(p); });
  var enviado = cal.status === 'enviado';

  var grade = calGrade(cal, function(d, dentro, rot){
    var lst = porDia[d] || [];
    return '<div class="cal-d ' + (dentro ? 'in' : 'out') + (d === hoje() ? ' hj' : '') + '" ' + (dentro ? 'onclick="mCalDia(\'' + cal.id + '\',\'' + d + '\')"' : '') + '>' +
      '<div class="cal-n"><span>' + rot + '</span>' + (dentro && !lst.length ? '<span style="color:var(--mute2)">+</span>' : '') + '</div>' +
      (dentro && calNota(cal, d) ? '<span class="cal-et cal-etd" title="' + esc(calNota(cal, d)) + '">' + esc(calNota(cal, d)) + '</span>' : '') +
      (lst.length ? (lst.some(function(p){ return p.etiqueta; }) ? calLinhasEtiqueta(lst.slice(0, 4))   /* com etiqueta: um post por linha, etiqueta ao lado */
        : '<div class="cal-t">' + lst.slice(0, 4).map(calMiniatura).join('') + '</div>') + (lst.length > 4 ? '<div class="cal-mais">+' + (lst.length - 4) + '</div>' : '') : '') +
      '</div>';
  });

  var ajustes = ps.filter(function(p){ return p.status === 'ajuste'; });

  return '' +
  '<button class="bk" onclick="calVoltar()">← Todos os calendários</button>' +
  '<div class="hd"><div><h1>' + esc(calNomeCliente(cal)) + '</h1><p>' + dLabel(cal.inicio) + ' a ' + dLabel(cal.fim) +
    ' · <span style="cursor:pointer;text-decoration:underline" onclick="mCalPeriodo(\'' + cal.id + '\')">mudar período</span></p></div>' +
  '<div class="hd-act">' +
    (enviado ? '<button class="btn" onclick="calCopiaLink(\'' + cal.id + '\')">Copiar link</button>' +
               '<button class="btn" onclick="calWhats(\'' + cal.id + '\')">Mandar no WhatsApp</button>' +
               '<a class="btn" style="text-decoration:none;color:var(--ink)" href="' + esc(calLink(cal)) + '" target="_blank" rel="noopener">Ver como o cliente</a>'
             : '<button class="btn btn-p" onclick="calFinaliza(\'' + cal.id + '\')">Finalizar e gerar link</button>') +
  '</div></div>' +
  calPubBar(cal) +

  (cal.arquivosApagados ? '<div class="note">O período acabou há mais de ' + CAL_DIAS_ARQUIVO + ' dias e os arquivos foram apagados. As aprovações continuam registradas.</div>' : '') +
  (!enviado ? '<div class="note" style="background:var(--volt-dim);border-color:rgba(124,92,255,.35);color:#c4b5fd">Rascunho: o cliente ainda não vê nada. Clique nos dias para adicionar os posts e, no fim, em <b>Finalizar e gerar link</b>.</div>' : '') +

  '<div class="grid g4 mb12">' +
    kpi('Posts', String(n.total), Object.keys(porDia).length + ' dia(s) com post', '') +
    kpi('Aprovados', String(n.aprovado), n.total ? Math.round(n.aprovado / n.total * 100) + '% do calendário' : '—', n.aprovado ? 'pos' : '') +
    kpi('Pediu edição', String(n.ajuste), n.ajuste ? 'Troque o material para voltar à aprovação' : 'Nenhum pedido de edição', n.ajuste ? 'neg' : '') +
    kpi('Aguardando', String(n.pendente), enviado ? 'Ainda sem resposta do cliente' : 'Link ainda não gerado', n.pendente ? 'warn' : '') +
  '</div>' +

  (ajustes.length ? '<div class="tw mb12"><div class="tw-hd"><div class="tw-t">Pedidos de edição</div><span class="pill p-cr">' + ajustes.length + '</span></div>' +
    ajustes.map(function(p){
      return '<div class="al" style="cursor:pointer" onclick="mCalDia(\'' + cal.id + '\',\'' + p.data + '\')"><div class="al-ic" style="background:var(--coral-dim);color:var(--coral)">!</div>' +
        '<div class="al-b"><div class="al-t">' + dLabel(p.data) + ' · ' + CAL_TIPOS[p.tipo].n + '</div><div class="al-s" style="white-space:pre-wrap;color:var(--ink)">' + esc(p.comentario || '') + '</div></div></div>';
    }).join('') + '</div>' : '') +

  '<div class="tw"><div class="tw-hd"><div class="tw-t">Calendário</div>' +
    '<div class="rw-leg"><i><span class="dot" style="background:var(--amber)"></span>aguardando</i><i><span class="dot" style="background:var(--mint)"></span>aprovado</i><i><span class="dot" style="background:var(--coral)"></span>pediu edição</i></div></div>' +
    '<div style="padding:12px">' + grade + '</div></div>' +

  '<div class="flx mt18" style="justify-content:flex-end"><button class="btn btn-s btn-d" onclick="calExcluir(\'' + cal.id + '\')">Excluir calendário</button></div>';
}

/* ---------- um dia ---------- */
function calMidiasHTML(midias){
  var ms = midias || [];
  if(!ms.length) return '<div style="color:var(--mute);font-size:12.5px">Sem arquivo</div>';
  var itens = ms.map(function(m){
    if(!m.url) return '<div style="display:flex;align-items:center;justify-content:center;color:var(--mute);font-size:12px;width:160px">arquivo apagado</div>';
    return m.tipo === 'video' ? '<video src="' + esc(m.url) + '" controls playsinline preload="metadata"></video>'
                              : '<img src="' + esc(m.url) + '" alt="" loading="lazy">';
  }).join('');
  return '<div class="cal-car">' + itens + '</div>' + (ms.length > 1 ? '<div class="hint">' + ms.length + ' arquivos · arraste para o lado</div>' : '');
}
function mCalDia(calId, data){
  var cal = CAL.c[calId];
  if(!cal) return;
  var ps = calPosts(cal).filter(function(p){ return p.data === data; });
  var dia = CAL_SEM[new Date(data + 'T12:00:00').getDay()];

  var lista = ps.map(function(p){
    var st = CAL_ST[p.status || 'pendente'];
    var resp = p.respostas ? Object.keys(p.respostas).map(function(k){ return p.respostas[k]; }).sort(function(a, b){ return String(b.em).localeCompare(String(a.em)); }) : [];
    return '<div class="cal-post">' +
      '<div class="flx sp mb12"><div class="flx" style="gap:7px"><b>' + CAL_TIPOS[p.tipo].n + '</b><span class="pill ' + st.pill + '">' + st.n + '</span>' +
        (p.versao > 1 ? '<span class="pill p-off">versão ' + p.versao + '</span>' : '') + '</div>' +
        '<div class="flx" style="gap:6px">' + (calMidiasOk(p).length ? '<button class="btn btn-s" title="Baixar os arquivos no tamanho original" onclick="calBaixar(\'' + calId + '\',\'' + p.id + '\',this)">⬇ Baixar' + (calMidiasOk(p).length > 1 ? ' (' + calMidiasOk(p).length + ')' : '') + '</button>' : '') +
          (calPodeMover(p) ? '<button class="btn btn-s" onclick="mCalMover(\'' + calId + '\',\'' + p.id + '\')">Mover de dia</button>' : '') +
          '<button class="btn btn-s" onclick="mCalPost(\'' + calId + '\',\'' + data + '\',\'' + p.id + '\')">Trocar material</button>' +
        '<button class="btn btn-s btn-d" onclick="calExcluirPost(\'' + calId + '\',\'' + p.id + '\')">Excluir</button></div></div>' +
      (p.status === 'ajuste' && p.comentario ? '<div class="note" style="background:var(--coral-dim);border-color:rgba(251,113,133,.35);color:#fda4af;white-space:pre-wrap"><b>O cliente pediu:</b> ' + esc(p.comentario) + '</div>' : '') +
      calMidiasHTML(p.midias) +
      (p.tipo !== 'stories' ? '<div class="fg mt12" style="margin-bottom:0"><label class="fl">Legenda</label><textarea class="fi" id="k_leg_' + p.id + '" maxlength="2200" rows="3" placeholder="Escreva a legenda do post. O cliente vê junto com o post para aprovar.">' + esc(p.legenda || '') + '</textarea>' +
        '<div class="flx" style="justify-content:flex-end;margin-top:6px"><button class="btn btn-s" onclick="calSalvaLegenda(\'' + calId + '\',\'' + p.id + '\')">Salvar legenda</button></div></div>' : '') +
      '<div class="fg mt12" style="margin-bottom:0"><label class="fl">Etiqueta interna <span style="text-transform:none;letter-spacing:0;font-weight:500;color:var(--mute2)">· só a equipe vê, o cliente não</span></label>' +
        '<div class="flx" style="flex-wrap:nowrap"><input class="fi" id="k_et_' + p.id + '" maxlength="120" placeholder="Ex.: usar música em alta · conferir preço com o cliente" value="' + esc(p.etiqueta || '') + '" onkeydown="if(event.key===\'Enter\')calSalvaEtiqueta(\'' + calId + '\',\'' + p.id + '\')">' +
        '<button class="btn btn-s" onclick="calSalvaEtiqueta(\'' + calId + '\',\'' + p.id + '\')">Salvar</button></div></div>' +
      calPubPost(calId, cal, p) +
      (resp.length ? '<details class="mt12"><summary style="cursor:pointer;font-size:12px;color:var(--mute)">Histórico de respostas (' + resp.length + ')</summary>' +
        resp.map(function(r){
          return '<div style="font-size:12px;margin-top:6px;color:var(--mute)">' + dLabel(String(r.em).slice(0, 10)) + ' · ' + (r.acao === 'aprovar' ? 'aprovou' : 'pediu edição') +
            (r.versao ? ' (versão ' + r.versao + ')' : '') + (r.comentario ? ': <span style="color:var(--ink);white-space:pre-wrap">' + esc(r.comentario) + '</span>' : '') + '</div>';
        }).join('') + '</details>' : '') +
      '</div>';
  }).join('');

  modal(dia + ', ' + dLabel(data) + ' · ' + esc(calNomeCliente(cal)),
    (lista || '<div class="empty" style="padding:26px 10px"><b>Nenhum post neste dia</b>Adicione o primeiro abaixo ou deixe uma etiqueta para elaborar depois.</div>') + calNotaHTML(calId, data, ps.length > 0),
    '<button class="btn" onclick="fecha()">Fechar</button><button class="btn btn-p" onclick="mCalPost(\'' + calId + '\',\'' + data + '\')">+ Adicionar post</button>', true);
}

/* ---------- adicionar post / trocar material ---------- */
function mCalPost(calId, data, postId){
  var cal = CAL.c[calId];
  var p = postId ? (cal.posts || {})[postId] : null;
  calLimpaFila();
  modal((p ? 'Trocar material · ' : 'Novo post · ') + dLabel(data),
    (!p && calNota(cal, data) ? '<div class="note" style="background:var(--volt-dim);border-color:rgba(124,92,255,.35);color:var(--ink)"><b>Etiqueta do dia:</b> ' + esc(calNota(cal, data)) + '</div>' : '') +
    (p && p.status === 'ajuste' && p.comentario ? '<div class="note" style="white-space:pre-wrap"><b>O cliente pediu:</b> ' + esc(p.comentario) + '</div>' : '') +
    '<div class="fg"><label class="fl">Tipo</label><div class="seg" id="k_tipos">' +
      Object.keys(CAL_TIPOS).map(function(t){
        return '<button type="button" data-t="' + t + '" class="' + ((p ? p.tipo : 'imagem') === t ? 'on' : '') + '" onclick="calEscolheTipo(\'' + t + '\')">' + CAL_TIPOS[t].n + '</button>';
      }).join('') + '</div></div>' +
    '<div class="fg"><label class="fl">Material</label><input type="file" class="fi" id="k_arq" accept="' + CAL_TIPOS[p ? p.tipo : 'imagem'].accept + '" ' + (CAL_TIPOS[p ? p.tipo : 'imagem'].multi ? 'multiple' : '') + ' onchange="calPreparaFila()">' +
      '<input type="file" class="hidden" id="k_troca" onchange="calTrocaCardArquivo()">' +
      '<div class="hint" id="k_dica">' + calDicaTipo(p ? p.tipo : 'imagem') + '</div><div id="k_fila"></div></div>' +
    '<div class="fg' + ((p ? p.tipo : 'imagem') === 'stories' ? ' hidden' : '') + '" id="k_leg_box"><label class="fl">Legenda</label><textarea class="fi" id="k_leg" maxlength="2200" rows="4" placeholder="Texto que vai na publicação. O cliente vê junto com o post para aprovar.">' + esc((p && p.legenda) || '') + '</textarea></div>' +
    (p ? '<div class="hint" id="k_aviso">Ao salvar, o material antigo é apagado e o post volta para aprovação do cliente.</div>' : '') +
    '<div id="k_prog" class="hidden"><div style="font-size:12.5px;color:var(--mute)" id="k_prog_t">Enviando...</div><div class="cal-bar"><i id="k_prog_b" style="width:0"></i></div></div>',
    '<button class="btn" id="k_canc" onclick="mCalDia(\'' + calId + '\',\'' + data + '\')">Voltar</button>' +
    '<button class="btn btn-p" id="k_ok" onclick="calSalvaPost(\'' + calId + '\',\'' + data + '\',\'' + (postId || '') + '\')">' + (p ? 'Trocar e reenviar' : 'Salvar post') + '</button>');
  $('k_tipos').dataset.t = p ? p.tipo : 'imagem';
  /* trocar material de carrossel/stories: começa com os cards que já estão no post.
     Dá para tirar (✕), trocar um card no mesmo lugar (⟳), acrescentar e mudar a ordem. */
  if(p && CAL_TIPOS[p.tipo].multi && calMidiasOk(p).length){
    CAL.fila = calMidiasOk(p).map(function(m){ return { atual: m, url: m.url, video: m.tipo === 'video' }; });
    $('k_dica').textContent = 'Os cards atuais estão abaixo. Use ⟳ para trocar um card no mesmo lugar, ✕ para tirar, ou escolha arquivos acima para acrescentar no fim.';
    var av = $('k_aviso'); if(av) av.textContent = 'Ao salvar, só os cards tirados ou trocados são apagados. O post volta para aprovação do cliente.';
    calFilaRender();
  }
}
function calDicaTipo(t){
  return {
    imagem: 'Uma imagem (JPG, PNG). Até 30 MB.',
    carrossel: 'Selecione todas as imagens de uma vez. Depois é só arrastar as miniaturas para acertar a ordem.',
    reels: 'Um vídeo (MP4, MOV). Até 300 MB.',
    stories: 'Uma ou mais imagens ou vídeos. Depois é só arrastar as miniaturas para acertar a ordem.'
  }[t];
}
function calEscolheTipo(t){
  var box = $('k_tipos');
  box.dataset.t = t;
  [].forEach.call(box.querySelectorAll('button'), function(b){ b.classList.toggle('on', b.dataset.t === t); });
  var a = $('k_arq');
  a.value = '';
  a.accept = CAL_TIPOS[t].accept;
  a.multiple = CAL_TIPOS[t].multi;
  $('k_dica').textContent = calDicaTipo(t);
  var lb = $('k_leg_box'); if(lb) lb.classList.toggle('hidden', t === 'stories');   /* stories não tem legenda */
  calLimpaFila(); calFilaRender();
}

/* ---------- ordem dos arquivos antes de enviar ----------
   Ao escolher os arquivos aparecem as miniaturas numeradas. A ordem
   começa pelo nome do arquivo e muda arrastando (no celular: segure
   a miniatura e arraste) ou pelas setas. Mouse e toque usam os
   mesmos Pointer Events.                                          */
function calLimpaFila(){
  CAL.fila.forEach(function(x){ if(x.file) URL.revokeObjectURL(x.url); });   /* cards que já estão no post usam o endereço do arquivo */
  CAL.fila = [];
}
function calPreparaFila(){
  var novos = calOrdena($('k_arq').files).map(function(f){
    return { file: f, url: URL.createObjectURL(f), video: /^video\//.test(f.type) };
  });
  /* trocando material de um carrossel/stories: os arquivos escolhidos entram depois dos cards atuais */
  if(CAL.fila.some(function(x){ return x.atual; })){
    CAL.fila = CAL.fila.concat(novos);
    $('k_arq').value = '';
  }else{
    calLimpaFila();
    CAL.fila = novos;
  }
  calFilaRender();
}
/* um card só: tirar ou trocar no mesmo lugar (carrossel e stories) */
function calTiraCard(i){
  if(CAL.enviando || !CAL.fila[i]) return;
  var x = CAL.fila.splice(i, 1)[0];
  if(x.file) URL.revokeObjectURL(x.url);
  calFilaRender();
}
function calTrocaCard(i){
  if(CAL.enviando || !CAL.fila[i]) return;
  var inp = $('k_troca'); if(!inp) return;
  CAL.trocaI = i;
  inp.value = '';
  inp.accept = CAL_TIPOS[$('k_tipos').dataset.t].accept;
  inp.click();
}
function calTrocaCardArquivo(){
  var inp = $('k_troca'), f = inp && inp.files && inp.files[0], i = CAL.trocaI;
  if(!f || !CAL.fila[i]) return;
  var velho = CAL.fila[i];
  if(velho.file) URL.revokeObjectURL(velho.url);
  CAL.fila[i] = { file: f, url: URL.createObjectURL(f), video: /^video\//.test(f.type), trocou: true };
  inp.value = '';
  calFilaRender();
}
function calFilaRender(){
  var box = $('k_fila');
  if(!box) return;
  var fs = CAL.fila, multi = fs.length > 1;
  var kt = $('k_tipos'), cards = CAL_TIPOS[kt ? kt.dataset.t : 'imagem'] || {}, edita = fs.some(function(x){ return x.atual; });
  box.innerHTML = !fs.length ? '' :
    (multi ? '<div class="hint" style="margin-top:10px">Segure e arraste a miniatura (ou use as setas) para mudar a ordem. O 1 é o primeiro que o cliente vê.</div>' : '') +
    '<div class="cal-fila">' + fs.map(function(x, i){
      return '<div class="cal-fi" data-i="' + i + '" oncontextmenu="return false"' + (multi ? ' onpointerdown="calArrasta(event,this)"' : '') + '>' +
        (x.video ? '<video src="' + esc(x.url) + '#t=0.1" muted playsinline preload="metadata"></video><span class="cal-vd">▶</span>'
                 : '<img src="' + esc(x.url) + '" alt="" draggable="false">') +
        (cards.multi ? '<div class="cal-fx">' + (edita || x.atual ? '<button type="button" title="Trocar este card" aria-label="Trocar este card" onclick="calTrocaCard(' + i + ')">⟳</button>' : '') +
          '<button type="button" title="Tirar este card" aria-label="Tirar este card" onclick="calTiraCard(' + i + ')">✕</button></div>' : '') +
        (edita && x.file ? '<span class="cal-nv">novo</span>' : '') +
        (multi ? '<b>' + (i + 1) + '</b><div class="cal-fs">' +
          '<button type="button" aria-label="Mover para antes" onclick="calMoveFila(' + i + ',-1)"' + (i ? '' : ' disabled') + '>‹</button>' +
          '<button type="button" aria-label="Mover para depois" onclick="calMoveFila(' + i + ',1)"' + (i < fs.length - 1 ? '' : ' disabled') + '>›</button></div>' : '') +
        '</div>';
    }).join('') + '</div>';
}
function calMoveFila(i, k){
  var j = i + k;
  if(CAL.enviando || j < 0 || j >= CAL.fila.length) return;
  CAL.fila.splice(j, 0, CAL.fila.splice(i, 1)[0]);
  calFilaRender();
}

/* arrastar: com mouse começa ao mexer; no toque, depois de segurar
   um instante parado (se o dedo sair andando antes, é rolagem da tela) */
function calArrasta(e, el){
  if(CAL.enviando || CAL.arr || (e.target.closest && e.target.closest('button'))) return;
  if(e.pointerType === 'mouse' && e.button !== 0) return;
  var a = CAL.arr = { el: el, id: e.pointerId, toque: e.pointerType !== 'mouse', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, ativo: false, t: 0, raf: 0 };
  if(a.toque) a.t = setTimeout(calArrastaComeca, 220);
  window.addEventListener('pointermove', calArrastaMove);
  window.addEventListener('pointerup', calArrastaFim);
  window.addEventListener('pointercancel', calArrastaFim);
}
function calArrastaComeca(){
  var a = CAL.arr;
  if(!a || a.ativo) return;
  var r = a.el.getBoundingClientRect();
  a.ativo = true;
  a.dx = a.x - r.left; a.dy = a.y - r.top;
  a.rola = a.el.closest('.md-b');
  a.el.classList.add('arr');
  try{ if(a.toque && navigator.vibrate) navigator.vibrate(12); }catch(er){}
  calArrastaPosiciona();
  a.raf = requestAnimationFrame(calArrastaRola);
}
function calArrastaMove(e){
  var a = CAL.arr;
  if(!a || e.pointerId !== a.id) return;
  a.x = e.clientX; a.y = e.clientY;
  if(!a.ativo){
    var dist = Math.abs(a.x - a.x0) + Math.abs(a.y - a.y0);
    if(a.toque){ if(dist > 10) calArrastaFim(); }
    else if(dist > 5) calArrastaComeca();
    return;
  }
  e.preventDefault();
  calArrastaTroca();
  calArrastaPosiciona();
}
/* a miniatura que está debaixo do dedo troca de lugar com a arrastada */
function calArrastaTroca(){
  var a = CAL.arr, g = a.el.parentNode, itens = [].slice.call(g.children);
  for(var i = 0; i < itens.length; i++){
    var o = itens[i];
    if(o === a.el) continue;
    var r = o.getBoundingClientRect();
    if(a.x < r.left || a.x > r.right || a.y < r.top || a.y > r.bottom) continue;
    g.insertBefore(a.el, i > itens.indexOf(a.el) ? o.nextSibling : o);
    [].forEach.call(g.children, function(x, k){ var b = x.querySelector('b'); if(b) b.textContent = k + 1; });
    return;
  }
}
/* a arrastada acompanha o dedo a partir do lugar em que está agora */
function calArrastaPosiciona(){
  var a = CAL.arr;
  a.el.style.transform = '';
  var r = a.el.getBoundingClientRect();
  a.el.style.transform = 'translate(' + (a.x - a.dx - r.left) + 'px,' + (a.y - a.dy - r.top) + 'px) scale(1.06)';
}
/* perto da borda de cima ou de baixo, a janela rola sozinha */
function calArrastaRola(){
  var a = CAL.arr;
  if(!a || !a.ativo) return;
  var s = a.rola;
  if(s){
    var r = s.getBoundingClientRect(), v = a.y < r.top + 48 ? -10 : (a.y > r.bottom - 48 ? 10 : 0);
    if(v){
      var antes = s.scrollTop;
      s.scrollTop += v;
      if(s.scrollTop !== antes){ calArrastaTroca(); calArrastaPosiciona(); }
    }
  }
  a.raf = requestAnimationFrame(calArrastaRola);
}
function calArrastaFim(e){
  var a = CAL.arr;
  if(!a || (e && e.pointerId !== a.id)) return;
  clearTimeout(a.t); cancelAnimationFrame(a.raf);
  window.removeEventListener('pointermove', calArrastaMove);
  window.removeEventListener('pointerup', calArrastaFim);
  window.removeEventListener('pointercancel', calArrastaFim);
  CAL.arr = null;
  if(!a.ativo) return;
  CAL.fila = [].map.call(a.el.parentNode.children, function(x){ return CAL.fila[+x.dataset.i]; });
  /* redesenha depois do clique que o navegador dispara ao soltar */
  setTimeout(calFilaRender, 0);
}
function calSalvaPost(calId, data, postId){
  if(CAL.enviando) return;
  var cal = CAL.c[calId];
  var tipo = $('k_tipos').dataset.t;
  /* cards que já estavam no post (atual) ficam como estão; só os arquivos novos sobem */
  var itens = CAL.fila.slice();
  var files = itens.filter(function(x){ return x.file; }).map(function(x){ return x.file; });
  var erro = !itens.length ? 'Escolha o arquivo' : (files.length ? calValidaArquivos(files, tipo) : '');
  if(erro) return toast(erro, 'err');

  var antigo = postId ? (cal.posts || {})[postId] : null;
  var antigoMidias = antigo ? (antigo.midias || []).slice() : [];
  var legenda = tipo === 'stories' ? '' : String(($('k_leg') || {}).value || '').trim().slice(0, 2200);
  if(antigo && !files.length && tipo === antigo.tipo && legenda === (antigo.legenda || '') &&
     itens.map(function(x){ return x.atual.url; }).join('|') === calMidiasOk(antigo).map(function(m){ return m.url; }).join('|'))
    return toast('Nada mudou: tire, troque ou acrescente um card', 'err');
  var pid = postId || uid();
  var total = files.reduce(function(a, f){ return a + f.size; }, 0) || 1, feito = 0;
  CAL.enviando = true;
  $('k_ok').disabled = true; $('k_canc').disabled = true;
  $('k_prog').classList.remove('hidden');

  var midias = [], novos = [], n = 0;
  var fila = Promise.resolve();
  itens.forEach(function(x, i){
    if(x.atual){ midias[i] = x.atual; return; }
    var f = x.file;
    fila = fila.then(function(){
      n++;
      $('k_prog_t').textContent = 'Enviando ' + n + ' de ' + files.length + ' · ' + f.name;
      return calSobe(calId, pid, f, function(fr){
        var b = $('k_prog_b'); if(b) b.style.width = Math.round((feito + fr * f.size) / total * 100) + '%';
      }).then(function(m){ midias[i] = m; novos.push(m); feito += f.size; });
    });
  });

  fila.then(function(){
    var agora = new Date().toISOString();
    if(antigo){
      /* apaga do armazenamento só os arquivos que saíram do post */
      var ficam = midias.filter(function(m){ return m && m.url; }).map(function(m){ return m.url; });
      var sairam = antigoMidias.filter(function(m){ return m && ficam.indexOf(m.url) < 0; });
      var mud = { tipo: tipo, midias: midias, legenda: legenda, status: 'pendente', comentario: '', versao: (antigo.versao || 1) + 1, atualizadoEm: agora, atualizadoPor: EMAIL || '' };
      Object.assign(antigo, mud);
      return calUpd('calendarios/' + calId + '/posts/' + pid, mud).then(function(){ return calApagaArquivos(sairam); });
    }
    var p = { id: pid, data: data, tipo: tipo, midias: midias, legenda: legenda, status: 'pendente', comentario: '', versao: 1, criadoEm: agora, criadoPor: EMAIL || '' };
    cal.posts = cal.posts || {};
    cal.posts[pid] = p;
    return save('calendarios/' + calId + '/posts/' + pid, p);
  }).then(function(){
    CAL.enviando = false;
    calLimpaFila();
    mCalDia(calId, data); render();
    toast(antigo ? 'Material trocado. O post voltou para aprovação.' : 'Post salvo', 'ok');
  }, function(e){
    CAL.enviando = false;
    calApagaArquivos(novos);   /* só os que acabaram de subir; os cards atuais continuam no post */
    var ok = $('k_ok'), cc = $('k_canc');
    if(ok) ok.disabled = false; if(cc) cc.disabled = false;
    toast('Falhou o envio: ' + ((e && e.code) || (e && e.message) || 'erro'), 'err');
  });
}
/* download dos arquivos de um post, no tamanho em que foram enviados (só na tela interna).
   O armazenamento do Firebase não deixa a página baixar direto, então o motor de rastreio
   (/api/baixar, só para a equipe logada) busca o arquivo original e devolve como download.
   Se falhar, abre o arquivo numa aba para salvar por lá. */
var CAL_MOTOR = 'https://motor.2stepmidia.com';
function calMidiasOk(p){ return ((p && p.midias) || []).filter(function(m){ return m && m.url; }); }
function calNomeArquivo(m, i, total, p){
  var ext = (String(m.nome || '').match(/\.([a-z0-9]{2,5})$/i) || [])[1] || (m.tipo === 'video' ? 'mp4' : 'jpg');
  var base = String(m.nome || (((CAL_TIPOS[p.tipo] || {}).n || 'arquivo') + '-' + p.data)).replace(/[\\\/:*?"<>|]+/g, '-');
  if(!/\.[a-z0-9]{2,5}$/i.test(base)) base += '.' + ext;
  return total > 1 ? (i + 1 < 10 ? '0' : '') + (i + 1) + '-' + base : base;
}
function calBaixar(calId, pid, bt){
  var cal = CAL.c[calId], p = cal && (cal.posts || {})[pid];
  var ms = calMidiasOk(p); if(!ms.length) return;
  var rotulo = '⬇ Baixar' + (ms.length > 1 ? ' (' + ms.length + ')' : '');
  if(bt){ bt.disabled = true; bt.textContent = 'Baixando…'; }
  var falhas = 0;
  function fim(){
    if(bt){ bt.disabled = false; bt.textContent = rotulo; }
    toast(falhas ? falhas + ' arquivo(s) abertos numa aba: salve por lá' : (ms.length > 1 ? ms.length + ' arquivos baixados' : 'Arquivo baixado'), falhas ? 'err' : 'ok');
  }
  (function proximo(i){
    if(i >= ms.length) return fim();
    var m = ms[i], nome = calNomeArquivo(m, i, ms.length, p);
    Promise.resolve(AUTH && AUTH.currentUser ? AUTH.currentUser.getIdToken() : null).then(function(tk){
      if(!tk) throw new Error('sem login');
      return fetch(CAL_MOTOR + '/api/baixar?url=' + encodeURIComponent(m.url) + '&nome=' + encodeURIComponent(nome), { headers: { Authorization: 'Bearer ' + tk } });
    }).then(function(r){ if(!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }).then(function(b){
      var a = document.createElement('a'), u = URL.createObjectURL(b);
      a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(u); }, 4000);
    }).catch(function(){ falhas++; window.open(m.url, '_blank', 'noopener'); })
      .then(function(){ setTimeout(function(){ proximo(i + 1); }, 350); });
  })(0);
}
/* ---------- publicação no Instagram/Facebook (pelo motor: motor/src/publicar.js) ----------
   Vínculo cliente -> perfil fica no motor. No post: publicar = { modo: 'auto'|'manual',
   horario, instagram, facebook } (definido aqui) e publicacao = { status, em, links, erro }
   (escrito pelo motor). Só publica post aprovado; "Publicar agora" e a configuração
   ficam para administrador ou responsável por social media. */
function calMotor(metodo, caminho, corpo){
  if(MEM) return Promise.reject(new Error('Na demonstração não há publicação'));
  if(!AUTH || !AUTH.currentUser) return Promise.reject(new Error('Faça login de novo'));
  return AUTH.currentUser.getIdToken().then(function(tk){
    return fetch(CAL_MOTOR + caminho, { method: metodo || 'GET', headers: Object.assign({ Authorization: 'Bearer ' + tk }, corpo ? { 'Content-Type': 'application/json' } : {}), body: corpo ? JSON.stringify(corpo) : undefined });
  }).then(function(r){
    return r.json().catch(function(){ return { ok: false, erro: 'Resposta inválida do motor (' + r.status + ')' }; })
      .then(function(j){ if(!r.ok || j.ok === false) throw new Error(j.erro || ('Erro ' + r.status)); return j; });
  });
}
function calPubDados(forcar){
  if(!forcar && CAL.pub && Date.now() - CAL.pub.em < 120000) return CAL.pub;
  if(!CAL.pubCarregando){
    CAL.pubCarregando = true;
    calMotor('GET', '/api/publicar/vinculos').then(function(j){
      var m = {}; (j.itens || []).forEach(function(v){ m[v.cliente_2step] = v; });
      CAL.pub = { em: Date.now(), vinc: m, pode: !!j.pode_publicar };
    }, function(e){ CAL.pub = { em: Date.now(), vinc: {}, pode: false, erro: e.message }; })
      .then(function(){ CAL.pubCarregando = false; if(VIEW === 'cal') render(); });
  }
  return CAL.pub || null;
}
function calPubBar(cal){
  var d = calPubDados();
  if(!d) return '<div class="hint mb12">Carregando a publicação…</div>';
  if(d.erro) return '<div class="hint mb12">Publicação indisponível: ' + esc(d.erro) + '</div>';
  var v = d.vinc[cal.clienteId];
  return '<div class="cal-pub mb12"><span>' + (v ? 'Publica em <b>' + (v.instagram ? '@' + esc(v.instagram) : 'sem Instagram') + '</b>' + (v.pagina ? ' · Página <b>' + esc(v.pagina) + '</b>' : '')
      : '<span class="sub" style="margin:0">Perfil do cliente não vinculado: os posts não são publicados pelo sistema.' + (euSouAdmin() ? ' Vincule no cadastro do cliente (Clientes › editar).' : '') + '</span>') + '</span></div>';
}

/* ---------- perfil para publicação, no cadastro do cliente (Clientes › editar) ----------
   Vale para todos os calendários do cliente. A escolha grava na hora, sem depender
   do "Salvar cliente", e não mexe nos outros campos do formulário. */
function cliPubCarrega(cid){
  var el = $('c_pub'); if(!el) return;
  if(!euSouAdmin()){ el.style.display = 'none'; return; }
  el.innerHTML = '<label class="fl">Perfil para publicação</label><div class="hint" style="margin-top:0">Carregando…</div>';
  calMotor('GET', '/api/publicar/vinculos').then(function(j){
    var m = {}; (j.itens || []).forEach(function(v){ m[v.cliente_2step] = v; });
    CAL.pub = { em: Date.now(), vinc: m, pode: !!j.pode_publicar };
    cliPubMostra(cid);
  }, function(e){ var x = $('c_pub'); if(x) x.innerHTML = '<label class="fl">Perfil para publicação</label><div class="hint" style="margin-top:0">Indisponível: ' + esc(e.message) + '</div>'; });
}
function cliPubMostra(cid){
  var el = $('c_pub'); if(!el) return;
  var v = (CAL.pub && CAL.pub.vinc[cid]) || null, foto = v && v.instagram_foto;
  el.innerHTML = '<label class="fl">Perfil para publicação</label>' +
    '<div class="cal-conta">' + (v ? (foto ? '<img src="' + esc(foto) + '" alt="">' : '<i></i>') +
        '<div style="flex:1;min-width:0"><div class="nm">' + (v.instagram ? '@' + esc(v.instagram) : '<span class="sub" style="margin:0">sem Instagram</span>') + '</div><div class="sub" style="margin:0">' + (v.pagina ? 'Página ' + esc(v.pagina) : 'sem Página') + '</div></div>' +
        '<button class="btn btn-s" onclick="cliPubEscolher(\'' + esc(cid) + '\')">Trocar</button><button class="btn btn-s btn-d" onclick="cliPubGrava(\'' + esc(cid) + '\',\'\',\'\')">Desvincular</button>'
      : '<div style="flex:1;min-width:0" class="sub">Sem perfil vinculado: os posts do calendário não são publicados pelo sistema.</div><button class="btn btn-s" onclick="cliPubEscolher(\'' + esc(cid) + '\')">Vincular perfil</button>') +
    '</div><div class="hint">Vale para todos os calendários do cliente, inclusive os que forem criados depois.</div>';
}
function cliPubEscolher(cid){
  var el = $('c_pub'); if(!el) return;
  el.innerHTML = '<label class="fl">Perfil para publicação</label><div class="hint" style="margin-top:0">Buscando as Páginas e os perfis que a conexão do Facebook enxerga…</div>';
  var pronto = CAL.contas && CAL.contasEm && Date.now() - CAL.contasEm < 30 * 60000 ? Promise.resolve(CAL.contas) :
    calMotor('GET', '/api/publicar/status?contas=1').then(function(j){
      if((j.permissoes || {}).faltando && j.permissoes.faltando.length) toast('A conexão do Facebook não tem: ' + j.permissoes.faltando.join(', '), 'err');
      CAL.contas = j.contas || []; CAL.contasEm = Date.now(); return CAL.contas;
    });
  pronto.then(function(){
    var x = $('c_pub'); if(!x) return;
    x.innerHTML = '<label class="fl">Perfil para publicação</label>' +
      '<input class="fi mb12" id="c_pub_busca" placeholder="Buscar pelo nome da Página ou do @perfil" oninput="cliPubLista(\'' + esc(cid) + '\', this.value)">' +
      '<div class="hint" style="margin-top:-4px">Confira a foto e o @ antes de escolher: é nesse perfil que o calendário vai publicar.</div>' +
      '<div class="cal-contas" id="c_pub_lista" style="max-height:34vh"></div>' +
      '<div class="flx mt12"><button class="btn btn-s" onclick="cliPubMostra(\'' + esc(cid) + '\')">Cancelar</button></div>';
    cliPubLista(cid, '');
    var b = $('c_pub_busca'); if(b) b.focus();
  }, function(e){ toast(e.message, 'err'); cliPubMostra(cid); });
}
function cliPubLista(cid, busca){
  var el = $('c_pub_lista'); if(!el) return;
  var q = String(busca || '').toLowerCase(), atual = (CAL.pub && CAL.pub.vinc[cid]) || null;
  var lista = (CAL.contas || []).filter(function(c){ return !q || String(c.pagina + ' ' + (c.instagram || '')).toLowerCase().indexOf(q) > -1; });
  el.innerHTML = lista.slice(0, 80).map(function(c){
    var foto = c.instagram_foto || c.pagina_foto, eh = atual && ((c.instagram_id && atual.instagram_id === c.instagram_id) || (!c.instagram_id && atual.pagina_id === c.pagina_id));
    return '<div class="cal-conta">' + (foto ? '<img src="' + esc(foto) + '" alt="">' : '<i></i>') +
      '<div style="flex:1;min-width:0"><div class="nm">' + (c.instagram ? '@' + esc(c.instagram) : '<span class="sub" style="margin:0">sem Instagram</span>') + '</div><div class="sub" style="margin:0">Página ' + esc(c.pagina) + '</div></div>' +
      '<button class="btn btn-s' + (eh ? ' btn-p' : '') + '" onclick="cliPubGrava(\'' + esc(cid) + '\',\'' + esc(c.instagram_id || '') + '\',\'' + esc(c.pagina_id) + '\')">Usar</button></div>';
  }).join('') || '<div class="empty"><b>Nada encontrado</b>Só aparecem as contas que a conexão do Facebook enxerga (Saldo Ads › Reconectar Facebook).</div>';
}
function cliPubGrava(cid, ig, pag){
  var c = (CAL.contas || []).filter(function(x){ return ig ? x.instagram_id === ig : x.pagina_id === pag; })[0];
  var nome = (S.clientes[cid] || {}).nome || 'o cliente';
  if(ig || pag){ if(!confirm('Vincular ' + nome + ' a ' + (c && c.instagram ? '@' + c.instagram : 'Página ' + (c ? c.pagina : '')) + '?')) return; }
  else if(!confirm('Desvincular o perfil de ' + nome + '? Os posts desse cliente deixam de ser publicados pelo sistema.')) return;
  calMotor('PUT', '/api/publicar/vinculos/' + encodeURIComponent(cid), ig || pag ? { instagram_id: ig || null, pagina_id: pag || null } : {})
    .then(function(){ toast(ig || pag ? 'Perfil vinculado' : 'Perfil desvinculado', 'ok'); cliPubCarrega(cid); }, function(e){ toast(e.message, 'err'); });
}
function calHora(iso){ var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às'); }
function calPubPost(calId, cal, p){
  var d = CAL.pub; if(!d || !d.vinc) return '';
  var v = d.vinc[cal.clienteId]; if(!v) return '';
  var pr = p.publicar || {}, pc = p.publicacao || {}, modo = pr.modo || '', hor = pr.horario || '10:00', stories = p.tipo === 'stories';
  var st;
  if(pc.status === 'publicado') st = '<span class="pill p-on">Publicado</span> ' + calHora(pc.em) +
      (pc.instagram && pc.instagram.permalink ? ' · <a href="' + esc(pc.instagram.permalink) + '" target="_blank" rel="noopener">ver no Instagram</a>' : (pc.instagram && pc.instagram.stories ? ' · ' + pc.instagram.stories + ' story(s) no Instagram' : '')) +
      (pc.facebook && pc.facebook.permalink ? ' · <a href="' + esc(pc.facebook.permalink) + '" target="_blank" rel="noopener">ver no Facebook</a>' : '') +
      (pc.erro ? '<div class="sub" style="margin:4px 0 0;color:var(--coral)">' + esc(pc.erro) + '</div>' : '');
  else if(pc.status === 'publicando') st = '<span class="pill p-av">Publicando…</span>';
  else if(pc.status === 'erro') st = '<span class="pill p-cr">Falhou</span> <span style="font-size:12px">' + esc(pc.erro || '') + '</span>';
  else if(modo === 'auto') st = p.status === 'aprovado' ? '<span class="pill p-vl">Agendado</span> ' + dLabel(p.data) + ' às ' + esc(hor) : '<span class="pill p-off">Agendado</span> publica às ' + esc(hor) + ' depois que o cliente aprovar';
  else if(modo === 'manual') st = '<span class="pill p-off">Publicação manual</span> aparece na agenda da Home no dia';
  else st = '<span class="sub" style="margin:0">Não publica pelo sistema</span>';
  var ctrl = '';
  if(d.pode && pc.status !== 'publicado' && pc.status !== 'publicando'){
    ctrl = '<div class="cal-pubpost">' +
      '<select class="fi" id="kp_modo_' + p.id + '"><option value=""' + (!modo ? ' selected' : '') + '>Não publicar pelo sistema</option><option value="auto"' + (modo === 'auto' ? ' selected' : '') + '>Automática no horário</option><option value="manual"' + (modo === 'manual' ? ' selected' : '') + '>Manual (música, figurinhas)</option></select>' +
      '<input type="time" class="fi" id="kp_hora_' + p.id + '" value="' + esc(hor) + '">' +
      (v.instagram_id ? '<label class="chk' + (pr.instagram !== false ? ' on' : '') + '"><input type="checkbox" id="kp_ig_' + p.id + '"' + (pr.instagram !== false ? ' checked' : '') + ' onchange="this.parentNode.classList.toggle(\'on\',this.checked)">Instagram</label>' : '') +
      (v.pagina_id && !stories ? '<label class="chk' + (pr.facebook ? ' on' : '') + '"><input type="checkbox" id="kp_fb_' + p.id + '"' + (pr.facebook ? ' checked' : '') + ' onchange="this.parentNode.classList.toggle(\'on\',this.checked)">Facebook</label>' : '') +
      '<button class="btn btn-s" onclick="calSalvaPub(\'' + calId + '\',\'' + p.id + '\')">Salvar</button>' +
      (p.status === 'aprovado' ? '<button class="btn btn-s btn-p" id="kp_agora_' + p.id + '" onclick="calPublicaAgora(\'' + calId + '\',\'' + p.id + '\')">Publicar agora</button>' : '') + '</div>';
  }
  if(d.pode && pc.status === 'erro' && p.status === 'aprovado' && !ctrl) ctrl = '<div class="cal-pubpost"><button class="btn btn-s btn-p" onclick="calPublicaAgora(\'' + calId + '\',\'' + p.id + '\')">Tentar de novo</button></div>';
  return '<div class="cal-pubbox"><div class="fl" style="margin-bottom:4px">Publicação</div><div style="font-size:12.5px">' + st + '</div>' + ctrl + '</div>';
}
/* ---------- confirmação em duas etapas antes de pôr algo no ar ----------
   Mostra o @ do Instagram, a Página, a data e o horário e pede para digitar uma
   palavra-chave gerada na hora. Protege contra clique sem querer e conta errada. */
var CAL_PALAVRAS = ['VELA', 'FAROL', 'TREVO', 'CEDRO', 'CANELA', 'OLIVA', 'AMBAR', 'CORAL', 'NORTE', 'PRAIA', 'PONTE', 'LIMAO', 'JADE', 'ONIX', 'ROSA', 'CACAU', 'BRISA', 'LAGO', 'NEVE', 'AREIA'];
function calPalavra(){
  var a = new Uint32Array(2);
  if(window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(a); else { a[0] = Math.floor(Math.random() * 1e9); a[1] = Math.floor(Math.random() * 1e9); }
  return CAL_PALAVRAS[a[0] % CAL_PALAVRAS.length] + '-' + (10 + a[1] % 90);
}
function calConfirmaPub(o, aoConfirmar, aoCancelar){
  var palavra = calPalavra();
  CAL.confirma = { palavra: palavra, ok: aoConfirmar, cancela: aoCancelar };
  var linha = function(r, v){ return '<div style="display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--line)"><span class="sub" style="margin:0">' + r + '</span><b style="text-align:right">' + v + '</b></div>'; };
  modal(o.agora ? 'Confirmar publicação agora' : 'Confirmar agendamento',
    '<div class="note" style="margin-bottom:12px">' + (o.agora ? 'O post vai ao ar <b>imediatamente</b> na conta abaixo.' : 'O post vai ao ar sozinho no horário abaixo, depois que o cliente aprovar.') + ' Confira antes de confirmar.</div>' +
    linha('Cliente', esc(o.cliente)) + linha('Post', esc(o.tipo)) +
    (o.instagram ? linha('Instagram', '@' + esc(o.instagram)) : '') + (o.pagina ? linha('Facebook', 'Página ' + esc(o.pagina)) : '') +
    linha('Data', esc(o.data)) + linha('Horário', o.agora ? 'agora' : esc(o.horario)) +
    '<div class="fg mt18"><label class="fl">Para confirmar, digite a palavra-chave: <span class="mono" style="font-size:15px;color:var(--ink);letter-spacing:.08em">' + palavra + '</span></label>' +
      '<input class="fi mono" id="cal_conf_in" autocomplete="off" autocapitalize="characters" spellcheck="false" oninput="calConfirmaDigita(this.value)" onkeydown="if(event.key===\'Enter\')calConfirmaOk()"></div>',
    '<button class="btn" onclick="calConfirmaCancela()">Cancelar</button><button class="btn btn-p" id="cal_conf_ok" disabled onclick="calConfirmaOk()">' + (o.agora ? 'Publicar agora' : 'Confirmar agendamento') + '</button>');
  setTimeout(function(){ var e = $('cal_conf_in'); if(e) e.focus(); }, 60);
}
function calConfirmaDigita(v){ var b = $('cal_conf_ok'); if(b && CAL.confirma) b.disabled = String(v || '').trim().toUpperCase() !== CAL.confirma.palavra; }
function calConfirmaOk(){
  var c = CAL.confirma, e = $('cal_conf_in');
  if(!c || !e || String(e.value || '').trim().toUpperCase() !== c.palavra) return toast('A palavra-chave não confere', 'err');
  CAL.confirma = null; c.ok();
}
function calConfirmaCancela(){ var c = CAL.confirma; CAL.confirma = null; if(c && c.cancela) c.cancela(); else fecha(); }
function calDadosConfirma(cal, p, pr, v){
  var d = String(p.data || ''), dt = d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);
  return { cliente: calNomeCliente(cal), tipo: (CAL_TIPOS[p.tipo] || {}).n || 'Post', instagram: pr.instagram && v.instagram ? v.instagram : '', pagina: pr.facebook && v.pagina ? v.pagina : '', data: dt, horario: pr.horario || '' };
}

function calSalvaPub(calId, pid){
  var cal = CAL.c[calId], p = cal && (cal.posts || {})[pid]; if(!p) return;
  var v = CAL.pub && CAL.pub.vinc[cal.clienteId];
  var modo = $('kp_modo_' + pid).value, hor = $('kp_hora_' + pid).value, ig = $('kp_ig_' + pid), fb = $('kp_fb_' + pid);
  var pr = { modo: modo, horario: hor || '10:00', instagram: ig ? ig.checked : false, facebook: fb ? fb.checked : false, por: EMAIL || '', em: new Date().toISOString() };
  var ant = p.publicar || {}, novoAgendamento = modo === 'auto' && (ant.modo !== 'auto' || ant.horario !== pr.horario || !!ant.instagram !== pr.instagram || !!ant.facebook !== pr.facebook);
  function grava(){
    p.publicar = pr;
    var mud = { publicar: pr }; if((p.publicacao || {}).status === 'erro'){ mud.publicacao = null; p.publicacao = null; }
    calUpd('calendarios/' + calId + '/posts/' + pid, mud).then(function(){
      toast(modo === 'auto' ? 'Agendado' : (modo === 'manual' ? 'Marcado como publicação manual' : 'Não será publicado pelo sistema'), 'ok'); mCalDia(calId, p.data);
      if(novoAgendamento) calAvisaAgendado(calId, pid);
    }, function(e){ toast(e.message, 'err'); mCalDia(calId, p.data); });
  }
  if(modo !== 'auto') return grava();   /* manual e "não publicar" não põem nada no ar */
  if(!/^\d{2}:\d{2}$/.test(pr.horario)) return toast('Escolha o horário', 'err');
  if(!pr.instagram && !pr.facebook) return toast('Marque Instagram e/ou Facebook', 'err');
  if(!v) return toast('O cliente não tem perfil vinculado', 'err');
  var quando = new Date(p.data + 'T' + pr.horario + ':00-03:00');
  if(quando < new Date() && !confirm('Esse horário já passou. Se o post estiver aprovado, ele é publicado no próximo minuto. Continuar?')) return;
  calConfirmaPub(calDadosConfirma(cal, p, pr, v), grava, function(){ mCalDia(calId, p.data); });
}
/* aviso no grupo das tarefas de social media (api/_publicacao-social.js); falhar não desfaz o agendamento */
function calAvisaAgendado(calId, pid, antes){   /* antes = { data, horario } quando o post foi movido de dia */
  if(MEM || !AUTH || !AUTH.currentUser) return;
  AUTH.currentUser.getIdToken().then(function(tk){
    return fetch('/api/tarefas?acao=agendado&quadro=social&cal=' + encodeURIComponent(calId) + '&post=' + encodeURIComponent(pid) +
      (antes ? '&de=' + encodeURIComponent(antes.data || '') + '&hde=' + encodeURIComponent(antes.horario || '') : ''), { method: 'POST', headers: { Authorization: 'Bearer ' + tk } });
  }).then(function(r){ return r.json().catch(function(){ return {}; }); })
    .then(function(j){ if(j && j.aviso) toast(j.aviso, 'err'); else if(j && j.ok === false && j.erro) toast('Agendado, mas o aviso no grupo falhou: ' + j.erro, 'err'); }, function(){});
}
function calPublicaAgora(calId, pid){
  var cal = CAL.c[calId], p = cal && (cal.posts || {})[pid]; if(!p) return;
  var v = CAL.pub && CAL.pub.vinc[cal.clienteId]; if(!v) return;
  var ig = $('kp_ig_' + pid), fb = $('kp_fb_' + pid);
  var pr = Object.assign({}, p.publicar || {}, { instagram: ig ? ig.checked : (p.publicar || {}).instagram !== false, facebook: fb ? fb.checked : !!(p.publicar || {}).facebook });
  if(!pr.instagram && !pr.facebook) return toast('Marque Instagram e/ou Facebook', 'err');
  var d = calDadosConfirma(cal, p, pr, v); d.agora = true;
  calConfirmaPub(d, function(){
    modal('Publicando…', '<div class="empty"><b>Publicando o post</b>Imagens levam alguns segundos; vídeos podem levar alguns minutos enquanto a Meta processa o arquivo. Pode fechar esta janela: a publicação continua.</div>', '<button class="btn" onclick="mCalDia(\'' + calId + '\',\'' + p.data + '\')">Fechar</button>');
    calUpd('calendarios/' + calId + '/posts/' + pid + '/publicar', Object.assign(pr, { por: EMAIL || '', em: new Date().toISOString() })).then(function(){
      return calMotor('POST', '/api/publicar/agora', { cal_id: calId, post_id: pid });
    }).then(function(){ toast('Post publicado', 'ok'); mCalDia(calId, p.data); },
      function(e){ toast(e.message, 'err'); mCalDia(calId, p.data); });
  }, function(){ mCalDia(calId, p.data); });
}
/* publicação manual (música, figurinhas): post aprovado vira tarefa na agenda da Home
   (sem responsável = aparece para os administradores). Marcar feita = publicado. */
function calManuaisDoDia(data){
  calLiga();
  var out = [];
  Object.keys(CAL.c || {}).forEach(function(cid){
    var cal = CAL.c[cid]; if(!cal || cal.arquivosApagados) return;
    var ps = cal.posts || {};
    Object.keys(ps).forEach(function(pid){
      var p = ps[pid]; if(!p || p.data !== data || p.status !== 'aprovado' || (p.publicar || {}).modo !== 'manual') return;
      var pc = p.publicacao || {};
      out.push({ q: 'cal', chave: 'c_' + cid + '_' + pid, clienteId: cal.clienteId, cliente: calNomeCliente(cal),
        titulo: 'Publicar ' + ((CAL_TIPOS[p.tipo] || {}).n || 'post').toLowerCase() + ' manualmente' + ((p.publicar || {}).horario ? ' às ' + p.publicar.horario : ''),
        resp: '', data: data, feita: pc.status === 'publicado' ? { em: pc.em, por: pc.por || '' } : null });
    });
  });
  return out;
}
function calMarcaManual(chave, feito){
  var m = /^c_([^_]+)_([^_]+)$/.exec(String(chave)); if(!m) return;
  var cal = CAL.c[m[1]], p = cal && (cal.posts || {})[m[2]]; if(!p) return;
  var val = feito ? { status: 'publicado', manual: true, em: new Date().toISOString(), por: EMAIL || '' } : null;
  p.publicacao = val;
  (val ? calUpd('calendarios/' + m[1] + '/posts/' + m[2], { publicacao: val }) : calUpd('calendarios/' + m[1] + '/posts/' + m[2], { publicacao: null }))
    .then(function(){ if(feito) toast('Post marcado como publicado', 'ok'); render(); }, function(e){ toast(e.message, 'err'); });
}
/* legenda do post (menos stories): o cliente vê junto com o post na aprovação.
   Mudou a legenda de um post aprovado (com confirmação) ou com edição pedida: volta para aprovação. */
function calSalvaLegenda(calId, pid){
  var cal = CAL.c[calId], p = cal && (cal.posts || {})[pid]; if(!p) return;
  var t = $('k_leg_' + pid), v = String((t && t.value) || '').trim().slice(0, 2200);
  if(v === (p.legenda || '')) return toast('A legenda não mudou');
  var mud = { legenda: v, atualizadoEm: new Date().toISOString(), atualizadoPor: EMAIL || '' };
  if(p.status === 'aprovado'){
    if(!confirm('Este post já foi aprovado pelo cliente. Mudar a legenda devolve o post para aprovação. Continuar?')) return;
    mud.status = 'pendente'; mud.comentario = '';
  }else if(p.status === 'ajuste'){ mud.status = 'pendente'; mud.comentario = ''; }
  var voltou = !!mud.status;
  Object.assign(p, mud);
  calUpd('calendarios/' + calId + '/posts/' + pid, mud).then(function(){
    toast(voltou ? 'Legenda salva. O post voltou para aprovação.' : 'Legenda salva', 'ok'); mCalDia(calId, p.data); render();
  }, function(e){ toast((e && e.message) || 'Falhou ao salvar', 'err'); });
}
/* etiqueta interna do post: aparece no calendário ao lado da miniatura. Não vai para a página do
   cliente (api/calendario.js só manda os campos públicos) e não mexe na aprovação. */
function calSalvaEtiqueta(calId, pid){
  var cal = CAL.c[calId], p = cal && (cal.posts || {})[pid]; if(!p) return;
  var t = $('k_et_' + pid), v = String((t && t.value) || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if(v === (p.etiqueta || '')) return toast('A etiqueta não mudou');
  if(v) p.etiqueta = v; else delete p.etiqueta;
  calUpd('calendarios/' + calId + '/posts/' + pid, { etiqueta: v || null }).then(function(){
    toast(v ? 'Etiqueta salva' : 'Etiqueta removida', 'ok'); mCalDia(calId, p.data); render();
  }, function(e){ toast((e && e.message) || 'Falhou ao salvar', 'err'); });
}
/* ---------- mover o post para outro dia ----------
   Para toda a equipe com acesso ao calendário. O post leva legenda, etiqueta, aprovação e
   agendamento. Post publicado (ou publicando) não muda de dia. Se o dia escolhido já tem post:
   manter os dois, trocar de lugar ou substituir (exclui o post que estava lá).
   Post agendado: o novo dia e horário têm que estar no futuro (senão seria publicado na hora)
   e o grupo da social media recebe "Post reagendado". Cada mudança fica em posts/{id}/movimentos. */
function calPodeMover(p){ var st = (p.publicacao || {}).status; return st !== 'publicado' && st !== 'publicando'; }
function calAgendado(p){ return (p.publicar || {}).modo === 'auto'; }
function calQuando(data, hor){ return new Date(data + 'T' + hor + ':00-03:00'); }
function calPostResumo(p){
  var st = CAL_ST[p.status || 'pendente'] || CAL_ST.pendente;
  return '<div class="flx" style="gap:10px;align-items:center;flex-wrap:nowrap;margin:6px 0"><div class="cal-t" style="width:56px;flex-shrink:0;display:block">' + calMiniatura(p) + '</div>' +
    '<div style="min-width:0"><div><b>' + CAL_TIPOS[p.tipo].n + '</b> <span class="pill ' + st.pill + '">' + st.n + '</span></div>' +
    '<div class="sub" style="margin:2px 0 0">' + dLabel(p.data) + (calAgendado(p) ? ' · agendado às ' + esc(p.publicar.horario || '') : '') +
      ((p.publicacao || {}).status === 'publicado' ? ' · já publicado' : '') + (p.etiqueta ? ' · ' + esc(p.etiqueta) : '') + '</div></div></div>';
}
function mCalMover(calId, pid){
  var cal = CAL.c[calId], p = cal && (cal.posts || {})[pid]; if(!p) return;
  if(!calPodeMover(p)) return toast('Post já publicado não muda de dia', 'err');
  var ag = calAgendado(p), hor = (p.publicar || {}).horario || '10:00';
  modal('Mover para outro dia',
    calPostResumo(p) +
    '<div class="fr mt12" style="grid-template-columns:' + (ag ? '1fr 1fr' : '1fr') + '"><div class="fg"><label class="fl">Novo dia</label><input type="date" class="fi" id="k_mv_d" min="' + cal.inicio + '" max="' + cal.fim + '" value="' + p.data + '"></div>' +
      (ag ? '<div class="fg"><label class="fl">Horário da publicação</label><input type="time" class="fi" id="k_mv_h" value="' + esc(hor) + '"></div>' : '') + '</div>' +
    '<div class="hint">Só dentro do período do calendário (' + dLabel(cal.inicio) + ' a ' + dLabel(cal.fim) + '). A legenda, a etiqueta' +
      (p.status === 'aprovado' ? ', a aprovação do cliente' : '') + (ag ? ' e o agendamento' : '') + ' vão junto.</div>',
    '<button class="btn" onclick="mCalDia(\'' + calId + '\',\'' + p.data + '\')">Voltar</button><button class="btn btn-p" onclick="calMoverConfere(\'' + calId + '\',\'' + pid + '\')">Mover</button>');
}
/* post agendado que, trocado de lugar, cairia num horário que já passou */
function calTrocaProblema(paraData, outros){
  var limite = new Date(Date.now() + 60000), ruim = outros.filter(function(x){ return calAgendado(x) && calQuando(paraData, x.publicar.horario || '00:00') <= limite; })[0];
  return ruim ? 'O ' + CAL_TIPOS[ruim.tipo].n.toLowerCase() + ' de ' + dLabel(ruim.data) + ' está agendado para ' + esc(ruim.publicar.horario) + ' e em ' + dLabel(paraData) + ' esse horário já passou (seria publicado na hora). Mude o horário dele antes.' : '';
}
function calMoverConfere(calId, pid){
  var cal = CAL.c[calId], p = cal && (cal.posts || {})[pid]; if(!p) return;
  var d = ($('k_mv_d') || {}).value || '', h = $('k_mv_h') ? $('k_mv_h').value : null, ag = calAgendado(p);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) return toast('Escolha o dia', 'err');
  if(d < cal.inicio || d > cal.fim) return toast('Escolha um dia dentro do período do calendário (' + dLabel(cal.inicio) + ' a ' + dLabel(cal.fim) + ')', 'err');
  if(ag && !/^\d{2}:\d{2}$/.test(String(h || ''))) return toast('Escolha o horário', 'err');
  if(d === p.data && (!ag || h === p.publicar.horario)) return toast('Escolha um dia diferente', 'err');
  if(ag && calQuando(d, h) <= new Date(Date.now() + 60000)) return toast('Esse dia e horário já passaram: o post seria publicado na hora. Escolha um horário que ainda não chegou.', 'err');
  var outros = d === p.data ? [] : calPosts(cal).filter(function(x){ return x.data === d && x.id !== pid; });
  if(!outros.length) return calMoverExecuta(calId, pid, d, h, 'mover', []);
  CAL.mover = { calId: calId, pid: pid, d: d, h: h, outros: outros.map(function(x){ return x.id; }) };
  var publicados = outros.filter(function(x){ return !calPodeMover(x); }).length, prob = publicados ? '' : calTrocaProblema(p.data, outros);
  var um = outros.length === 1, oDe = um ? 'o post de ' + dLabel(d) : 'os ' + outros.length + ' posts de ' + dLabel(d);
  function opcao(op, titulo, texto, bloqueio, perigo){
    return '<div class="cal-post" style="margin-bottom:8px' + (bloqueio ? ';opacity:.55' : '') + '"><div class="flx sp" style="gap:10px;flex-wrap:nowrap"><div style="min-width:0"><b>' + titulo + '</b><div class="sub" style="margin:2px 0 0">' + (bloqueio || texto) + '</div></div>' +
      '<button class="btn btn-s' + (perigo ? ' btn-d' : ' btn-p') + '"' + (bloqueio ? ' disabled' : ' onclick="calMoverOpcao(\'' + op + '\')"') + '>Escolher</button></div></div>';
  }
  modal('O dia ' + dLabel(d) + ' já tem post',
    '<div class="hint" style="margin-top:0">Você está movendo:</div>' + calPostResumo(p) +
    '<div class="hint mt12">Já está em ' + dLabel(d) + ':</div>' + outros.map(calPostResumo).join('') +
    '<div class="fl mt18">O que fazer?</div>' +
    opcao('manter', 'Manter ' + (um ? 'os dois' : 'todos') + ' no mesmo dia', 'Este post vai para ' + dLabel(d) + ' e ' + oDe + ' continua' + (um ? '' : 'm') + ' lá.') +
    opcao('troca', 'Trocar de lugar', 'Este post vai para ' + dLabel(d) + ' e ' + oDe + ' vem para ' + dLabel(p.data) + '.',
      publicados ? 'Não dá para trocar: post já publicado não muda de dia.' : prob) +
    opcao('substituir', 'Substituir (excluir ' + (um ? 'o post' : 'os posts') + ' de ' + dLabel(d) + ')', 'Exclui ' + oDe + ' (o material é apagado e o cliente deixa de ver) e coloca este no lugar.',
      publicados ? 'Não dá para excluir: post já publicado fica no calendário como registro.' : '', true),
    '<button class="btn" onclick="mCalMover(\'' + calId + '\',\'' + pid + '\')">Voltar</button>');
}
function calMoverOpcao(op){
  var m = CAL.mover; if(!m) return;
  if(op === 'substituir' && !confirm('Excluir ' + (m.outros.length === 1 ? 'o post' : 'os ' + m.outros.length + ' posts') + ' de ' + dLabel(m.d) + ' e colocar este no lugar?\n\nO material excluído é apagado e não volta.')) return;
  CAL.mover = null;
  calMoverExecuta(m.calId, m.pid, m.d, m.h, op, op === 'manter' ? [] : m.outros);
}
function calMoverExecuta(calId, pid, d, h, op, outrosIds){
  var cal = CAL.c[calId], p = cal && (cal.posts || {})[pid]; if(!p) return;
  var de = p.data, hde = (p.publicar || {}).horario || '', agora = new Date().toISOString(), mud = {}, locais = [];
  var como = op === 'troca' ? 'troca' : (op === 'substituir' ? 'substituiu' : 'mover');
  function mov(post, para, novaHora){
    var b = 'posts/' + post.id + '/', k = uid(), reg = { de: post.data, para: para, por: EMAIL || '', em: agora, como: como };
    mud[b + 'data'] = para;
    mud[b + 'movimentos/' + k] = reg;
    var limpaErro = calAgendado(post) && (post.publicacao || {}).status === 'erro';
    if(calAgendado(post)){
      if(novaHora) mud[b + 'publicar/horario'] = novaHora;
      mud[b + 'publicar/avisoSemAprovacao'] = null;   /* aviso de "cliente não aprovou" vale de novo no novo dia */
      if(limpaErro) mud[b + 'publicacao'] = null;     /* reagendado: tenta de novo no novo dia */
    }
    locais.push(function(){
      post.data = para; (post.movimentos = post.movimentos || {})[k] = reg;
      if(calAgendado(post)){ if(novaHora) post.publicar.horario = novaHora; delete post.publicar.avisoSemAprovacao; if(limpaErro) post.publicacao = null; }
    });
  }
  mov(p, d, h);
  var trocados = [], excluidos = [];
  (outrosIds || []).forEach(function(id){
    var o = cal.posts[id]; if(!o || !calPodeMover(o)) return;
    if(op === 'troca'){ trocados.push({ post: o, hde: (o.publicar || {}).horario || '' }); mov(o, de); }
    else if(op === 'substituir'){ mud['posts/' + id] = null; excluidos.push(o); }
  });
  calUpd('calendarios/' + calId, mud).then(function(){
    locais.forEach(function(f){ f(); });
    excluidos.forEach(function(o){ calApagaArquivos(o.midias); delete cal.posts[o.id]; });
    if(calAgendado(p)) calAvisaAgendado(calId, pid, { data: de, horario: hde });
    trocados.forEach(function(t){ if(calAgendado(t.post)) calAvisaAgendado(calId, t.post.id, { data: d, horario: t.hde }); });
    toast(op === 'troca' ? 'Posts trocados de lugar' : (op === 'substituir' ? 'Post movido para ' + dLabel(d) + ' (o anterior foi excluído)' : 'Post movido para ' + dLabel(d)), 'ok');
    mCalDia(calId, d); render();
  }, function(e){ toast((e && e.message) || 'Falhou ao mover', 'err'); });
}
function calExcluirPost(calId, pid){
  var cal = CAL.c[calId], p = (cal.posts || {})[pid];
  if(!p) return;
  if(!confirm('Excluir este post de ' + dLabel(p.data) + '?\n\nO material é apagado e o cliente deixa de ver.')) return;
  var data = p.data;
  calApagaArquivos(p.midias);
  delete cal.posts[pid];
  del('calendarios/' + calId + '/posts/' + pid);
  mCalDia(calId, data); render();
  toast('Post excluído');
}

/* ---------- finalizar e compartilhar ---------- */
function calFinaliza(id){
  var cal = CAL.c[id];
  var n = calConta(cal);
  if(!n.total) return toast('Adicione pelo menos um post antes de finalizar', 'err');
  if(!confirm('Finalizar o calendário de ' + calNomeCliente(cal) + ' com ' + n.total + ' post(s)?\n\nO link fica pronto para mandar ao cliente. Você ainda pode adicionar ou trocar posts depois.')) return;
  cal.status = 'enviado';
  cal.enviadoEm = new Date().toISOString();
  calUpd('calendarios/' + id, { status: 'enviado', enviadoEm: cal.enviadoEm });
  render();
  calCopiaLink(id);
}
function calCopiaLink(id){
  var u = calLink(CAL.c[id]);
  function mostra(){
    modal('Link para o cliente',
      '<input class="fi mono" style="font-size:12px" readonly value="' + esc(u) + '" onclick="this.select()" id="k_link">' +
      '<div class="hint">Selecione e copie (Ctrl+C). Quem tiver este link vê só este calendário.</div>',
      '<button class="btn btn-p" onclick="fecha()">Pronto</button>');
    setTimeout(function(){ var e = $('k_link'); if(e) e.select(); }, 60);
  }
  if(navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(u).then(function(){ toast('Link copiado. É só colar para o cliente.', 'ok'); }, mostra);
  else mostra();
}
function calWhats(id){
  var cal = CAL.c[id];
  var txt = 'Olá! Segue o calendário de postagens de ' + dLabel(cal.inicio) + ' a ' + dLabel(cal.fim) +
    ' para sua aprovação. Clique em cada dia para ver o post e aprovar ou pedir ajuste:\n' + calLink(cal);
  window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
}
function calExcluir(id){
  var cal = CAL.c[id];
  if(!confirm('Excluir o calendário de ' + calNomeCliente(cal) + ' (' + dLabel(cal.inicio) + ' a ' + dLabel(cal.fim) + ')?\n\nTodos os posts e arquivos são apagados e o link do cliente para de funcionar.')) return;
  var todas = [];
  calPosts(cal).forEach(function(p){ todas = todas.concat(p.midias || []); });
  calApagaArquivos(todas);
  delete CAL.c[id];
  del('calendarios/' + id);
  CAL.sel = '';
  render();
  toast('Calendário excluído');
}

/* ---------- registro no menu: Operacional › Calendário de postagens ---------- */
(function(){
  var m = MODULOS.filter(function(x){ return x.id === 'mid'; })[0];
  if(m) m.telas.push({ v:'cal', n:'Calendário de postagens', f:function(){ return vCal(); }, badge:function(){ return calBadge(); } });
})();
