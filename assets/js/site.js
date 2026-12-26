/* ============================================================================
   AMMA CREATIVE — o pouco JavaScript que o site precisa

   É pouco de propósito. O menu de ecrã inteiro é `popover` nativo, os cartões
   adaptam-se com container queries, e a prateleira de categorias é uma zona que
   rola com `scroll-snap` e marcadores nativos. Nada disso está aqui, porque nada
   disso precisa de JavaScript.

   Houve aqui mais duas funcionalidades de CSS — as animações de entrada com
   `animation-timeline: view()` e as transições entre páginas com
   `@view-transition`. Foram retiradas por parecerem deixar as fotografias dos
   artigos sem serem pintadas; o sintoma era, na verdade, do separador de
   browser onde a verificação corria, que estava oculto. O relato completo está
   no `estilo.css`, na secção MOVIMENTO.

   O que ficou:
     1. o logótipo que encolhe no scroll
     2. recuo do menu, para browsers sem Popover API
     3. filtros do catálogo
     4. galeria e lupa da ficha de produto

   O consentimento do mapa e o aviso de cookies saíram em Outubro de 2026, com o
   mapa: sem nada de terceiros, não há nada para autorizar.

   Sem dependências. Tudo degrada: sem JavaScript o site lê-se e navega-se
   inteiro — os filtros desaparecem e o menu é um link para o catálogo.
   ========================================================================== */
/* As visitas do site: a página e de onde se veio, sem cookies nem nada guardado no browser. Recarregar ou voltar atrás não é outra visita. */
try { if (!navigator.webdriver) navigator.sendBeacon('/visita', JSON.stringify({ c: location.pathname, o: /^(reload|back_forward)$/.test((performance.getEntriesByType('navigation')[0] || {}).type) ? location.hostname : document.referrer ? new URL(document.referrer).hostname : '' })); } catch (e) { /* contar nunca estraga a página */ }

