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

/* ——— assinatura-r-digital 1.5.0: vem de ~/Websites/_ferramentas/assinatura-r-digital; atualiza-se com o instalar.mjs de lá ——— */
/* No iPhone, por trás da barra do Safari vê-se a página até ao fundo do ecrã; por baixo do fim dela, só a cor de fundo da página: a faixa parecia cortada.
   Ao chegar devagar, o fundo da página passa a ser o da faixa, e a cor de sempre fica por cima dele, numa imagem lisa: à vista não muda nada, e por baixo
   da faixa a cor segue. Mas o Safari mostra o fundo em tudo o que ainda não pintou, e mudá-lo obriga-o a pintar tudo: num impulso, o ecrã ficava escuro 0,1 s.
   Por isso, num impulso até ao fim, e com a página parada nele, a cor vem de uma tira fixa de 12 px, que o Safari estica até ao fundo do ecrã.
   Nos outros programas do iPhone, e com ele deitado, em que os lados também mostram o fundo, há só a tira, que entra quando a faixa a tapa. Por baixo da
   faixa vai mais um bocado da mesma cor, que só se vê no ressalto. Num rodapé em cartão não faz nada.
   Em todos os aparelhos, o <html> tem a classe assinatura-rd-rodape enquanto o rodapé está no ecrã, e assinatura-rd-vista enquanto está a faixa: com a
   primeira sai a barra de compra, com a segunda desviam-se os botões. O ponto e vírgula do princípio separa-o do que o site tiver antes. */
