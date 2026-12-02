/* ============================================================
   2STEP · TEMA CLARO / ESCURO
   O escuro é o padrão. A escolha fica neste navegador (localStorage
   "tema") e é aplicada no <head> do index.html antes de desenhar a
   página. As cores do tema claro estão no CSS (html[data-tema=claro]).
   ============================================================ */
function temaAtual(){ return document.documentElement.getAttribute('data-tema') === 'claro' ? 'claro' : 'escuro'; }
function temaRotulos(){
  var claro = temaAtual() === 'claro';
  var b = document.getElementById('btTema'); if(b) b.textContent = claro ? '☾ Escuro' : '☀ Claro';
  var m = document.getElementById('btTemaM'); if(m){ m.textContent = claro ? '☾' : '☀'; m.setAttribute('aria-label', claro ? 'Usar tema escuro' : 'Usar tema claro'); }
}
function temaTroca(){
  var novo = temaAtual() === 'claro' ? 'escuro' : 'claro';
  if(novo === 'claro') document.documentElement.setAttribute('data-tema', 'claro'); else document.documentElement.removeAttribute('data-tema');
  try{ localStorage.setItem('tema', novo); }catch(e){}
  temaRotulos();
}
temaRotulos();