(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ------------------------------------------- 1. o logótipo encolhe no scroll */
  (function () {
    var topo = $('#topo');
    if (!topo) return;

    /* O limite de descida é DIFERENTE do de subida — 40 px contra 10. Sem essa
       folga, uma página parada exactamente na fronteira fica a alternar entre os
       dois estados a cada pixel de scroll, e o logótipo tremia. */
    var DESCER = 40, SUBIR = 10;
    var desceu = false, agendado = false;

    function ver() {
      agendado = false;
      var y = window.scrollY || document.documentElement.scrollTop;
      if (!desceu && y > DESCER) { desceu = true; topo.classList.add('topo--desceu'); }
      else if (desceu && y < SUBIR) { desceu = false; topo.classList.remove('topo--desceu'); }
    }
    /* Uma leitura por frame, e não uma por evento de scroll: o scroll dispara
       dezenas de vezes por frame e ler `scrollY` força o browser a recalcular a
       disposição da página. */
    window.addEventListener('scroll', function () {
      if (!agendado) { agendado = true; requestAnimationFrame(ver); }
    }, { passive: true });
    ver();
  })();

  /* ----------------------------- 2. recuo do menu, sem Popover API disponível */
  (function () {
    var menu = $('#menu');
    if (!menu) return;
    /* Onde o `popover` existe, o browser faz tudo — abrir, fechar com Escape,
       prender o foco — e este bloco não faz nada. */
    if (HTMLElement.prototype.hasOwnProperty('popover')) return;

    var abrir = $('#abrir-menu');
    var fechar = $$('[popovertargetaction="hide"]', menu);
    var ultimoFoco = null;

    function mostrar() {
      ultimoFoco = document.activeElement;
      if (menu.showModal) menu.showModal(); else menu.setAttribute('open', '');
      var a = $('a', menu); if (a) a.focus();
    }
    function esconder() {
      if (menu.close) menu.close(); else menu.removeAttribute('open');
      if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
    }
    if (abrir) abrir.addEventListener('click', mostrar);
    fechar.forEach(function (b) { b.addEventListener('click', esconder); });
    /* Seguir uma ligação do menu tem de o fechar: numa transição entre páginas o
       diálogo podia ficar aberto por cima da página nova. */
    $$('a', menu).forEach(function (a) { a.addEventListener('click', esconder); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.hasAttribute('open')) esconder();
    });
  })();

  /* ------------------------------------------------ 3. filtros do catálogo */
  (function () {
    var forma = $('#filtros'), grelha = $('#grelha');
    if (!forma || !grelha) return;

    var cartoes = $$('.prod', grelha);
    var vazio = $('#vazio');
    var contagem = $('#contagem');
    var rotulo = $('#rotulo');
    var totalInicial = rotulo ? rotulo.textContent : '';
    var limpar = $('#limpar');
    var estado = { categoria: '', ocasiao: '' };

    function aplicar() {
      var n = 0;
      cartoes.forEach(function (c) {
        var okCat = !estado.categoria || c.dataset.categoria === estado.categoria;
        var ocas = (c.dataset.ocasioes || '').split(' ');
        var okOca = !estado.ocasiao || ocas.indexOf(estado.ocasiao) !== -1;
        var mostra = okCat && okOca;
        /* `hidden` e não `style.display`: o CSS tem
           `[hidden] { display: none !important }` à cabeça, precisamente porque
           uma classe com `display` ganha ao atributo e os filtros ficariam a
           esconder cartões que continuavam à vista. */
        c.hidden = !mostra;
        if (mostra) n++;
      });
      if (vazio) vazio.hidden = n > 0;
      grelha.hidden = n === 0;
      if (contagem) contagem.innerHTML = '<b>' + n + '</b> ' + (n === 1 ? 'artigo' : 'artigos');

      /* O SOBRETÍTULO DIZ ONDE A PESSOA ESTÁ. Isto não é enfeite: as páginas de
         categoria foram removidas e agora quem escolhe «Boxes» na página inicial
         aterra aqui, em /catalogo/?categoria=boxes. Sem isto lia «18 artigos» em
         cima, «Catálogo» como título, e «7 artigos» a seguir — dois números a
         contradizerem-se e nenhuma pista de qual era a categoria escolhida.
         Filtrado mostra o nome da categoria; sem filtro, o total. */
      if (rotulo) {
        var pastilha = estado.categoria
          ? $('[data-filtro="categoria"][data-valor="' + estado.categoria + '"]', forma)
          : null;
        rotulo.textContent = (pastilha && pastilha.dataset.nome) || totalInicial;
      }
      if (limpar) limpar.hidden = !estado.categoria && !estado.ocasiao;

      /* PASTILHAS QUE NÃO LEVAM A NADA FICAM DESACTIVADAS, e não escondidas.
         Esconder faz a fila reorganizar-se a cada toque e a pessoa perde a
         referência de onde estava a ler; desactivar deixa a fila quieta e diz
         «aqui não há nada» sem obrigar a tentar.

         Nos DOIS eixos, e não só nas ocasiões: se só as ocasiões se
         desactivassem, escolher uma ocasião e depois uma categoria continuava a
         dar página vazia — que é justamente o que isto evita.

         Duas pastilhas nunca se desactivam: a «Todas» e a que está escolhida. Se
         a escolhida se desactivasse quando a outra escolha a esvazia, a pessoa
         ficava presa sem poder desfazer o que fez. */
      marcarInuteis();

      /* O endereço acompanha o filtro, para se poder partilhar ou recarregar sem
         perder a escolha. `replaceState` e não `pushState`: cada toque num filtro
         não é um passo do histórico que o botão «voltar» tenha de desfazer. */
      var q = new URLSearchParams();
      if (estado.categoria) q.set('categoria', estado.categoria);
      if (estado.ocasiao) q.set('ocasiao', estado.ocasiao);
      var s = q.toString();
      history.replaceState(null, '', s ? '?' + s : location.pathname);
    }

    /* Quantos artigos sobram com esta combinação. Conta sobre os cartões, que já
       trazem a categoria e as ocasiões nos data-, e não sobre uma cópia dos dados
       em JavaScript — assim não há duas verdades para manter de acordo. */
    function contarCom(cat, oca) {
      var n = 0;
      cartoes.forEach(function (c) {
        var okCat = !cat || c.dataset.categoria === cat;
        var okOca = !oca || (c.dataset.ocasioes || '').split(' ').indexOf(oca) !== -1;
        if (okCat && okOca) n++;
      });
      return n;
    }

    function marcarInuteis() {
      $$('[data-filtro="ocasiao"]', forma).forEach(function (b) {
        var v = b.dataset.valor;
        b.disabled = !!v && v !== estado.ocasiao && contarCom(estado.categoria, v) === 0;
      });
      $$('[data-filtro="categoria"]', forma).forEach(function (b) {
        var v = b.dataset.valor;
        var n = contarCom(v, estado.ocasiao);
        /* O número ao lado do nome passa a ser o que a escolha actual permite. Um
           número fixo ao lado de uma pastilha que pode estar desactivada é um
           número a mentir. */
        var span = b.querySelector('.ficha__n');
        if (span) span.textContent = n;
        b.disabled = !!v && v !== estado.categoria && n === 0;
      });
    }

    function marcar(tipo) {
      $$('[data-filtro="' + tipo + '"]', forma).forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.valor === estado[tipo]));
      });
    }

    $$('.ficha[data-filtro]', forma).forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.dataset.filtro;
        /* Tocar no filtro que já está escolhido desliga-o. Poupa uma ida ao
           «Todas» e é o que as pessoas tentam fazer. */
        estado[t] = (estado[t] === b.dataset.valor) ? '' : b.dataset.valor;
        marcar(t);
        aplicar();
      });
    });

    if (limpar) limpar.addEventListener('click', function () {
      estado.categoria = ''; estado.ocasiao = '';
      marcar('categoria'); marcar('ocasiao'); aplicar();
    });

    /* Estado inicial vindo do endereço: uma ligação de fora pode já trazer
       ?categoria=aco, e o catálogo abre filtrado. */
    var q = new URLSearchParams(location.search);
    ['categoria', 'ocasiao'].forEach(function (t) {
      var v = q.get(t);
      if (v && $$('[data-filtro="' + t + '"][data-valor="' + v + '"]', forma).length) {
        estado[t] = v; marcar(t);
      }
    });
    if (estado.categoria || estado.ocasiao) aplicar();
    else {
      if (limpar) limpar.hidden = true;
      /* Sem filtros nada fica desactivado — mas corre-se de qualquer maneira,
         para o estado das pastilhas ser sempre o que o código diz e não o que o
         HTML trouxe. Se um dia existir uma ocasião sem artigos, aparece
         desactivada logo à entrada em vez de só depois do primeiro toque. */
      marcarInuteis();
    }
  })();

  /* --------------------------------------------- 4. galeria e lupa do produto */
  (function () {
    var dados = $('#fotos-json');
    if (!dados) return;
    var fotos;
    try { fotos = JSON.parse(dados.textContent); } catch (e) { return; }
    if (!fotos.length) return;

    var principal = $('#foto');
    var tiras = $$('.tira');
    var i = 0;

    function ir(n) {
      i = (n + fotos.length) % fotos.length;
      if (principal) { principal.src = fotos[i].src; principal.srcset = fotos[i].srcset; }
      tiras.forEach(function (t, k) { t.setAttribute('aria-current', String(k === i)); });
      var lupaImg = $('#lupa-img');
      if (lupaImg && lupaImg.src) { lupaImg.src = fotos[i].src; lupaImg.srcset = fotos[i].srcset; }
      var conta = $('#lupa-n'); if (conta) conta.textContent = String(i + 1);
    }

    tiras.forEach(function (t) {
      t.addEventListener('click', function () { ir(parseInt(t.dataset.i, 10)); });
    });

    var lupa = $('#lupa');
    var abrir = $('#abrir-lupa');
    if (lupa && abrir) {
      abrir.addEventListener('click', function () {
        var img = $('#lupa-img');
        img.src = fotos[i].src; img.srcset = fotos[i].srcset;
        img.alt = principal ? principal.alt : '';
        var conta = $('#lupa-n'); if (conta) conta.textContent = String(i + 1);
        if (lupa.showModal) lupa.showModal();
      });
      var x = $('#lupa-x'); if (x) x.addEventListener('click', function () { lupa.close(); });
      $$('.lupa__nav', lupa).forEach(function (b) {
        b.addEventListener('click', function () { ir(i + parseInt(b.dataset.passo, 10)); });
      });
      /* Clicar fora da fotografia fecha — é o que se espera de uma lupa, e o
         <dialog> não o faz sozinho. */
      lupa.addEventListener('click', function (e) {
        if (e.target === lupa || e.target.classList.contains('lupa__corpo')) lupa.close();
      });
      document.addEventListener('keydown', function (e) {
        if (!lupa.open) return;
        if (e.key === 'ArrowRight') ir(i + 1);
        if (e.key === 'ArrowLeft') ir(i - 1);
      });
    }
  })();

})();