;(function () {
  var html = document.documentElement, body = document.body, faixa = document.querySelector('.assinatura-rd'), rodape, safari, tira, cauda, cimo, pagina = '', escrito, fechada = false, posta = false, dentro = false,
    suja = false, olhou = -1e3, prazo = 0, vez, desce = false, calmo = true, pressa = 0, sobe = 0, toques, andou, dedo, passos = [[0, 0]], seguidas = 0, impulso = 0, partida = 0, tocou = 0, entrada = 0, vem, calma,
    capa, menu, corDoMenu, atento, quadro, espera;
  if (!faixa || !window.IntersectionObserver) return;
  rodape = faixa.closest('footer') || faixa;
  function diz(quem, classe) { new IntersectionObserver(function (es) { html.classList.toggle(classe, es[es.length - 1].isIntersecting); }).observe(quem); }
  diz(faixa, 'assinatura-rd-vista');
  if (!window.CSS || !CSS.supports('-webkit-touch-callout', 'none')) return diz(rodape, 'assinatura-rd-rodape'); // no iPhone é o ver() que a põe
  safari = /iPhone.+Version\/(2[6-9]|[3-9]\d)\./.test(navigator.userAgent); // o Safari com a barra por cima da página: desde o iOS 26
  // a cor de um elemento tal como se vê: o véu dele por cima do que tiver atrás
  function cor(e) {
    var soma = [0, 0, 0], falta = 1, c, n, k, i;
    for (; falta > .001; e = e && e.parentElement) {
      c = e === body && pagina || (e ? getComputedStyle(e).backgroundColor : 'rgb(255, 255, 255)');
      n = (c.match(/[\d.]+(?:e-?\d+)?/g) || []).map(Number); k = /^rgb/.test(c) ? 1 : /^color\(srgb /.test(c) ? 255 : 0;
      if (!k || n.length < 3) return '';
      if (n.length < 4) n[3] = 1;
      for (i = 0; i < 3; i++) soma[i] += n[i] * k * n[3] * falta;
      falta *= 1 - n[3];
    }
    return 'rgb(' + soma.map(Math.round).join(', ') + ')';
  }
  // o que está preso a uma altura do ecrã, de lado a lado: é a meio dela que o Safari lê
  function largo(e) { return e.offsetWidth >= innerWidth * .9; }
  function preso(e) { return largo(e) && /fixed|sticky/.test(getComputedStyle(e).position); }
  function presoEm(y) { for (var e = document.elementFromPoint(innerWidth / 2, y); e; e = e.parentElement) if (e !== tira && preso(e)) return e; }
  // A faixa da hora é ele que a pinta, com a cor do que estiver preso no cimo. Mas se essa cor for meio transparente, ou se houver desfoque, entra nela a do
  // fundo da página: enquanto essa for a da faixa, uma peça que não se vê, por cima do cabeçalho, dá-lhe a cor que lá estava. Por baixo de um menu aberto, não.
  // Num cabeçalho sem cor nenhuma ele não a pinta (vê-se a página a passar), e a peça não entra
  function doCimo() {
    var e = document.elementFromPoint(innerWidth / 2, 4), z = 'auto', turva, c, s;
    if (!presoEm(4)) e = [].find.call(document.querySelectorAll('header'), function (h) { var r = h.getBoundingClientRect(); return preso(h) && r.top < 4 && r.bottom > 4; }); // não se deixa tocar
    for (;; e = e.parentElement) {
      if (!e || e === body) return;
      s = getComputedStyle(e);
      if ((s.backdropFilter || s.webkitBackdropFilter || 'none') !== 'none') turva = true;
      else if (!c && largo(e) && !/, 0\)$/.test(s.backgroundColor)) c = e;
      if ((turva || c) && preso(e)) break;
    }
    if (!turva && /^rgb\(/.test(getComputedStyle(c).backgroundColor)) return;
    cimo.style.backgroundColor = cor(turva ? body : c);
    for (; e; e = e.parentElement) if ((s = getComputedStyle(e).zIndex) !== 'auto') z = s;
    cimo.style.zIndex = z; cimo.style.display = 'block';
  }
  // Por baixo do fim da página o Safari mostra a cor do <body> por cima da do <html>, e às imagens não liga: por isso a cor de sempre passa a imagem, no
  // <html>, que fica atrás de tudo
  function fundo(c) {
    var i = getComputedStyle(html).backgroundImage, d = c && cor(body), h = html.style, b = body.style;
    if (!c === !pagina || c && !d) return;
    cimo.style.display = 'none';
    if (c) { doCimo(); escrito = [h.backgroundColor, h.backgroundImage, b.backgroundColor]; }
    pagina = d;
    h.backgroundColor = c || escrito[0]; b.backgroundColor = c ? 'transparent' : escrito[2];
    h.backgroundImage = c ? (i === 'none' ? '' : i + ', ') + 'linear-gradient(' + d + ', ' + d + ')' : escrito[1];
  }
  // A tira entra na página e sai dela (display), e não só da vista: o Safari só torna a ler o que está fixo na borda de baixo quando uma peça fixa entra ou sai
  function por(c) {
    tira.style.display = 'none';
    if (!c) return;
    tira.getBoundingClientRect(); tira.style.backgroundColor = c; tira.style.display = 'block';
  }
  function presa() { return !!presoEm(innerHeight - 4); }
  // Uma barra de compra ou um aviso que saem a deslizar continuam a existir, e o Safari guardava a cor deles por trás da barra dele. Com o sítio livre, e fora
  // do ressalto (onde não lê), a tira entra um instante com a cor do que lá está a passar e sai: ele larga a cor, e torna a ver-se a página. Se ela for a
  // caminho do fim num impulso, espera: a tira vai entrar para ficar, e faz o mesmo
  function larga() {
    cancelAnimationFrame(vez); if (!posta) por(''); prazo = performance.now() + 2000;
    vez = requestAnimationFrame(function tenta() {
      if (!dentro || posta) return;
      if (presa() || pressa > 4 && entrada < 1 / 0 || scrollY > html.scrollHeight - innerHeight + .5) { if (performance.now() < prazo) vez = requestAnimationFrame(tenta); return; }
      por(cor([faixa, rodape].filter(function (e) { return e.getBoundingClientRect().top < innerHeight + 30; })[0] || body));
      vez = requestAnimationFrame(function () { if (posta) return; por(''); suja = presa(); if (suja) vez = requestAnimationFrame(tenta); });
    });
  }
  // De pé, no Safari, de onde vem a cor: 1 do fundo da página, 2 da tira, 0 de lado nenhum. Até 4 px por ms é o fundo, que só muda com o rodapé a entrar (ou
  // um pouco antes, se ele for baixo): o que aparece por pintar enquanto o Safari pinta tudo outra vez já é o rodapé, e não a página clara
  function sitio(falta, vista, ressalta) {
    var ja = posta ? 2 : pagina ? 1 : 0, livre = scrollY > 0 || !scrollY && (calmo || desce); // em cima, ao puxar a página para baixo, também se vê o fundo
    if (ressalta) return ja || 1; // aqui o Safari não lê a tira: não se troca nada
    if (calmo) return falta > 160 ? 0 : falta > 1 && livre ? 1 : 2;
    if (desce) return ja || (pressa > 4 ? performance.now() > entrada ? 2 : 0 : vista || falta < pressa * 150 + 130 ? 1 : 0);
    // a subir devagar, já é o fundo; num impulso, é a tira até o fim da página sair de trás da barra
    return !ja || falta > 160 ? 0 : livre && sobe < (posta ? .5 : 2) ? 1 : falta < 120 ? 2 : 0;
  }
  function ver() {
    var f = faixa.getBoundingClientRect(), topo = rodape.getBoundingClientRect().top, alto = html.scrollHeight, dePe = safari && innerHeight > innerWidth, t = performance.now(), tapada = f.top <= innerHeight - 11.5, c,
      fecha = f.bottom + scrollY >= alto - 1 && f.width >= html.clientWidth - 1, // a faixa tem de fechar a página, de lado a lado
      lugar = !fecha ? 0 : dePe ? sitio(f.bottom - innerHeight, topo - pressa * 40 < innerHeight, scrollY > alto - innerHeight + .5) : tapada ? 2 : 0, quer = lugar > 1,
      entra = dePe && quer || topo - pressa * 120 < innerHeight && (dentro || !dePe || pressa <= 4 || entrada === 1 / 0); // com a tira a caminho, é quando ela entrar
    if (safari && !suja && (entra !== dentro || t - olhou > 250)) { olhou = t; suja = presa(); }
    if (entra !== dentro) { // já, e não quando o observador avisar: a barra de compra tem de largar o sítio antes de o Safari ler
      html.classList.toggle('assinatura-rd-rodape', dentro = entra);
      if (suja && entra) larga();
    }
    c = fecha ? cor(faixa) : '';
    fundo(lugar === 1 ? c : '');
    if (fecha !== fechada || quer !== posta) { cauda.style.color = c; cauda.style.display = c ? 'block' : 'none'; } // a cauda está sempre posta: a meio de um impulso, o Safari já não a mostrava a tempo
    fechada = fecha;
    if (quer === posta) return;
    posta = quer; por(quer ? c : '');
    if (safari && !quer) { suja = presa(); if (suja && dentro) larga(); }
  }
  function peca(nome, onde) { var e = document.createElement('i'); e.className = 'assinatura-rd__' + nome; e.setAttribute('aria-hidden', 'true'); e.style.display = 'none'; return onde.appendChild(e); }
  tira = peca('tira', faixa); cauda = peca('cauda', faixa); cimo = peca('cimo', body);
  new IntersectionObserver(ver, { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] }).observe(rodape);
  addEventListener('resize', ver);
  // Num impulso forte, o Safari só diz por onde vai a página de 100 em 100 ms, ou menos vezes ainda: a primeira notícia já vinha do fim. Por isso conta-se com a
  // pressa e faz-se a conta às horas: um impulso a tantos px por ms ainda anda 499 vezes isso, sempre a abrandar. A tira entra com o rodapé, mas nunca mais de
  // 0,2 s nem menos de 0,11 s antes de a página chegar ao fim. Se afinal ela parar antes, volta tudo atrás; acabado de largar o dedo espera-se mais, que com o
  // telemóvel ocupado ela pode demorar a mexer-se
  function corre(v, largou) {
    var t = performance.now(), x, fim;
    function hora(d) { return d <= 0 ? t : d < x ? t + Math.log(x / (x - d)) * 499 : 1 / 0; } // a que horas já terá andado d px
    calmo = false; pressa = Math.max(0, Math.min(v, 12)); sobe = Math.max(0, -v); x = pressa * 499; fim = hora(faixa.getBoundingClientRect().bottom - innerHeight);
    entrada = Math.max(fim - 200, Math.min(fim - 110, hora(rodape.getBoundingClientRect().top - innerHeight)));
    ver(); clearTimeout(vem); clearTimeout(calma);
    if (entrada > t && entrada < t + 300) vem = setTimeout(ver, entrada - t + 5); // mais do que isto sem notícias é a página que ainda não arrancou
    calma = setTimeout(function () { clearTimeout(vem); calmo = true; pressa = sobe = 0; ver(); }, Math.abs(v) > 1 ? largou ? 1000 : 400 : 200);
  }
  // Sem dedo há pouco tempo, é a própria página que anda: ao deslizar, com um link do menu, avisa a cada desenho; um salto de uma vez só não tem pressa.
  // A pressa mede-se em 60 ms, ou na última notícia se vier de mais longe: entre duas seguidas, um atraso do telemóvel fazia-a parecer metade, ou o dobro.
  // Depois de um impulso do dedo há uma conta mais segura, que não depende das horas: por cada 499 px andados perdeu 1 px por ms. Vale a maior das duas
  addEventListener('scroll', function () {
    var t = performance.now(), u = passos[passos.length - 1], d = scrollY - u[1], w = impulso - (scrollY - partida) / 499, a, v;
    passos = passos.filter(function (x) { return x === u || t - x[0] < 60 && (u[1] - x[1]) * d > 0; }).concat([[t, scrollY]]);
    a = passos[0]; v = (scrollY - a[1]) / Math.max(16, Math.min(t - a[0], calmo ? 100 : 400)); // parada, não se sabe quando arrancou
    if (d && !toques && u[1] >= 0 && u[1] <= html.scrollHeight - innerHeight) desce = d > 0; // o regresso de um ressalto não conta
    if (!toques && t - Math.max(u[0], tocou) > 1500) dedo = false;
    seguidas = t - u[0] < 40 ? seguidas + 1 : 0;
    if (d && (dedo || seguidas > 1)) corre(w * impulso > 0 && w / v > 1 ? w : v); else ver();
  }, { passive: true });
  if (safari) ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (nome, i) {
    addEventListener(nome, function (e) {
      var y = i < 2 ? e.touches[0].clientY : 0, d, a; // o clientY, que é a posição do dedo no ecrã: o pageY e o screenY andam com a página
      if (i < 1) { toques = []; andou = false; dedo = true; impulso = 0; }
      if (i < 2) {
        toques = (toques || []).concat([[e.timeStamp, y]]).slice(-6); d = toques[0][1] - y;
        if (Math.abs(d) <= 10) return; // um dedo a tremer
        andou = true; desce = d > 0;
      }
      a = (toques || []).filter(function (x) { return e.timeStamp - x[0] < 100; }); if (i > 1) toques = null; tocou = performance.now(); partida = scrollY;
      dedo = i < 2 || i < 3 && andou; // um toque num link não é impulso: o salto que se segue é da própria página
      impulso = dedo && a[1] ? (a[0][1] - a[a.length - 1][1]) / Math.max(16, e.timeStamp - a[0][0]) : 0;
      if (andou) corre(impulso, i > 1);
    }, { passive: true });
  });
  // Um menu que vai de cima a baixo do ecrã fica com a cor que o Safari já tiver para a borda de baixo, em vez de lhe dar a dele: aberto no fim da página, ficava
  // por baixo dele uma barra da cor da faixa. E se só mudar de sítio ou de opacidade, sem entrar na página nem sair dela, o Safari nem torna a ler. Por isso,
  // depois de cada toque olha-se para a borda e, no desenho em que o menu lá chega, entra por cima dele uma peça da cor dele, que não se vê nem se deixa tocar:
  // a essa o Safari lê-a sempre. Quando o menu já não se vê, a peça sai, e ele torna a ler o que lá estava.
  // O visto() diz se um menu chega à borda, a meio dela, e se tem mais do que tanto de opacidade. O elementFromPoint não chega para isso: num <dialog>, também dá
  // com o véu que ele põe à volta, e não dá com um menu que, ao fechar, já não se deixa tocar
  function visto(e, tanto) {
    var r = e.getBoundingClientRect(), s = getComputedStyle(e), x = innerWidth / 2, y = innerHeight - 4;
    if (r.left > x || r.right < x || r.top > y || r.bottom < y || s.visibility !== 'visible') return;
    if (s.clipPath !== 'none' && s.pointerEvents !== 'none' && !e.contains(document.elementFromPoint(x, y))) return; // um que se feche em círculo larga a borda antes de sair
    for (y = 1; e; e = e.parentElement) y *= getComputedStyle(e).opacity;
    return y > tanto;
  }
  function alto(e) { return e.offsetHeight > innerHeight * .8; }
  function tapa() {
    for (var e = document.elementFromPoint(innerWidth / 2, innerHeight - 4), c, s; e; e = e.parentElement) {
      s = getComputedStyle(e);
      if (!c && e.offsetWidth > innerWidth / 2 && /^rgb\(|^color\([^/]+$|[,/] 0?\.9\d*\)$/.test(s.backgroundColor)) c = e; // um véu, que deixa ver a página, não conta
      // preso ao ecrã, ou pendurado de um cabeçalho que o está; uma secção que pare a meio da página (sticky, da altura do ecrã) não é um menu
      if (c && (s.position === 'fixed' || s.position === 'sticky' && !alto(e) && alto(c))) return (alto(e) || alto(c)) && visto(c, .5) && { menu: c, cor: cor(c) };
    }
  }
  // Por cima de um <dialog> só fica o que está dentro dele (um popover também ficaria, mas o Safari não o lê). O estilo vai aqui, para o do menu não lhe chegar
  function cobre(c) {
    corDoMenu = c;
    if (capa) capa.remove();
    if (!c) return;
    capa = peca('capa', menu.closest('dialog') || body);
    capa.style.cssText = ['all:initial', 'position:fixed', 'inset:auto 0 0', 'z-index:2147483647', 'height:12px', 'pointer-events:none', '-webkit-background-clip:text', 'background-clip:text', 'background-color:' + c, ''].join('!important;');
  }
  function olha() {
    var t = tapa();
    if (t && t.cor) { if (t.menu !== menu || t.cor !== corDoMenu) { menu = t.menu; cobre(t.cor); } } else if (menu && !visto(menu, .05)) { menu = null; cobre(''); }
    clearTimeout(espera); cancelAnimationFrame(quadro);
    if (performance.now() < atento) quadro = requestAnimationFrame(olha); else if (menu) espera = setTimeout(olha, 150); // com ele aberto, para o caso de se fechar sem um toque
  }
  if (safari) addEventListener('click', function () { atento = performance.now() + 1500; cancelAnimationFrame(quadro); quadro = requestAnimationFrame(olha); }, true);
  // acabou de sair o que estava fixo por cima: o Safari tem de tornar a ler
  addEventListener('transitionend', function (e) {
    var q = e.target;
    if (q.nodeType !== 1 || getComputedStyle(q).position !== 'fixed') return;
    if (posta) por(cor(faixa));
    else if (safari && q.offsetWidth >= innerWidth * .9 && q.getBoundingClientRect().top > innerHeight / 2) { suja = true; larga(); }
  });
})();
/* ——— fim da assinatura-r-digital ——— */