/* ——— assinatura-r-digital 1.3.1: vem de ~/Websites/_ferramentas/assinatura-r-digital; atualiza-se com o instalar.mjs de lá ——— */
/* No iPhone, por trás da barra do Safari via-se a cor da página, e a faixa parecia cortada. O Safari pinta essa zona com a cor do que estiver fixo no
   fundo do ecrã, mas não a lê enquanto a página ressalta no fim: por isso a cor entra mal o rodapé lá chega, numa tira de 12 px, e já está certa quando
   a faixa aparece. Por baixo da faixa vai mais um bocado da mesma cor, que só se vê no ressalto. Noutros programas do iPhone, sem essa zona, a tira só
   entra quando a faixa a tapa. O fundo da página não se muda, porque o Safari usa-o também na faixa da hora. Num rodapé em cartão não faz nada.
   Em todos os aparelhos, o <html> tem a classe assinatura-rd-rodape enquanto o rodapé está no ecrã, e assinatura-rd-vista enquanto está a faixa: com a
   primeira sai a barra de compra, com a segunda desviam-se os botões. O ponto e vírgula do princípio separa-o do que o site tiver antes. */
;(function () {
  var html = document.documentElement, faixa = document.querySelector('.assinatura-rd'), rodape, cedo, tira, cauda, fechada = false, posta = false, pressa = 0, toques, dedo, onde = 0, quando = 0, impulso = 0, largou = 0, calma;
  if (!faixa || !window.IntersectionObserver) return;
  rodape = faixa.closest('footer') || faixa;
  function diz(quem, classe) { new IntersectionObserver(function (es) { html.classList.toggle(classe, es[es.length - 1].isIntersecting); }).observe(quem); }
  diz(rodape, 'assinatura-rd-rodape'); diz(faixa, 'assinatura-rd-vista');
  if (!window.CSS || !CSS.supports('-webkit-touch-callout', 'none')) return;
  cedo = /iPhone.+Version\/(2[6-9]|[3-9]\d)\./.test(navigator.userAgent); // o Safari com a barra por cima da página: desde o iOS 26
  // a cor da faixa tal como se vê: o véu dela por cima do que tiver atrás
  function cor() {
    var soma = [0, 0, 0], falta = 1, e, c, n, k, i;
    for (e = faixa; falta > .001; e = e && e.parentElement) {
      c = e ? getComputedStyle(e).backgroundColor : 'rgb(255, 255, 255)';
      n = (c.match(/[\d.]+(?:e-?\d+)?/g) || []).map(Number); k = /^rgb/.test(c) ? 1 : /^color\(srgb /.test(c) ? 255 : 0;
      if (!k || n.length < 3) return '';
      if (n.length < 4) n[3] = 1;
      for (i = 0; i < 3; i++) soma[i] += n[i] * k * n[3] * falta;
      falta *= 1 - n[3];
    }
    return 'rgb(' + soma.map(Math.round).join(', ') + ')';
  }
  // entra na página e sai dela (display), e não só da vista: o Safari só torna a ler quando uma peça fixa entra ou sai
  function por(c) { tira.style.backgroundColor = c; tira.style.display = c ? 'block' : 'none'; }
  function ver() {
    // a faixa tem de fechar a página, de lado a lado. No Safari a tira entra já com 48 px de rodapé: com menos, via-se por baixo dos cantos redondos
    var f = faixa.getBoundingClientRect(), chao = rodape.getBoundingClientRect().top, c,
      fecha = f.bottom + scrollY >= html.scrollHeight - 1 && f.width >= html.clientWidth - 1,
      quer = fecha && (posta && pressa > 0 || (cedo ? chao - pressa * 120 : f.top) <= innerHeight - (cedo ? 48 : 12) + .5); // depois de entrar, fica enquanto a página descer: há notícias mal medidas, e a cor piscava
    if (fecha === fechada && quer === posta) return;
    c = fecha ? cor() : '';
    cauda.style.color = c; cauda.style.display = c ? 'block' : 'none'; // a cauda está sempre posta: a meio de um impulso, o Safari já não a mostrava a tempo
    if (quer !== posta) {
      html.classList.toggle('assinatura-rd-rodape', quer || chao < innerHeight); // já, e não quando o observador avisar: a barra de compra tem de largar o sítio antes de o Safari ler
      por(quer ? c : '');
    }
    fechada = fecha; posta = quer;
  }
  function peca(nome) { var e = document.createElement('i'); e.className = 'assinatura-rd__' + nome; e.setAttribute('aria-hidden', 'true'); return faixa.appendChild(e); }
  tira = peca('tira'); cauda = peca('cauda'); por(''); cauda.style.display = 'none';
  new IntersectionObserver(ver, { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] }).observe(rodape);
  addEventListener('resize', ver);
  // Enquanto encolhe a barra dele, o Safari só diz por onde vai a página de 100 em 100 ms. Num rodapé curto, com um impulso forte, a primeira notícia já
  // vinha do ressalto, tarde demais para ele ler. Por isso conta-se com a pressa do dedo, em px por ms: se o rodapé lá chega antes da notícia seguinte,
  // a cor entra já. Se afinal a página parar antes, sai. Logo depois de levantar o dedo vale a pressa dele: as primeiras notícias ainda vêm atrasadas
  function corre(v) { pressa = Math.max(0, Math.min(v, 12)); ver(); clearTimeout(calma); calma = setTimeout(function () { pressa = 0; if (!toques) dedo = false; ver(); }, 200); }
  addEventListener('scroll', function () {
    var t = performance.now(), v = (scrollY - onde) / Math.max(16, Math.min(t - quando, 100));
    onde = scrollY; quando = t;
    if (dedo && v) corre(t - largou < 200 ? Math.max(v, impulso) : v); else ver();
  }, { passive: true });
  if (cedo) ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (nome, i) {
    addEventListener(nome, function (e) {
      var a;
      if (i < 1) { toques = []; dedo = true; impulso = 0; }
      if (i < 2) { toques = (toques || []).concat([[e.timeStamp, e.touches[0].screenY]]).slice(-4); return; }
      a = toques; toques = null; largou = performance.now();
      if (i < 3 && a && a[1]) impulso = (a[0][1] - a[a.length - 1][1]) / Math.max(16, e.timeStamp - a[0][0]);
      dedo = impulso > .3; // um toque num link não é impulso: o salto que se segue é da própria página
      if (dedo) corre(impulso);
    }, { passive: true });
  });
  // acabou de sair o que estava fixo por cima (a barra de compra, o aviso dos cookies): a tira torna a entrar, para o Safari a ler
  addEventListener('transitionend', function (e) {
    if (posta && e.target.nodeType === 1 && getComputedStyle(e.target).position === 'fixed') { por(''); tira.getBoundingClientRect(); por(cor()); }
  });
})();
/* ——— fim da assinatura-r-digital ——— */
