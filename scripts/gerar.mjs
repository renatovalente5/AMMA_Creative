/* ============================================================================
   AMMA CREATIVE — gerador do site

   Node sem uma única dependência. A razão é a durabilidade: este site é
   publicado por uma Action e editado por quem não programa, e uma dependência de
   npm que rebente dentro de dezoito meses deixa a cliente sem conseguir
   publicar, sem ter como diagnosticar. Não há aqui cadeia de fornecimento para
   partir, e a construção leva menos de um segundo.

   O que é moderno neste site está no CSS — view transitions entre páginas,
   animações conduzidas pelo scroll, container queries, Popover API — e não na
   caixa de ferramentas. Ver assets/css/estilo.css.

   Correr:  node scripts/gerar.mjs        →  _site/
   ========================================================================== */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync, cpSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
/* As ocasiões vêm das regras do conteúdo, que o painel e a guarda do CI também
   usam: uma lista só (ver .github/regras.mjs). */
import { OCASIOES, eDeTecido, porOrdemDoCatalogo, urlHttps } from '../.github/regras.mjs';
/* AS PEÇAS LEGAIS COMUNS aos sites dos clientes (legal-comum, instalada em
   legal-comum/ por `node _ferramentas/legal-comum/instalar.mjs <repo>`; a
   versão está em .legal-comum.json). O Livro de Reclamações (discreto), os
   destinatários e os direitos da Privacidade, as guardas da identificação e
   das fichas de produto. Não se edita aqui: actualiza-se com o instalar.mjs. */
import {
  VERSAO as LEGAL_VERSAO, livroReclamacoes, livroCss, validarNif, verificarIdentificacao, verificarProduto,
  destinatariosHtml, direitosHtml, DIREITOS, CNPD_URL, prazos, FRASE_REPOSITORIO_PUBLICO, FRASE_FOTOGRAFIAS, frasePaginaMeta,
  LIVRE_RESOLUCAO, SEM_LIVRE_RESOLUCAO_PERSONALIZADO, FORMULARIO_LIVRE_RESOLUCAO, formularioLivreResolucao, avisoDe,
} from '../legal-comum/index.mjs';
import { assinatura } from './assinatura-r-digital.mjs';

const RAIZ = dirname(dirname(fileURLToPath(import.meta.url)));
const SAIDA = join(RAIZ, '_site');

const def = JSON.parse(readFileSync(join(RAIZ, 'data/definicoes.json'), 'utf8'));
const categorias = JSON.parse(readFileSync(join(RAIZ, 'data/categorias.json'), 'utf8'));

/* Um ficheiro JSON por produto. É assim que o backoffice os trata: cada artigo é
   uma entrada própria, cria-se e apaga-se sozinha, e dois artigos editados ao
   mesmo tempo não colidem no mesmo ficheiro. */
/* O SLUG VEM DO NOME DO FICHEIRO, e não de um campo dentro dele.

   Havia um campo «Endereço da página» no backoffice, obrigatório, e a cliente
   ficou presa nele: para criar um artigo tinha de inventar um endereço com as
   regras de um endereço — minúsculas, sem acentos, hífens em vez de espaços — e
   o texto de ajuda, escrito para quem EDITA, dizia-lhe «NÃO MUDE», que não faz
   sentido nenhum para quem está a preencher pela primeira vez. Sem o preencher,
   «Please fix the errors before saving» e mais nada.

   Agora o Pages CMS deriva o nome do ficheiro do nome do artigo — o
   `generateFilename` dele slugifica sempre, portanto «Box para o pai» dá
   `box-para-o-pai.json` — e o gerador lê o endereço desse nome. Um só sítio, e
   ela nunca vê o assunto.

   Isto é seguro para os endereços que já andam por aí, e não é por acaso: os 18
   ficheiros já se chamavam `<slug>.json`, verificado um a um, portanto derivar do
   nome do ficheiro dá exactamente os mesmos valores. E o Pages CMS só gera o
   nome do ficheiro na CRIAÇÃO — num artigo que já existe usa o caminho que tem,
   confirmado em components/entry/entry.tsx:195-199 — logo mudar o nome de um
   artigo não lhe mexe no endereço. O `rename: false` fecha o resto. */
const todos = readdirSync(join(RAIZ, 'data/produtos'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({
    ...JSON.parse(readFileSync(join(RAIZ, 'data/produtos', f), 'utf8')),
    slug: f.slice(0, -5),
  }))
  /* Por categoria, pela posição e pelo nome: a mesma ordem que o painel mostra
     (.github/regras.mjs). */
  .sort(porOrdemDoCatalogo(categorias));

const produtos = todos.filter((p) => p.publicado !== false);

/* AS LISTAS DE UM ARTIGO, como o site as lê: só uma lista conta, e dela só o
   que o site sabe mostrar. Um campo gravado à mão com outra forma — um texto
   em vez de uma lista — deixava o gerador a meio (`"presente".join`) e parava
   a publicação do site inteiro; uma ocasião chamada «constructor» passava o
   `OCASIOES[o]`, que lê o protótipo. Assim o artigo sai sem essa secção, e o
   painel e a guarda (.github/regras.mjs) avisam. */
const ocasioesDe = (p) => (Array.isArray(p.ocasioes) ? p.ocasioes.filter((o) => typeof o === 'string' && Object.hasOwn(OCASIOES, o)) : []);
const personalizavelDe = (p) => (Array.isArray(p.personalizavel) ? p.personalizavel.filter((x) => typeof x === 'string' && x.trim()) : []);

/* O endereço base. Com domínio próprio (ammacreative.pt, desde 4 de Outubro de
   2026) o site serve na RAIZ e o BASE é vazio; no github.io servia dentro de
   /AMMA_Creative. Enquanto isto estiver errado,
   TUDO o que o HTML pede dá 404 e o site aparece sem estilos — já aconteceu
   noutro projecto e não é evidente, porque o github.io reencaminha. */
const BASE = (process.env.BASE ?? '').replace(/\/$/, '');
/* `def.tecnico` é o que o painel nunca muda (o Worker recusa uma gravação que
     lhe mexa — mudancasBloqueadas() em .github/regras.mjs); ler com `?.` é o
     cinto por cima dos suspensórios para uma gravação à mão que o apague. */
  const SITE = (process.env.SITE ?? def.tecnico?.site
    ?? 'https://ammacreative.pt').replace(/\/$/, '');
/* O painel da loja (o backoffice, desde 4 de Outubro de 2026): a entrada
   «Gestão» do rodapé e o destino do antigo /preparar-fotos/. */
const PAINEL = 'https://backoffice.ammacreative.pt/';

/* CADA PEDAÇO DO CAMINHO VAI CODIFICADO. Em Agosto de 2026 a cliente carregou uma
   fotografia chamada «1 - 9-pronta.jpg» pelo backoffice — com espaços, que é o que
   sai de um telemóvel — e o endereço foi para o HTML com os espaços em cru. No
   `src` o navegador perdoa; no `srcset` NÃO devia, porque é o espaço que separa o
   endereço do descritor («… 480w»). O Chrome perdoou também, testado, mas isso é
   tolerância dele e não a norma — e o Safari é onde a cliente estaria.

   Codifica-se pedaço a pedaço e não o caminho todo, senão as barras iriam também.
   E `encodeURIComponent` é idempotente aqui só porque nenhum nome de ficheiro
   deste projecto tem `%`; se algum dia tiver, isto tem de olhar antes. */
const codificar = (p) => {
  /* A QUERY STRING FICA DE FORA. A primeira versão disto codificava a cadeia toda
     e transformou `catalogo/?categoria=aco` em `catalogo/%3Fcategoria%3Daco` nas
     migalhas de pão das 18 fichas — as ligações para o catálogo filtrado ficaram
     todas mortas. Só se viu porque se comparou o site gerado byte a byte antes e
     depois; nenhuma das guardas o apanhava, porque o ficheiro de destino existe
     nos dois casos. */
  const i = String(p).indexOf('?');
  const caminho = i === -1 ? String(p) : String(p).slice(0, i);
  const resto = i === -1 ? '' : String(p).slice(i);
  return caminho.split('/').map((x) => encodeURIComponent(x)).join('/') + resto;
};
const u = (p) => `${BASE}/${codificar(String(p).replace(/^\/+/, ''))}`;
const abs = (p) => `${SITE}/${String(p).replace(/^\/+/, '')}`;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Um texto opcional dos «Textos do site» (o painel deixa-o vazio, ou nem
   está no ficheiro): '' quando não há, e a linha ou a frase não aparece. */
const textoOpcional = (k) => (typeof def.textos?.[k] === 'string' ? def.textos[k].trim() : '');
/* A frase dos portes sem o ponto final: nos Termos e na descrição da página
   inicial, quem a cita põe-no. Só com pontos, fica como está. */
const PORTES = textoOpcional('portes').replace(/[.!]+$/, '') || textoOpcional('portes');
/* Um texto opcional num elemento: `<p class="sobre-linha">O que fazemos</p>`,
   ou nada. Os textos das páginas (TEXTOS_DAS_PAGINAS das regras) saíram do
   gerador para os dados a 26 out 2026. */
const emTag = (k, tag, atributos = '') => (textoOpcional(k) ? `<${tag}${atributos ? ` ${atributos}` : ''}>${esc(textoOpcional(k))}</${tag}>` : '');
/* A assinatura da loja («Artigos personalizados»), por cima do título da
   página inicial e do «Sobre nós»; vazia, não aparece. */
const linhaDaAssinatura = typeof def.empresa?.assinatura === 'string' && def.empresa.assinatura.trim() ? `<p class="sobre-linha">${esc(def.empresa.assinatura.trim())}</p>` : '';
/* Uma resposta das perguntas: parágrafos separados por uma linha em branco, e
   «termos e condições» com a ligação para os termos. */
const paragrafosDe = (t) => String(t ?? '').trim().split(/\n\s*\n/).map((x) => x.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
const comLigacoes = (t) => esc(t).replace(/termos e condições/gi, (m) => `<a href="${u('termos/')}">${m}</a>`);
/* O @ do Instagram, do endereço (https://www.instagram.com/_ammacreative → @_ammacreative). */
const arrobaInstagram = () => { const m = String(def.contactos.instagram ?? '').match(/instagram\.com\/([A-Za-z0-9._]+)/); return m ? `@${m[1]}` : 'Instagram'; };

/* Título com uma parte realçada: `Feito para *uma pessoa* só` sai com «uma
   pessoa» em itálico e na cor de destaque. É a mesma convenção dos asteriscos
   que o markdown das páginas legais já usa.

   Existe porque o <h1> da entrada estava escrito à mão no gerador e ignorava o
   campo `hero_titulo` do backoffice: a cliente mudava a frase e não acontecia
   nada. Assim manda o backoffice, e manda também no destaque — que é metade do
   efeito da frase e não faz sentido ficar preso no código. Escapa-se primeiro e
   só depois se abre a tag, senão o campo passava a aceitar HTML. */
const comRealce = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/* Impressão digital do ficheiro no endereço, para o browser não servir CSS (ou
   o ícone) velho depois de uma publicação. `morada`: onde ele fica no site,
   quando não é no mesmo sítio. */
function versao(rel, morada = rel) {
  const f = join(RAIZ, rel);
  if (!existsSync(f)) return u(morada);
  return `${u(morada)}?v=${createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 8)}`;
}

/* --------------------------------------------------------------- fotografias */
/* Constrói o srcset a partir das variantes que EXISTEM em disco. Se uma faltar,
   o site não parte — usa as que houver. E uma fotografia que esteja na lista mas
   já não exista em disco é IGNORADA com aviso, em vez de deixar uma imagem
   partida no site: já aconteceu numa loja onde a cliente apagou um ficheiro da
   biblioteca que ainda estava num artigo. */
/* UMA CÓPIA GERADA VALE PELA FOTOGRAFIA DE QUE VEIO. O Pages CMS mostra a pasta
   inteira, e as cópias de 480/960/1600 que vivem ao lado dos originais aparecem-
   -lhe como fotografias: a 3 de Outubro de 2026 a cliente criou quatro artigos
   com «07-480.webp» em vez de «07.jpg», e um com o og.jpg de outro artigo. O
   cartão de partilha não se fazia, a guarda do CI parava, e nada do que gravou
   depois foi ao ar. Uma cópia passa a valer pelo original; o og.jpg (um cartão,
   não uma fotografia) fica de fora; e a mesma fotografia escolhida duas vezes
   aparece uma. Ver também otimizar-imagens.py, que faz o mesmo para a capa. */
function fotos(p) {
  const lista = Array.isArray(p.fotos) ? p.fotos : [];
  const vistas = new Set();
  return lista.map((c) => {
    const limpo = String(c).replace(/^\/+/, '');
    const pasta = limpo.slice(0, limpo.lastIndexOf('/'));
    const nome = limpo.split('/').pop();
    if (nome.toLowerCase() === 'og.jpg') {
      console.warn(`  !! ${p.slug}: ${limpo} é um cartão de partilha, não uma fotografia — ignorada`);
      return null;
    }
    const base = nome.replace(/-(?:480|960|1600)\.webp$/i, '').replace(/\.[a-z0-9]+$/i, '');
    if (vistas.has(`${pasta}/${base}`)) return null;
    vistas.add(`${pasta}/${base}`);
    const dir = join(RAIZ, pasta);
    const vizinhos = existsSync(dir) ? readdirSync(dir) : [];
    const larguras = [480, 960, 1600].filter((w) => vizinhos.includes(`${base}-${w}.webp`));
    if (!larguras.length) {
      console.warn(`  !! ${p.slug}: ${limpo} não tem variantes — ignorada`);
      return null;
    }
    const url = (w) => u(`${pasta}/${base}-${w}.webp`);
    /* Proporção real, medida do ficheiro, para o cartão reservar a altura certa
       e a página não saltar enquanto as imagens carregam. */
    return {
      src: url(larguras.at(-1)),
      srcset: larguras.map((w) => `${url(w)} ${w}w`).join(', '),
      cartao: url(larguras.includes(960) ? 960 : larguras[0]),
      cartaoSet: larguras.filter((w) => w <= 960).map((w) => `${url(w)} ${w}w`).join(', '),
    };
  }).filter(Boolean);
}

const catDe = (slug) => categorias.find((c) => c.slug === slug);
const nomeCat = (slug) => catDe(slug)?.nome ?? slug;
const contaCat = (slug) => produtos.filter((p) => p.categoria === slug).length;

/* CATEGORIAS QUE AINDA NÃO TÊM ARTIGOS NÃO APARECEM AO VISITANTE.
   Existe por causa de uma armadilha real: a cliente pode criar uma categoria
   (hoje no ecrã «Categorias» do painel) antes de lhe pôr artigos, e sem isto ela aparecia no
   rodapé, na prateleira da página inicial, nos filtros e no sitemap — uma secção
   vazia, e um endereço vazio dado ao Google.

   Era pior do que isso: a verificação do CI recusava a incoerência e a
   publicação PARAVA, levando consigo tudo o que ela tivesse gravado na mesma
   sessão, fotografias incluídas. Com isto, criar uma categoria adiantada passa a
   ser inofensivo: fica invisível até ter o primeiro artigo.

   Uma categoria vazia fica invisível ao visitante, mas os artigos dela — se
   existirem e estiverem despublicados — continuam a ter endereço. E as PÁGINAS
   de categoria já não se geram: /catalogo/<categoria>/ foi removido em Agosto
   de 2026 e reencaminha para o catálogo. */
const catsVisiveis = categorias.filter((c) => contaCat(c.slug) > 0);

/* ------------------------------------------------------------------- ícones */
const ic = {
  seta: '<svg class="seta" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  dir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  esq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  tel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/></svg>',
  zap: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.45 9.9-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.13c-.25.69-1.45 1.32-2 1.4-.51.08-1.16.11-1.87-.12-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.28-5.07-4.48-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.02-2.47.26-.29.56-.36.75-.36l.54.01c.17.01.41-.7.64.49.24.58.81 2.03.88 2.18.07.15.12.32.02.52-.1.2-.15.32-.29.49l-.44.51c-.15.15-.3.31-.13.61.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.7.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.15.27.1 1.71.81 2 .95.29.15.49.22.56.34.07.12.07.69-.18 1.38Z"/></svg>',
  insta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.2"/><circle cx="12" cy="12" r="4.1"/><circle cx="17.6" cy="6.4" r="1.2" fill="currentColor" stroke="none"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10.5c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10.3" r="3"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="M3 7l9 6 9-6"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  foto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="12" cy="12" r="3.2"/><path d="M8 5l1.5-2h5L16 5"/></svg>',
  lupa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21M11 8.5v5M8.5 11h5"/></svg>',
  caixa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
  coracao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 6.6a5.1 5.1 0 0 0-7.2 0L12 8.2l-1.6-1.6a5.1 5.1 0 0 0-7.2 7.2l8.8 8.8 8.8-8.8a5.1 5.1 0 0 0 0-7.2Z"/></svg>',
  agulha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21 21 3M14 4l6 6M8.5 11.5 12 15"/></svg>',
  relogio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 1.9"/></svg>',
};

/* ------------------------------------------------------ contactos e a lei --- */
/* Um número de telemóvel português (91/92/93/96) obriga a indicar o custo da
   chamada — DL 59/2021. Em TODO o lado onde o número apareça, e com parênteses.
   Está numa função para não haver um sítio esquecido. */
/* O TELEFONE APARECE NUM SÍTIO SÓ: a página de contactos. Não está no rodapé,
   nem no menu, nem nas fichas de artigo, nem nas páginas legais — e não há em
   lado nenhum uma ligação `tel:` que dê para ligar com um toque. É o que a loja
   quis: quem procurar o número encontra-o onde se procuram contactos, mas o
   site inteiro não convida a telefonar. Atende-se por mensagem.

   POR ISSO O NÚMERO NUNCA SE ESCREVE À MÃO. Sai sempre por `telTexto()` e vem
   sempre com `CUSTO_CHAMADA` ao lado. Um número de telemóvel português
   (91/92/93/96) obriga a indicar o custo da chamada — Decreto-Lei 59/2021 — e a
   obrigação é em todo o lado onde o número apareça, com parênteses. Estando numa
   função e num só sítio, não há como esquecer um.

   Não obriga a lei a ter linha telefónica: o acórdão do Tribunal de Justiça da
   União Europeia no processo C-649/17 (Amazon EU, 10 de Julho de 2019) decidiu
   que outros meios servem, desde que permitam contacto rápido e comunicação
   eficaz — e o WhatsApp serve. O número está aqui por escolha da loja, não por
   imposição.

   O QUE CONTINUA A FALTAR: o artigo 10.º do Decreto-Lei 7/2004 nomeia
   expressamente o ENDEREÇO DE CORREIO ELECTRÓNICO entre os elementos de
   identificação obrigatórios. O campo `contactos.email` está vazio. Ter
   telefone não dispensa o email — a lei enumera os dois. */
const CUSTO_CHAMADA = '(Chamada para a rede móvel nacional)';
const telTexto = () => esc(def.contactos.telefone_texto);

/* A IDENTIFICAÇÃO LEGAL (DL 7/2004, art. 10.º), lida das definições UMA vez e
   só quando é a verdadeira. Até 22 out 2026 o gerador não substituía o NIF
   nem o nome da titular nos textos legais — estavam escritos à mão como
   «(a indicar)» — e o email, que já estava nos dados, não aparecia em lado
   nenhum (auditoria legal de 21 out 2026, A1). Agora:
     · o NIF só sai se for um NIF válido (o «000000000» de espera não é);
     · o nome da titular só sai se não disser «a confirmar» / «a indicar»;
     · o email só sai se tiver a forma de um email.
   O que não existe fica «(a indicar)» nos Termos e na Privacidade — que é o
   que lá estava, mas agora muda sozinho no dia em que a dona o escrever no
   painel — e a construção AVISA (verificarIdentificacao, em baixo, em modo
   avisar: num site já no ar não se tranca a publicação por isto; decisão do
   grupo 4 do plano de correcções). */
const VALOR_DE_ESPERA = /^\s*$|por indicar|a indicar|a confirmar|^\s*[—–-]+\s*$/i;
const textoDe = (v) => (typeof v === 'string' ? v.trim() : '');
const NIF_REAL = validarNif(textoDe(def.empresa.nif)) ? textoDe(def.empresa.nif) : '';
const TITULAR_REAL = VALOR_DE_ESPERA.test(textoDe(def.empresa.denominacao_social)) ? '' : textoDe(def.empresa.denominacao_social);
const EMAIL_REAL = /^[^\s@:]+@[^\s@]+\.[^\s@]{2,}$/.test(textoDe(def.contactos.email)) ? textoDe(def.contactos.email) : '';
/* Sem repetir a localidade: enquanto a rua não chega, a morada nos dados é só «Porto», e saía «Porto, 4000 Porto, Porto». */
const MORADA_COMPLETA = [
  textoDe(def.local.morada) !== textoDe(def.local.localidade) ? textoDe(def.local.morada) : '',
  `${textoDe(def.local.codigo_postal)} ${textoDe(def.local.localidade)}`.trim(),
  textoDe(def.local.concelho) !== textoDe(def.local.localidade) ? textoDe(def.local.concelho) : '',
].filter(Boolean).join(', ');

/* O LIVRO DE RECLAMAÇÕES (legal-comum, variante DISCRETA). A lei (DL
   156/2005, art. 5.º-B) pede o acesso à plataforma «em local visível e de
   forma destacada» na página de entrada; até 22 out 2026 era só uma ligação
   de texto igual às outras do rodapé (auditoria, A3). Passa a ter o ícone do
   livro à frente, que é o que o destaca — com a mesma letra, o mesmo tamanho
   e a mesma cor das ligações vizinhas (nunca mais pequeno nem mais esbatido),
   SEM caixa nem fundo: o Renato não quer um botão (22 out 2026). Só no rodapé
   de todas as páginas: o Renato não o quer também na página de contactos
   (27 out 2026); a lei pede-o na página de entrada, e o rodapé da página
   inicial cumpre isso. Entre marcadores, para a sincronização da biblioteca
   os encontrar. */
const livroMarcado = (opcoes) => `<!-- legal-comum:livro v${LEGAL_VERSAO} -->${livroReclamacoes(opcoes)}<!-- /legal-comum:livro -->`;
/* O CSS vai dentro da página: é pouco, e assim não há um ficheiro a mais a
   carregar nem a ficar em cache velha. Do que a biblioteca dá usa-se o
   `.lr-discreto` (o ícone ao tamanho da letra, sem caixa) e o `.lr-sr` (o
   «abre numa nova janela» só para leitores de ecrã); a cor e a letra são as
   das ligações à volta (`.pe__legais a`, no rodapé). As cores passadas são
   as da marca só porque a função mede o contraste delas (10,6:1). */
const CSS_LEGAL = livroCss('lr-botao', { cor: '#FAF1E8', fundo: '#602601' });

/* PREÇOS. O site nasceu todo «sob consulta» e continua a ser essa a regra: um
   artigo só mostra número se tiver o campo `preco` preenchido no backoffice.
   Sem ele, escreve-se «Sob consulta».

   O número que aqui aparecer é, por obrigação do Decreto-Lei 138/90, o PREÇO
   FINAL ao consumidor: com todos os impostos incluídos e sem nada por somar
   depois além do envio, que se diz à parte e antes de a encomenda ser feita.

   O formato é o português: vírgula decimal e o símbolo depois, com espaço
   inquebrável para o «€» não cair sozinho para a linha seguinte. Valores
   redondos saem sem os dois zeros, que é como se escreve num preçário. */
const temPreco = (p) => typeof p.preco === 'number' && p.preco > 0;
const precoTexto = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',')) + '\u00A0€';
const precoOuConsulta = (p) => (temPreco(p) ? precoTexto(p.preco) : 'Sob consulta');
/* ---------------------------------------------------------- páginas legais --- */
const LEGAIS = [
  ['privacidade/', 'Privacidade e cookies'],
  ['termos/', 'Termos e condições'],
  ['resolucao-de-litigios/', 'Resolução de litígios'],
];

/* Endereços que existiram e deixaram de existir, e para onde vão agora.
   [de, para]

   O GitHub Pages não faz reencaminhamentos de servidor: não há .htaccess nem
   regras de redirect. A única forma é deixar no endereço antigo uma página que
   manda o visitante para o novo — o que se faz aqui.

   Serve para quem tem o link guardado, para quem o partilhou por WhatsApp e
   para o Google, que assim transfere a página antiga para a nova em vez de a
   dar por morta. Estas páginas NÃO entram no sitemap, de propósito: um sitemap
   não deve anunciar endereços que só existem para reencaminhar.

   Isto não está no backoffice porque não é conteúdo — é histórico de endereços,
   e apagar uma linha destas por engano parte ligações que já andam por aí. */
const REENCAMINHAR = [
  // Junho de 2026: o body de convite ao padrinho foi junto ao da madrinha,
  // a pedido da cliente. Passou a haver um só artigo para os dois pedidos.
  // Este apontava para dentro de «bodies-convites», que já não existe: salta directo ao destino final.
  ['catalogo/bodies-convites/body-convite-padrinho/', 'catalogo/bodies/body-convite-madrinha/'],
  // Junho de 2026: os sacos de pano passaram de «Têxtil» para «Lembranças», a
  // pedido da cliente. A categoria faz parte do endereço, por isso o antigo
  // deixou de existir.
  ['catalogo/textil/saco-pano-personalizado/', 'catalogo/lembrancas/saco-pano-personalizado/'],
  // Agosto de 2026: dois artigos retirados a pedido da cliente. Vão para o
  // catálogo e não para outro artigo — nenhum dos dois tem sucessor directo, e
  // mandar quem procurava a box do noivo para uma box de batizado seria pior do
  // que lhe mostrar tudo e deixá-la escolher.
  //
  // Iam para a página da categoria, que era o destino mais próximo. Essa página
  // já não existe, e /catalogo/?categoria=boxes não serve de destino: o
  // `canonical` de um reencaminhamento tem de apontar para uma página, e essa
  // morada é a mesma página que /catalogo/. Há uma segunda razão para preferir
  // o catálogo, e é mais forte: os destinos que são fichas de artigo dependem
  // de `publicado !== false`, por isso o dia em que a cliente desligar o
  // interruptor de uma delas no backoffice a construção morre na asserção mais
  // abaixo. /catalogo/ é o único destino que nenhum interruptor faz desaparecer.
  ['catalogo/boxes/box-noivo/', 'catalogo/'],
  ['catalogo/boxes/ecografia-polaroid/', 'catalogo/'],
  // Agosto de 2026: a «Sweat de casal ilustrada» foi absorvida pela «Sweat
  // personalizada». Aqui há sucessor a sério — a única fotografia que ela tinha
  // já ERA a 13.ª da outra, a mesma imagem (0,4/255 de diferença média), e o
  // texto dela passou para lá. Por isso reencaminha para o artigo, e não para a
  // categoria como os dois que não tinham equivalente.
  ['catalogo/textil/sweat-casal/', 'catalogo/textil/sweat-mae/'],
  // Agosto de 2026: a peça de «Concertos e fãs» era uma SWEAT, não uma t-shirt,
  // e passou para a «Sweat personalizada». O artigo ficou sem fotografias e a
  // categoria sem artigos, portanto saíram os dois — e o endereço da categoria
  // também precisa de destino. Apontava para /catalogo/textil/; agora que as
  // páginas de categoria não existem, aponta para o catálogo.
  ['catalogo/concertos/tshirt-concerto/', 'catalogo/textil/sweat-mae/'],
  ['catalogo/concertos/', 'catalogo/'],
  // Agosto de 2026: a «T-shirt super padrinho» foi absorvida pela «T-shirt
  // personalizada». Há sucessor a sério — a fotografia dela, que era a de maior
  // resolução do catálogo (4096x4096), passou para lá, e o texto também. A
  // cliente já tinha mandado esta fotografia no lote da t-shirt personalizada.
  ['catalogo/textil/tshirt-super-padrinho/', 'catalogo/textil/tshirt-pai/'],
  // Agosto de 2026: as «T-shirts de despedida de solteira» seguiram o mesmo
  // caminho, pela mesma razão e a pedido dela: a fotografia passou para a
  // «T-shirt personalizada» e o artigo saiu. Também esta fotografia tinha vindo
  // no lote de quinze e ficou de fora por já estar no artigo próprio.
  ['catalogo/textil/tshirts-despedida/', 'catalogo/textil/tshirt-pai/'],
  // Agosto de 2026: «Bodies e convites» deixou de existir. O nome já não descrevia
  // o que tinha dentro — quatro dos seis artigos eram caixas, e os «convites»
  // eram caixas também. As quatro caixas passaram para «Boxes de presente», que é
  // o que são, e os dois bodies para «Têxtil personalizado», que é o que são. A
  // categoria está no endereço de cada artigo, por isso mudam seis endereços mais
  // o da própria categoria.
  ['catalogo/bodies-convites/body-convite-madrinha/', 'catalogo/bodies/body-convite-madrinha/'],
  ['catalogo/bodies-convites/body-convite-avos/', 'catalogo/bodies/body-convite-avos/'],
  ['catalogo/bodies-convites/body-hello-daddy/', 'catalogo/bodies/body-hello-daddy/'],
  ['catalogo/bodies-convites/body-irmao-mais-velho/', 'catalogo/bodies/body-irmao-mais-velho/'],
  ['catalogo/bodies-convites/body-anuncio-gravidez/', 'catalogo/bodies/body-anuncio-gravidez/'],
  ['catalogo/bodies-convites/body-primeira-pascoa/', 'catalogo/bodies/body-primeira-pascoa/'],
  ['catalogo/bodies-convites/', 'catalogo/'],
  // As páginas de categoria morreram: quem tenha o endereço vai para o catálogo.
  // Não vão para /catalogo/?categoria=<slug> porque um `meta refresh` com query
  // string funciona, mas o `canonical` de um reencaminhamento deve apontar para
  // uma página, e /catalogo/?categoria=aco é a mesma página que /catalogo/.
  ['catalogo/aco/', 'catalogo/'],
  ['catalogo/boxes/', 'catalogo/'],
  ['catalogo/textil/', 'catalogo/'],
  ['catalogo/lembrancas/', 'catalogo/'],
  // Agosto de 2026, uma hora depois: a categoria «Bodies» foi criada a pedido da
  // cliente e os seis bodies foram para lá. Estes seis endereços estiveram no ar
  // durante cerca de uma hora — o tempo entre dissolver «bodies-convites» e
  // perceber, olhando as 49 fotografias, que os quatro artigos chamados «Box…»
  // não são caixas: o body ocupa dois terços do enquadramento, é o único
  // elemento que muda de foto para foto, e nunca aparece dentro da caixa. A
  // caixa é cenário. Uma hora é pouco, mas o sitemap com estes endereços foi
  // publicado, portanto podem ter sido lidos. Custa seis linhas.
  ['catalogo/boxes/body-convite-madrinha/', 'catalogo/bodies/body-convite-madrinha/'],
  ['catalogo/boxes/body-convite-avos/', 'catalogo/bodies/body-convite-avos/'],
  ['catalogo/boxes/body-hello-daddy/', 'catalogo/bodies/body-hello-daddy/'],
  ['catalogo/boxes/body-irmao-mais-velho/', 'catalogo/bodies/body-irmao-mais-velho/'],
  ['catalogo/textil/body-anuncio-gravidez/', 'catalogo/bodies/body-anuncio-gravidez/'],
  ['catalogo/textil/body-primeira-pascoa/', 'catalogo/bodies/body-primeira-pascoa/'],
  // (O /reduzir-fotos/ e o /preparar-fotos/ levam ao painel: ver PARA_O_PAINEL.)
];

/* ============================================================== esqueleto === */
function pagina({ pag = '', titulo, descricao, corpo, jsonld = [], og, classe = '', naoIndexar = false, foraDoGoogle = false, extras = '' }) {
  const canonico = abs(pag);
  const imagem = og ?? abs('assets/img/og.jpg');
  const nav = [
    ['', 'Início'],
    ['catalogo/', 'Catálogo'],
    ['como-encomendar/', 'Como encomendar'],
    ['sobre/', 'Sobre nós'],
    ['contactos/', 'Contactos'],
  ];
  const activo = (p) => (p === pag ? ' aria-current="page"' : '');

  return `<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(cortarDescricao(descricao))}">
<link rel="canonical" href="${canonico}">
${naoIndexar ? '<meta name="robots" content="noindex, nofollow">\n' : (foraDoGoogle ? '<meta name="robots" content="noindex, follow">\n' : '')}<meta name="theme-color" content="#602601">
<meta name="author" content="${esc(def.empresa.nome_comercial)}">
<!-- A prova de que o site é nosso no Bing Webmaster Tools (conta do Renato,
     23 out 2026). Tirá-la desvalida o site lá. -->
<meta name="msvalidate.01" content="DE1BA388910A8DC62D873CAEEF7B2BB8">

<meta property="og:type" content="website">
<meta property="og:locale" content="pt_PT">
<meta property="og:site_name" content="${esc(def.empresa.nome_comercial)}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descricao)}">
<meta property="og:url" content="${canonico}">
<meta property="og:image" content="${imagem}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/jpeg">
<meta name="twitter:card" content="summary_large_image">

<!-- O ÍCONE NO GOOGLE (o Renato, 23 out 2026: «inclusive a imagem que aparece
     no Google»): o Google quer um quadrado com lado múltiplo de 48 px, e lê o
     /favicon.ico; o SVG fica para os browsers que o preferem. O «A» é o do
     logótipo dela (_fonte/logo-a.svg): o nome inteiro não se lê a 16 px. -->
<link rel="icon" href="${versao('assets/img/favicon.ico', 'favicon.ico')}" sizes="48x48">
<link rel="icon" href="${versao('assets/img/favicon-96.png')}" sizes="96x96" type="image/png">
<link rel="icon" href="${versao('assets/img/favicon-192.png')}" sizes="192x192" type="image/png">
<link rel="icon" href="${versao('assets/img/favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${versao('assets/img/apple-touch-icon.png')}">
<!-- As fontes são pré-carregadas porque são o primeiro texto que se vê. Sem
     isto há um lampejo com a fonte do sistema; o «font-display: swap» garante
     que o texto nunca fica invisível à espera. -->
<link rel="preload" href="${u('assets/fontes/fraunces-var.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${u('assets/fontes/inter-var.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${versao('assets/css/estilo.css')}">
<style>${CSS_LEGAL}</style>
${jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join('\n')}
</head>
<body${classe ? ` class="${classe}"` : ''}>
<a class="salta" href="#conteudo">Saltar para o conteúdo</a>

<header class="topo" id="topo">
  <div class="topo__barra">
    <a class="marca" href="${u('')}" aria-label="${esc(def.empresa.nome_comercial)} — início">
      <img src="${u('assets/img/logo-marrom.png')}" alt="${esc(def.empresa.nome_comercial)}" width="914" height="188">
    </a>
    <nav class="nav" aria-label="Navegação principal">
      ${nav.map(([p, n]) => `<a href="${u(p)}"${activo(p)}>${n}</a>`).join('\n      ')}
    </nav>
    <div class="topo__acoes">
      <a class="btn btn--cheio" href="${u('como-encomendar/')}">Encomendar ${ic.seta}</a>
      <button class="menu-btn" type="button" id="abrir-menu" popovertarget="menu"
              aria-label="Abrir o menu">${ic.menu}</button>
    </div>
  </div>
</header>

<!-- Menu de ecrã inteiro. «popover» é nativo: fecha com Escape, prende o foco e
     não precisa de JavaScript para gerir estado. O site.js só cuida do caso em
     que o browser não conhece a API. -->
<dialog class="menu" id="menu" popover>
  <div class="menu__corpo">
    <div class="menu__topo">
      <img src="${u('assets/img/logo-creme.png')}" alt="" width="914" height="188">
      <button class="menu__x" type="button" popovertarget="menu" popovertargetaction="hide"
              aria-label="Fechar o menu">${ic.x}</button>
    </div>
    <ul class="menu__lista">
      ${nav.map(([p, n], i) => `<li><a href="${u(p)}"${activo(p)}><span class="num">0${i + 1}</span>${n}</a></li>`).join('\n      ')}
    </ul>
    <div class="menu__pe">
      <a href="https://wa.me/${def.contactos.whatsapp}" target="_blank" rel="noopener">${ic.zap}<span>WhatsApp</span></a>
      <a href="${esc(def.contactos.instagram)}" target="_blank" rel="noopener">${ic.insta}<span>${esc(arrobaInstagram())}</span></a>
    </div>
  </div>
</dialog>

<main id="conteudo">
${corpo}
</main>

<footer class="pe">
  <div class="envolve">
    <div class="pe__grelha">
      <div class="pe__marca">
        <img src="${u('assets/img/logo-creme.png')}" alt="${esc(def.empresa.nome_comercial)}" width="914" height="188">
        ${emTag('reclamo', 'p', 'class="pe__reclamo"')}
        <div class="pe__redes">
          <a href="${esc(def.contactos.instagram)}" target="_blank" rel="noopener" aria-label="Instagram da AMMA Creative">${ic.insta}</a>
          <a href="https://wa.me/${def.contactos.whatsapp}" target="_blank" rel="noopener" aria-label="WhatsApp">${ic.zap}</a>
        </div>
      </div>

      <div>
        <h3>A loja</h3>
        <ul>
          <li><a href="${u('catalogo/')}">Catálogo</a></li>
          <li><a href="${u('como-encomendar/')}">Como encomendar</a></li>
          <li><a href="${u('sobre/')}">Sobre nós</a></li>
          <li><a href="${u('contactos/')}">Contactos</a></li>
        </ul>
      </div>

      <div>
        <h3>Contactos</h3>
        <ul>
          <li class="pe__contacto">${ic.zap}<span><a href="https://wa.me/${def.contactos.whatsapp}" target="_blank" rel="noopener">WhatsApp</a></span></li>
          <li class="pe__contacto">${ic.insta}<span><a href="${esc(def.contactos.instagram)}" target="_blank" rel="noopener">${esc(arrobaInstagram())}</a></span></li>
          ${/* O EMAIL, EM TEXTO, em todas as páginas: o art. 10.º do DL 7/2004
                nomeia-o entre os elementos de identificação. Estava nos dados e
                não aparecia em lado nenhum (auditoria de 21 out 2026). Só quando
                existe e tem a forma de um email. */''}${EMAIL_REAL ? `<li class="pe__contacto">${ic.mail}<span><a href="mailto:${esc(EMAIL_REAL)}">${esc(EMAIL_REAL)}</a></span></li>` : ''}
        </ul>
      </div>
    </div>

    <div class="pe__fim">
      <span>© ${new Date().getFullYear()} ${esc(def.empresa.nome_comercial)}</span>
      <!-- O Livro de Reclamações fica AQUI, junto aos outros links legais, e não
           num bloco à parte: é o que o cliente pediu e é onde as pessoas o
           procuram. Desde 22 out 2026 leva o ícone do livro (legal-comum,
           discreto: a letra e a cor das vizinhas, sem caixa); a lei pede-o
           «visível e destacado». -->
      <nav class="pe__legais" aria-label="Informação legal">
        ${LEGAIS.map(([p, n]) => `<a href="${u(p)}">${n}</a>`).join('\n        ')}
        ${livroMarcado()}
        <!-- Entrada da cliente para o painel (backoffice.ammacreative.pt, desde 4
             de Outubro de 2026; antes, o Pages CMS). Fica apagada de propósito:
             quem visita o site não tem nada que a notar, e quem precisa dela sabe
             que está aqui. Continua a ser um link a sério, e não um botão inerte. -->
        <a class="pe__gestao" href="${PAINEL}" target="_blank" rel="noopener">Gestão</a>
      </nav>
    </div>
    <!-- A identificação que o DL 7/2004 obriga a prestar — nome, sede, NIF —
         NÃO está aqui por decisão do cliente, e continua a cumprir-se: está nos
         Termos e na Privacidade, que estão ligadas deste rodapé em todas as
         páginas. É acesso fácil e permanente, que é o que a lei pede; não exige
         que esteja no rodapé. -->
  </div>
  ${assinatura({ tom: 'escuro' })}
</footer>

<script src="${versao('assets/js/site.js')}" defer></script>
${extras}
</body>
</html>
`;
}

/* ------------------------------------------------------------------ JSON-LD */
const negocioLD = {
  '@context': 'https://schema.org',
  /* OnlineStore, não Store: a loja não tem porta aberta ao público (a pedido
     da cliente, Outubro de 2026), e uma Store é um sítio a visitar. Corrigido a
     22 out 2026 com a auditoria legal (A1), que pediu para acertar o JSON-LD
     com a identificação das páginas legais: o email, o NIF e o nome da
     titular entram quando existem — nunca os valores de espera. */
  '@type': 'OnlineStore',
  '@id': abs('#loja'),
  name: def.empresa.nome_comercial,
  ...(TITULAR_REAL ? { legalName: TITULAR_REAL } : {}),
  ...(NIF_REAL ? { vatID: `PT${NIF_REAL}`, taxID: NIF_REAL } : {}),
  ...(EMAIL_REAL ? { email: EMAIL_REAL } : {}),
  description: def.textos.sobre_titulo,
  url: abs(''),
  image: abs('assets/img/og.jpg'),
  logo: abs('assets/img/logo-marrom.png'),
  /* Sem rua, código postal nem coordenadas: a loja não tem porta aberta ao
     público (Outubro de 2026, a pedido da cliente), e uma Store com morada e
     alfinete é o que o Google mostra como sítio a visitar. A localidade chega
     para dizer de onde é. */
  address: {
    '@type': 'PostalAddress',
    addressLocality: def.local.localidade,
    addressRegion: def.local.concelho,
    addressCountry: 'PT',
  },
  /* O `telephone` é dado de identificação, não um convite a ligar: é daqui que o
     Google tira o número para o painel de conhecimento. Só entra se existir —
     sem número, isto publicava «+351undefined». */
  ...(def.contactos.telefone ? { telephone: `+351${def.contactos.telefone}` } : {}),
  sameAs: [def.contactos.instagram],
  priceRange: produtos.some(temPreco) ? '€' : 'Sob consulta',
  areaServed: { '@type': 'Country', name: 'Portugal' },
};

const migalhasLD = (itens) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: itens.map((it, i) => ({
    '@type': 'ListItem', position: i + 1, name: it.nome,
    ...(it.href !== undefined ? { item: abs(it.href) } : {}),
  })),
});

function migalhas(itens) {
  return `<nav class="migalhas" aria-label="Migalhas">
    ${itens.map((it, i) => (it.href !== undefined
      ? `<a href="${u(it.href)}">${esc(it.nome)}</a>${ic.dir}`
      : `<span aria-current="page">${esc(it.nome)}</span>`)).join('\n    ')}
  </nav>`;
}

/* ============================================================ componentes === */
function cartaoProduto(p, { prioridade = false } = {}) {
  const fs = fotos(p);
  const f = fs[0];
  const img = f
    ? `<img src="${f.cartao}" srcset="${f.cartaoSet}"
         sizes="(max-width: 620px) 92vw, (max-width: 1000px) 45vw, 300px"
         alt="${esc(p.nome)}" width="960" height="960"
         ${prioridade ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`
    : '<div style="aspect-ratio:1;display:grid;place-items:center;color:var(--tinta-3)">Sem fotografia</div>';

  return `<a class="prod" href="${u('catalogo/' + p.categoria + '/' + p.slug + '/')}"
    data-categoria="${esc(p.categoria)}" data-ocasioes="${esc(ocasioesDe(p).join(' '))}"
    data-procura="${esc([p.nome, p.resumo, nomeCat(p.categoria)].join(' ').toLowerCase())}">
    <div class="prod__figura" style="aspect-ratio:1">
      ${img}
      ${fs.length > 1 ? `<span class="prod__nf">${ic.foto}${fs.length}</span>` : ''}
    </div>
    <div class="prod__corpo">
      <span class="prod__cat">${esc(nomeCat(p.categoria))}</span>
      <h3 class="prod__nome">${esc(p.nome)}</h3>
      <p class="prod__resumo">${esc(p.resumo)}</p>
      <div class="prod__pe">
        <span class="prod__preco${temPreco(p) ? ' prod__preco--valor' : ''}">${esc(precoOuConsulta(p))}</span>
        <span class="prod__ver">Ver ${ic.dir}</span>
      </div>
    </div>
  </a>`;
}

function cartaoCategoria(c, prioridade = false) {
  /* A imagem do cartão é a primeira fotografia do primeiro produto da categoria
     — não uma imagem escolhida à mão, que teria de ser mantida em dia. */
  const p = produtos.find((x) => x.categoria === c.slug);
  const f = p ? fotos(p)[0] : null;
  const n = contaCat(c.slug);
  return `<a class="cat" href="${u('catalogo/') + '?categoria=' + c.slug}">
    ${f ? `<img src="${f.cartao}" srcset="${f.cartaoSet}" sizes="(max-width: 760px) 78vw, 300px"
        alt="" width="960" height="960" ${prioridade ? '' : 'loading="lazy"'} decoding="async">` : ''}
    <span class="cat__n">${n} ${n === 1 ? 'artigo' : 'artigos'}</span>
    <div class="cat__corpo">
      <h3 class="cat__nome">${esc(c.nome)}</h3>
      ${c.resumo ? `<p class="cat__resumo">${esc(c.resumo)}</p>` : ''}
    </div>
  </a>`;
}

/* A DESCRIÇÃO PARA O GOOGLE: o Google corta-a a ~160 caracteres no meio de uma
   palavra. A das fichas nasce da frase curta que a dona escreve, por isso não
   tem tamanho fixo (26 out 2026: quatro passavam dos 165). Corta-se na última
   palavra inteira antes dos 158, com «…». */
const cortarDescricao = (t) => {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= 160) return s;
  const c = s.slice(0, 158);
  return `${c.slice(0, Math.max(c.lastIndexOf(' '), 100)).replace(/[\s,;:.—–-]+$/, '')}…`;
};

/* ================================================================ páginas === */
function paginaInicial() {
  const destaques = produtos.filter((p) => p.destaque).slice(0, 6);
  const lista = destaques.length ? destaques : produtos.slice(0, 6);
  /* AS FOTOGRAFIAS ESCOLHEM-SE NO PAINEL (definicoes `inicio`, desde 26 out
     2026; antes, quatro artigos escritos aqui). Uma que já não exista dá
     lugar à de sempre: a capa do primeiro em destaque. */
  const ini = def.inicio && typeof def.inicio === 'object' ? def.inicio : {};
  const fotoDe = (c) => (typeof c === 'string' && c ? fotos({ slug: 'inicio', fotos: [c] })[0] : undefined);
  const nomeDaFoto = (c) => produtos.find((p) => Array.isArray(p.fotos) && p.fotos.some((f) => String(f).replace(/^\/+/, '') === c))?.nome;
  const heroArtigo = lista[0];
  const heroFoto = fotoDe(ini.foto) ?? (heroArtigo ? fotos(heroArtigo)[0] : undefined);   // sem artigos no site, sem fotografia
  const heroAlt = (fotoDe(ini.foto) ? nomeDaFoto(ini.foto) : heroArtigo?.nome) ?? def.empresa.nome_comercial;
  const quemFotos = (Array.isArray(ini.fotos) ? ini.fotos : []).map((c) => [fotoDe(c), nomeDaFoto(c) ?? def.empresa.nome_comercial]).filter(([f]) => f).slice(0, 4);

  const corpo = `
<section class="hero">
  <div class="hero__grelha">
    <div class="hero__texto">
      ${linhaDaAssinatura}
      <h1 class="hero__titulo">${comRealce(def.textos.hero_titulo)}</h1>
      <p class="chamada">${esc(def.textos.hero_texto)}</p>
      <div class="hero__acoes">
        <a class="btn btn--cheio" href="${u('catalogo/')}">Ver o catálogo ${ic.seta}</a>
        <a class="btn btn--linha" href="${u('como-encomendar/')}">Como encomendar</a>
      </div>
    </div>
    <figure class="hero__figura" style="margin:0">
      ${heroFoto ? `<img src="${heroFoto.src}" srcset="${heroFoto.srcset}"
        sizes="(max-width: 900px) 92vw, 560px" alt="${esc(heroAlt)}"
        width="1600" height="1600" fetchpriority="high" decoding="async">` : ''}
      <span class="hero__selo">${ic.caixa}${esc(def.textos.portes)}</span>
    </figure>
  </div>
</section>

<section class="secao secao--creme">
  <div class="envolve">
    <div class="secao__topo">
      <div>
        ${emTag('inicio_categorias_linha', 'p', 'class="sobre-linha"')}
        ${emTag('inicio_categorias_titulo', 'h2', 'class="tit-g"')}
      </div>
      <a class="btn btn--fantasma" href="${u('catalogo/')}">Ver tudo ${ic.seta}</a>
    </div>
  </div>
  <div class="prateleira">
    ${catsVisiveis.map((c, i) => cartaoCategoria(c, i < 2)).join('\n    ')}
  </div>
</section>

<section class="secao">
  <div class="envolve">
    <div class="secao__topo">
      <div>
        ${emTag('inicio_destaques_linha', 'p', 'class="sobre-linha"')}
        ${emTag('inicio_destaques_titulo', 'h2', 'class="tit-g"')}
      </div>
      <a class="btn btn--fantasma" href="${u('catalogo/')}">Ver o catálogo ${ic.seta}</a>
    </div>
    <div class="mosaico">
      ${lista.map((p, i) => cartaoProduto(p, { prioridade: i < 3 })).join('\n      ')}
    </div>
  </div>
</section>

<section class="secao secao--creme">
  <div class="envolve">
    <div class="editorial">
      <div class="editorial__texto">
        ${emTag('inicio_quem_linha', 'p', 'class="sobre-linha"')}
        <h2 class="tit-g" style="margin-bottom:1rem">${esc(def.textos.sobre_titulo)}</h2>
        ${textoOpcional('sobre_chamada') ? `<p class="chamada">${esc(textoOpcional('sobre_chamada'))}</p>` : ''}
        <div class="hero__acoes">
          <a class="btn btn--linha" href="${u('sobre/')}">Conhecer-nos ${ic.seta}</a>
        </div>
      </div>
      ${quemFotos.length ? `<div class="editorial__figuras">
        ${quemFotos.map(([f, nome]) => `<div><img src="${f.cartao}" srcset="${f.cartaoSet}" sizes="(max-width: 620px) 92vw, 300px"
                alt="${esc(nome)}" width="960" height="960" loading="lazy" decoding="async"></div>`).join('\n        ')}
      </div>` : ''}
    </div>
  </div>
</section>

<!-- A secção «Como se encomenda» saiu daqui a pedido. Os passos continuam a
     existir, na página /como-encomendar/, que é onde vivem — e para lá se chega
     pelo menu e pelo botão do topo desta página. -->`;

  return pagina({
    pag: '',
    /* OS TÍTULOS COMEÇAM PELA MARCA, «AMMA Creative - …» (o Renato, 23 out 2026,
       como no ithos): é o que se lê primeiro no Google. */
    titulo: `${def.empresa.nome_comercial} - Artigos personalizados para bebés, mamãs e papás`,
    descricao: `Artigos personalizados feitos à mão: bodies de convite a padrinhos, anúncios de gravidez, colares em aço gravados, t-shirts e lembranças. ${PORTES}.`,
    corpo,
    jsonld: [negocioLD, {
      '@context': 'https://schema.org', '@type': 'WebSite',
      /* O nome do site no Google (o que aparece por cima do resultado). */
      name: def.empresa.nome_comercial, alternateName: ['AMMA', 'ammacreative', 'ammacreative.pt'], url: abs(''), inLanguage: 'pt-PT',
      publisher: { '@id': abs('#loja') },
    }],
  });
}

/* Os passos vinham escritos aqui dentro e a cliente não lhes chegava. Passaram
   para `data/definicoes.json` → `passos`, e são editáveis no backoffice: pode
   mudar o texto, mudar a ordem, acrescentar um quarto passo ou ficar por dois.
   O número de colunas ajusta-se sozinho ao que lá estiver.

   O prazo de produção sai a seguir, quando estiver preenchido. Fica de fora dos
   passos de propósito: não é um passo, é uma informação — e, numa venda à
   distância, é das que a alínea g) do n.º 1 do artigo 4.º do Decreto-Lei
   24/2014 obriga a dar antes de o cliente se comprometer. */
function passosEncomenda() {
  const passos = Array.isArray(def.passos) ? def.passos.filter((x) => x && x.titulo) : [];
  if (!passos.length) return '';
  const prazo = typeof def.textos.prazo === 'string' ? def.textos.prazo.trim() : '';
  return `<div class="passos">
    ${passos.map((x) => `<div class="passo"><h3>${esc(x.titulo)}</h3><p>${esc(x.texto || '')}</p></div>`).join('\n    ')}
  </div>${prazo ? `\n  <p class="passos__prazo">${esc(prazo)}</p>` : ''}`;
}

function paginaCatalogo() {
  const ocasioesUsadas = [...new Set(produtos.flatMap(ocasioesDe))]
    .sort((a, b) => OCASIOES[a].localeCompare(OCASIOES[b], 'pt'));

  const corpo = `
<section class="secao" style="padding-top:clamp(1.5rem,4vw,2.5rem)">
  <div class="envolve">
    ${migalhas([{ nome: 'Início', href: '' }, { nome: 'Catálogo' }])}
    <div class="secao__topo">
      <div>
        <p class="sobre-linha" id="rotulo">${produtos.length} artigos</p>
        <h1 class="tit-g">Catálogo</h1>
      </div>
    </div>

    <form class="filtros" id="filtros">
      <fieldset style="border:0;padding:0;margin:0 0 1rem">
        <legend class="sobre-linha" style="margin-bottom:.7rem">Categoria</legend>
        <div class="filtros__fila">
          <button class="ficha" type="button" data-filtro="categoria" data-valor="" aria-pressed="true">Todas</button>
          ${catsVisiveis.map((c) => `<button class="ficha" type="button" data-filtro="categoria" data-valor="${esc(c.slug)}" data-nome="${esc(c.nome)}" aria-pressed="false">${esc(c.curto || c.nome)} <span class="ficha__n">${contaCat(c.slug)}</span></button>`).join('\n          ')}
        </div>
      </fieldset>
      <fieldset style="border:0;padding:0;margin:0">
        <legend class="sobre-linha" style="margin-bottom:.7rem">Ocasião</legend>
        <div class="filtros__fila">
          <button class="ficha" type="button" data-filtro="ocasiao" data-valor="" aria-pressed="true">Todas</button>
          ${ocasioesUsadas.map((o) => `<button class="ficha" type="button" data-filtro="ocasiao" data-valor="${esc(o)}" aria-pressed="false">${esc(OCASIOES[o])}</button>`).join('\n          ')}
        </div>
      </fieldset>
      <div class="filtros__pe">
        <p id="contagem" role="status"><b>${produtos.length}</b> artigos</p>
        <button class="limpar" type="button" id="limpar" hidden>Limpar filtros</button>
      </div>
    </form>

    <div class="mosaico" id="grelha">
      ${produtos.map((p, i) => cartaoProduto(p, { prioridade: i < 4 })).join('\n      ')}
    </div>
    <div class="vazio" id="vazio" hidden>
      <h3>Nada com estes filtros</h3>
      <p>Experimente alargar a pesquisa — ou diga-nos o que procura, que fazemos por medida.</p>
      <div style="margin-top:1.4rem"><a class="btn btn--cheio" href="https://wa.me/${def.contactos.whatsapp}" target="_blank" rel="noopener">${ic.zap} Dizer o que procuro</a></div>
    </div>
  </div>
</section>`;

  return pagina({
    pag: 'catalogo/',
    titulo: `${def.empresa.nome_comercial} - Catálogo de ${produtos.length} artigos personalizados`,
    descricao: 'Todos os nossos artigos personalizados: bodies de convite a padrinhos e anúncio de gravidez, colares e pulseiras em aço gravados, t-shirts, boxes de presente e lembranças.',
    corpo,
    jsonld: [
      migalhasLD([{ nome: 'Início', href: '' }, { nome: 'Catálogo' }]),
      {
        '@context': 'https://schema.org', '@type': 'ItemList',
        name: 'Catálogo AMMA Creative', numberOfItems: produtos.length,
        itemListElement: produtos.map((p, i) => ({
          '@type': 'ListItem', position: i + 1, name: p.nome,
          url: abs(`catalogo/${p.categoria}/${p.slug}/`),
        })),
      },
    ],
  });
}

/* AS PÁGINAS DE CATEGORIA DEIXARAM DE EXISTIR (Agosto de 2026).
   Havia uma página por categoria em /catalogo/<categoria>/ — um título, o texto
   da categoria e o mosaico dos artigos dela. Era uma cópia mais pobre do
   catálogo: quem chegava lá via um subconjunto sem os filtros, e a seguir tinha
   de voltar atrás para procurar noutra categoria.

   O catálogo faz o mesmo trabalho melhor, porque `site.js` lê ?categoria= da
   morada e abre já filtrado. Por isso o que antes ia para a página da categoria
   vai agora para /catalogo/?categoria=<slug>: mesma lista, mais os filtros e a
   contagem por ocasião ao lado.

   O que se perde, dito sem enfeite: quatro páginas indexáveis com títulos
   próprios («Boxes de anúncio de gravidez e convite a padrinhos», «Bodies,
   sweats e t-shirts personalizadas», etc.), e o caminho para quem tem o
   JavaScript desligado — nesse caso /catalogo/?categoria=textil mostra o
   catálogo todo em vez de cinco artigos. As fichas de artigo, que são as
   páginas que interessam para pesquisa, continuam todas lá.

   Os campos `texto`, `titulo_seo` e `descricao_seo` de data/categorias.json
   ficaram sem quem os leia. Não foram apagados de propósito: se um dia estas
   páginas voltarem, o texto ainda está escrito. `nome`, `curto`, `slug` e
   `resumo` continuam a ser usados nos cartões da inicial e nos filtros. */

/* A INFORMAÇÃO DO PRODUTO que a lei pede numa venda à distância, quando a dona
   a preencher no painel (22 out 2026, grupo 1 da auditoria legal, D2 e D4):
   a composição dos têxteis em percentagens (Regulamento (UE) 1007/2011), o
   fabricante com morada e email, a referência e os avisos de segurança
   (Regulamento (UE) 2023/988 — GPSR, art. 19.º) e os tipos de perigo de uma
   mistura como a vela (Regulamento (CE) 1272/2008 — CLP). Cada linha só sai
   se estiver preenchida; sem nenhuma, o bloco não aparece. O que falta
   avisa-se na construção (verificarProduto, em main()), e NUNCA esconde o
   artigo. Lê-se à defesa: um valor com outra forma (gravado à mão) é
   ignorado, e a guarda (.github/regras.mjs) já o diz à dona. */
function infoProduto(p) {
  const lista = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()) : []);
  const f = p.fabricante && typeof p.fabricante === 'object' && !Array.isArray(p.fabricante) ? p.fabricante : {};
  const linhas = [];
  if (textoDe(p.composicao)) linhas.push(['Composição', esc(textoDe(p.composicao))]);
  const fab = [textoDe(f.nome) ? esc(textoDe(f.nome)) : '', textoDe(f.morada) ? esc(textoDe(f.morada)) : '',
    textoDe(f.email) ? `<a href="mailto:${esc(textoDe(f.email))}">${esc(textoDe(f.email))}</a>` : ''].filter(Boolean);
  /* QUEM FAZ (Reg. (UE) 2023/988, art. 19.º): o fabricante que a loja escreveu no artigo ou, nos que ela faz, a loja, com a
     morada e o email que houver nos dados. */
  if (fab.length) linhas.push(['Fabricante', fab.join(' · ')]);
  else linhas.push(['Feito por', [esc(def.empresa.nome_comercial), esc(MORADA_COMPLETA), EMAIL_REAL ? `<a href="mailto:${esc(EMAIL_REAL)}">${esc(EMAIL_REAL)}</a>` : ''].filter(Boolean).join(' · ')]);
  if (textoDe(p.referencia)) linhas.push(['Referência', esc(textoDe(p.referencia))]);
  /* Os avisos que a loja escreveu ou, sem eles, os do que o artigo diz que leva (uma vela, um íman). */
  const queLeva = [p.nome, p.resumo, p.texto].map(textoDe).join(' ');
  const avisos = lista(p.avisos).length ? lista(p.avisos) : [/\bvelas?\b/i.test(queLeva) && avisoDe('vela'), /(^|[^\p{L}])(íman|ímanes|iman|imans)(?![\p{L}])/iu.test(queLeva) && avisoDe('iman')].filter(Boolean);
  if (avisos.length) linhas.push(['Avisos de segurança', `<ul>${avisos.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`]);
  if (lista(p.perigos).length) linhas.push(['Tipos de perigo', `<ul>${lista(p.perigos).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`]);
  if (!linhas.length) return '';
  return `<div class="bloco info-produto">
          <h2>Informação do produto</h2>
          <dl class="info-produto__lista">
            ${linhas.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('\n            ')}
          </dl>
        </div>`;
}

function paginaProduto(p) {
  const fs = fotos(p);
  const c = catDe(p.categoria);
  const relacionados = produtos.filter((x) => x.categoria === p.categoria && x.slug !== p.slug).slice(0, 3);

  const galeria = fs.length ? `
<div class="galeria">
  <!-- Sem view-transition-name: as transições entre páginas foram retiradas.
       A história, incluindo o diagnóstico errado que as tirou, está no
       estilo.css, na secção MOVIMENTO. -->
  <div class="galeria__principal">
    <img id="foto" src="${fs[0].src}" srcset="${fs[0].srcset}" sizes="(max-width: 940px) 92vw, 660px"
         alt="${esc(p.nome)}" width="1600" height="1600" fetchpriority="high" decoding="async">
    <button class="galeria__lupa" type="button" id="abrir-lupa" aria-label="Ver a fotografia em grande">${ic.lupa}</button>
  </div>
  ${/* Nem `role="tablist"` nem `role="tab"`, de propósito. Uma galeria assim não é
        um separador: não há um painel por miniatura, e um `role="tab"` obriga a
        `aria-selected` e a navegação por setas com gestão de `tabindex`, nada
        disso está aqui. São botões, e o estado do que está escolhido diz-se com
        `aria-current`, que é válido num botão e é o que o JS actualiza. */''}
  ${fs.length > 1 ? `<div class="galeria__tiras" role="group" aria-label="Fotografias do artigo">
    ${fs.map((f, i) => `<button class="tira" type="button" data-i="${i}" aria-current="${i === 0}"
      aria-label="Fotografia ${i + 1} de ${fs.length}"><img src="${f.cartao}" alt="" width="96" height="96" loading="lazy" decoding="async"></button>`).join('\n    ')}
  </div>` : ''}
</div>
<dialog class="lupa" id="lupa">
  <div class="lupa__corpo">
    <img id="lupa-img" src="" alt="">
    <button class="lupa__x" type="button" id="lupa-x" aria-label="Fechar">${ic.x}</button>
    ${fs.length > 1 ? `<button class="lupa__nav lupa__nav--ant" type="button" data-passo="-1" aria-label="Anterior">${ic.esq}</button>
    <button class="lupa__nav lupa__nav--seg" type="button" data-passo="1" aria-label="Seguinte">${ic.dir}</button>
    <span class="lupa__conta"><span id="lupa-n">1</span> de ${fs.length}</span>` : ''}
  </div>
</dialog>
<script type="application/json" id="fotos-json">${JSON.stringify(fs.map((f) => ({ src: f.src, srcset: f.srcset })))}</script>`
    : '<div class="galeria__principal" style="display:grid;place-items:center;color:var(--tinta-3)">Sem fotografias</div>';

  const corpo = `
<section class="ficha-prod">
  <div class="envolve">
    ${migalhas([{ nome: 'Início', href: '' }, { nome: 'Catálogo', href: 'catalogo/' },
                { nome: c.nome, href: `catalogo/?categoria=${c.slug}` }, { nome: p.nome }])}
    <div class="ficha-prod__grelha">
      <div>
        ${galeria}

        <div class="bloco">
          <h2>Sobre este artigo</h2>
          ${p.texto.split('\n\n').map((t) => `<p>${esc(t)}</p>`).join('\n          ')}
        </div>

        ${personalizavelDe(p).length ? `<div class="bloco">
          <h2>O que se personaliza</h2>
          <ul class="person">
            ${personalizavelDe(p).map((x) => `<li>${ic.check}<span>${esc(x)}</span></li>`).join('\n            ')}
          </ul>
        </div>` : ''}

        ${infoProduto(p)}

        ${ocasioesDe(p).length ? `<div class="bloco">
          <h2>Costuma dar-se em</h2>
          <div class="filtros__fila">
            ${ocasioesDe(p).map((o) => `<span class="ficha" style="cursor:default">${esc(OCASIOES[o])}</span>`).join('\n            ')}
          </div>
        </div>` : ''}
      </div>

      <aside class="painel">
        <span class="painel__cat">${esc(c.nome)}</span>
        <h1 class="painel__nome">${esc(p.nome)}</h1>
        <p class="painel__resumo">${esc(p.resumo)}</p>
        <p class="painel__preco">${esc(precoOuConsulta(p))}</p>
        ${temPreco(p)
          /* Com preço à vista, sem nota (o Renato, 8 nov 2026: menos texto): o preço é o final (DL 138/90)
             e que o envio se paga à parte (DL 24/2014, art. 4.º, n.º 1, al. e)) diz-se na primeira linha
             da lista de baixo. Sem preço, a nota diz como se chega a ele. */
          ? ''
          : `<p class="painel__nota">O preço depende do que escolher personalizar. Diga-nos o
             que quer e respondemos no mesmo dia.</p>`}
        <div class="painel__acoes">
          <a class="btn btn--cheio" href="https://wa.me/${def.contactos.whatsapp}?text=${encodeURIComponent('Olá! Tenho interesse em: ' + p.nome)}"
             target="_blank" rel="noopener">${ic.zap} Pedir pelo WhatsApp</a>
          <a class="btn btn--linha" href="${esc(def.contactos.instagram)}" target="_blank" rel="noopener">${ic.insta} Mensagem no Instagram</a>
        </div>
        <ul class="person" style="margin-top:1.4rem">
          <li>${ic.caixa}<span>${esc(/acima de/i.test(def.textos.portes) && !/à parte/i.test(def.textos.portes)
            ? `Envio à parte — ${def.textos.portes.charAt(0).toLowerCase()}${def.textos.portes.slice(1)}` : def.textos.portes)}</span></li>
          <li>${ic.check}<span>14 dias para desistir, menos nas peças feitas com o seu nome, frase ou fotografia. <a href="${u('termos/')}#desistir">Saber mais</a></span></li>
          ${textoOpcional('ficha_previa') ? `<li>${ic.relogio}<span>${esc(textoOpcional('ficha_previa'))}</span></li>` : ''}
          ${textoOpcional('ficha_feito') ? `<li>${ic.agulha}<span>${esc(textoOpcional('ficha_feito'))}</span></li>` : ''}
        </ul>
      </aside>
    </div>
  </div>
</section>

${relacionados.length ? `<section class="secao secao--creme">
  <div class="envolve">
    <div class="secao__topo">
      <div>
        <p class="sobre-linha">Da mesma categoria</p>
        <h2 class="tit-m">Também pode gostar</h2>
      </div>
      <a class="btn btn--fantasma" href="${u('catalogo/') + '?categoria=' + c.slug}">Ver ${esc(c.nome.toLowerCase())} ${ic.seta}</a>
    </div>
    <div class="mosaico">
      ${relacionados.map((x) => cartaoProduto(x)).join('\n      ')}
    </div>
  </div>
</section>` : ''}`;

  return pagina({
    pag: `catalogo/${p.categoria}/${p.slug}/`,
    /* SEM «personalizado» colado ao nome. Estava aqui e produzia gramática
       errada: um adjectivo tem de concordar com o nome a que se encosta, e o
       nome do artigo vem do backoffice — pode acabar em masculino, feminino,
       plural ou noutro substantivo. Dava «Pulseira gravada personalizado»,
       «T-shirts de despedida de solteira personalizado», e em quatro artigos
       dizia-o duas vezes: «Saco de pano personalizado personalizado».

       A palavra continua onde pode estar sem concordância: na descrição que o
       Google mostra por baixo do título («Personalizamos a frase, o nome e a
       cor»), no nome de oito artigos que já a trazem, e nas páginas de
       categoria. Um título com um erro de português vale menos do que a palavra
       que o erro trazia. */
    titulo: `${def.empresa.nome_comercial} - ${p.nome}`,
    descricao: `${p.resumo} Personalizamos a frase, o nome e a cor. ${PORTES}.`,
    og: fs.length ? abs(`assets/produtos/${p.slug}/og.jpg`) : undefined,
    corpo,
    jsonld: [
      migalhasLD([{ nome: 'Início', href: '' }, { nome: 'Catálogo', href: 'catalogo/' },
                  { nome: c.nome, href: `catalogo/?categoria=${c.slug}` }, { nome: p.nome }]),
      {
        '@context': 'https://schema.org', '@type': 'Product',
        name: p.nome, description: p.resumo,
        category: c.nome,
        /* A referência e a composição, quando a dona as preencher no painel
           (as mesmas do bloco «Informação do produto»). */
        ...(textoDe(p.referencia) ? { sku: textoDe(p.referencia) } : {}),
        ...(textoDe(p.composicao) ? { material: textoDe(p.composicao) } : {}),
        image: fs.length ? [abs(`assets/produtos/${p.slug}/og.jpg`)] : [],
        brand: { '@type': 'Brand', name: def.empresa.nome_comercial },
        /* Sem preço porque não há preço público. `offers` com um preço inventado
           seria pior do que não ter `offers`: o Google mostra-o na pesquisa. */
        offers: {
          '@type': 'Offer',
          availability: 'https://schema.org/InStock',
          priceCurrency: 'EUR',
          /* Com preço, declara-se o número — é o que faz o Google poder mostrá-lo
             no resultado da pesquisa. Sem preço, declara-se a especificação sem
             valor: inventar um zero aqui seria anunciar «grátis». */
          ...(temPreco(p)
            ? { price: p.preco.toFixed(2),
                priceValidUntil: `${new Date().getFullYear() + 1}-12-31`,
                priceSpecification: {
                  '@type': 'PriceSpecification',
                  price: p.preco.toFixed(2),
                  priceCurrency: 'EUR',
                  valueAddedTaxIncluded: true,
                } }
            : { priceSpecification: {
                  '@type': 'PriceSpecification',
                  valueAddedTaxIncluded: true,
                  description: 'Sob consulta — o preço depende da personalização escolhida.',
                } }),
          seller: { '@id': abs('#loja') },
          areaServed: { '@type': 'Country', name: 'Portugal' },
        },
      },
    ],
  });
}

/* As perguntas do «Como encomendar», da lista do painel (desde 26 out 2026):
   sem pergunta ou sem resposta, não aparece — nem na página nem no Google. */
const perguntasDoSite = () => (Array.isArray(def.perguntas) ? def.perguntas : [])
  .filter((p) => p && typeof p.titulo === 'string' && p.titulo.trim() && paragrafosDe(p.texto).length);

function paginaComoEncomendar() {
  const perguntas = perguntasDoSite();
  const corpo = `
<section class="secao" style="padding-top:clamp(1.5rem,4vw,2.5rem)">
  <div class="envolve">
    ${migalhas([{ nome: 'Início', href: '' }, { nome: 'Como encomendar' }])}
    <div style="max-width:68ch">
      ${emTag('encomendar_linha', 'p', 'class="sobre-linha"')}
      <h1 class="tit-g" style="margin-bottom:1rem">${esc(textoOpcional('encomendar_titulo') || 'Como encomendar')}</h1>
      ${paragrafosDe(textoOpcional('encomendar_texto')).map((t) => `<p class="chamada">${esc(t)}</p>`).join('\n      ')}
    </div>
    <div style="margin-top:clamp(2.5rem,5vw,4rem)">
      ${passosEncomenda()}
    </div>
  </div>
</section>
${perguntas.length ? `
<section class="secao secao--creme">
  <div class="envolve envolve--estreito">
    ${emTag('perguntas_linha', 'p', 'class="sobre-linha"')}
    ${emTag('perguntas_titulo', 'h2', 'class="tit-m" style="margin-bottom:1.6rem"')}
    <div class="texto">
      ${perguntas.map((p) => `<h3>${esc(p.titulo.trim())}</h3>
      ${paragrafosDe(p.texto).map((t) => `<p>${comLigacoes(t)}</p>`).join('\n      ')}`).join('\n\n      ')}
    </div>
  </div>
</section>` : ''}

<section class="secao secao--escura">
  <div class="envolve" style="text-align:center">
    ${emTag('encomendar_fim_linha', 'p', 'class="sobre-linha sobre-linha--claro sobre-linha--centro"')}
    ${emTag('encomendar_fim_titulo', 'h2', 'class="tit-g" style="margin-bottom:1rem"')}
    ${emTag('encomendar_fim_texto', 'p', 'class="chamada" style="margin-inline:auto"')}
    <div style="margin-top:1.8rem;display:flex;gap:.7rem;justify-content:center;flex-wrap:wrap">
      <a class="btn btn--claro" href="https://wa.me/${def.contactos.whatsapp}" target="_blank" rel="noopener">${ic.zap} WhatsApp</a>
      <a class="btn btn--claro" href="${esc(def.contactos.instagram)}" target="_blank" rel="noopener">${ic.insta} Instagram</a>
    </div>
    ${emTag('encomendar_fim_nota', 'p', 'style="margin-top:1.2rem;font-size:.86rem;color:rgba(250,241,232,.7)"')}
  </div>
</section>`;

  return pagina({
    pag: 'como-encomendar/',
    titulo: `${def.empresa.nome_comercial} - Como encomendar`,
    descricao: 'Como se encomenda um artigo personalizado na AMMA Creative: escolher, dizer os detalhes, aprovar a pré-visualização e receber. Sem carrinho, por WhatsApp ou Instagram.',
    corpo,
    jsonld: [
      migalhasLD([{ nome: 'Início', href: '' }, { nome: 'Como encomendar' }]),
      ...(perguntas.length ? [{
        '@context': 'https://schema.org', '@type': 'FAQPage',
        mainEntity: perguntas.map((p) => ({
          '@type': 'Question', name: p.titulo.trim(),
          acceptedAnswer: { '@type': 'Answer', text: paragrafosDe(p.texto).join(' ') },
        })),
      }] : []),
    ],
  });
}

/* A faixa «O que nos importa» do Sobre nós. Saiu do código para os dados em
   Outubro de 2026, quando a cliente quis mudar os títulos e não os encontrava no
   backoffice. Um ponto sem explicação mostra só o título; sem pontos, não há faixa. */
function secaoImporta() {
  const s = def.importa && typeof def.importa === 'object' ? def.importa : {};
  const itens = (Array.isArray(s.itens) ? s.itens : []).filter((i) => String(i?.titulo ?? '').trim());
  if (!itens.length) return '';
  return `
<section class="secao secao--creme">
  <div class="envolve">
    <div style="text-align:center;max-width:60ch;margin:0 auto clamp(2rem,4vw,3rem)">
      ${s.linha ? `<p class="sobre-linha sobre-linha--centro">${esc(s.linha)}</p>` : ''}
      ${s.titulo ? `<h2 class="tit-g">${esc(s.titulo)}</h2>` : ''}
    </div>
    <div class="passos" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">
      ${itens.map((i) => `<div class="passo"><h3>${esc(i.titulo)}</h3>${String(i.texto ?? '').trim() ? `<p>${esc(i.texto)}</p>` : ''}</div>`).join('\n      ')}
    </div>
  </div>
</section>`;
}

function paginaSobre() {
  const corpo = `
<section class="secao" style="padding-top:clamp(1.5rem,4vw,2.5rem)">
  <div class="envolve">
    ${migalhas([{ nome: 'Início', href: '' }, { nome: 'Sobre nós' }])}
    <!-- Sem fotografia desde Outubro de 2026, a pedido da cliente: o texto fica
         numa coluna só, à largura de leitura. -->
    <div class="editorial" style="grid-template-columns:1fr">
      <div class="editorial__texto" style="max-width:62ch">
        ${linhaDaAssinatura}
        <h1 class="tit-g" style="margin-bottom:1.2rem">${esc(def.textos.sobre_titulo)}</h1>
        ${def.textos.sobre_texto.split('\n\n').map((t) => `<p class="chamada">${esc(t)}</p>`).join('\n        ')}
        <div class="hero__acoes">
          <a class="btn btn--cheio" href="${u('catalogo/')}">Ver o catálogo ${ic.seta}</a>
          <a class="btn btn--linha" href="${esc(def.contactos.instagram)}" target="_blank" rel="noopener">${ic.insta} Instagram</a>
        </div>
      </div>
    </div>
  </div>
</section>
${secaoImporta()}`;

  return pagina({
    pag: 'sobre/',
    titulo: `${def.empresa.nome_comercial} - Sobre nós`,
    descricao: 'A AMMA Creative é uma casa pequena que faz artigos personalizados para bebés, mamãs e papás. Cada peça passa pelas nossas mãos.',
    corpo,
    jsonld: [migalhasLD([{ nome: 'Início', href: '' }, { nome: 'Sobre nós' }]), negocioLD],
  });
}

function paginaContactos() {
  const corpo = `
<section class="secao" style="padding-top:clamp(1.5rem,4vw,2.5rem)">
  <div class="envolve">
    ${migalhas([{ nome: 'Início', href: '' }, { nome: 'Contactos' }])}
    <div style="max-width:60ch;margin-bottom:clamp(2rem,4vw,3rem)">
      ${emTag('contactos_linha', 'p', 'class="sobre-linha"')}
      <h1 class="tit-g" style="margin-bottom:1rem">Contactos</h1>
      ${emTag('contactos_texto', 'p', 'class="chamada"')}
    </div>

    <div class="editorial" style="grid-template-columns:1fr">
      <div class="mosaico" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))">
        <div class="painel" style="position:static">
          <span class="painel__cat">Mensagem</span>
          <h2 class="tit-m" style="margin:.4rem 0 .8rem">WhatsApp</h2>
          ${emTag('contactos_whatsapp', 'p', 'class="painel__resumo"')}
          <div class="painel__acoes">
            <a class="btn btn--cheio" href="https://wa.me/${def.contactos.whatsapp}" target="_blank" rel="noopener">${ic.zap} Abrir conversa</a>
          </div>
        </div>
        <div class="painel" style="position:static">
          <span class="painel__cat">Redes</span>
          <h2 class="tit-m" style="margin:.4rem 0 .8rem">Instagram</h2>
          <p class="painel__resumo">${textoOpcional('contactos_instagram') ? `${esc(textoOpcional('contactos_instagram'))} ` : ''}${esc(arrobaInstagram())}</p>
          <div class="painel__acoes">
            <a class="btn btn--linha" href="${esc(def.contactos.instagram)}" target="_blank" rel="noopener">${ic.insta} Ver o Instagram</a>
          </div>
        </div>
        <!-- O ÚNICO sítio do site com o número, e SÓ se houver número: em Outubro de
             2026 a cliente tirou-o e o cartão ficou com o título e sem nada. Em
             texto, sem ligação tel: e sem botão de ligar. O aviso do custo da
             chamada é obrigatório e acompanha-o. -->
        ${def.contactos.telefone_texto ? `<div class="painel" style="position:static">
          <span class="painel__cat">Telefone</span>
          <h2 class="tit-m" style="margin:.4rem 0 .8rem">Telefone</h2>
          <p class="painel__resumo">${telTexto()}<br>
            <small style="color:var(--tinta-2)">${CUSTO_CHAMADA}</small></p>
          <p class="painel__resumo" style="margin-top:.7rem;font-size:.9rem;color:var(--tinta-2)">
            Preferimos mensagem: no WhatsApp ou no Instagram respondemos mais depressa
            e fica tudo escrito — a frase, o nome, o tamanho.</p>
        </div>` : ''}
        <!-- O EMAIL, em texto (DL 7/2004, art. 10.º), desde 22 out 2026: estava
             nos dados e não aparecia em lado nenhum. Só quando existe. -->
        ${EMAIL_REAL ? `<div class="painel" style="position:static">
          <span class="painel__cat">Email</span>
          <h2 class="tit-m" style="margin:.4rem 0 .8rem">Email</h2>
          <p class="painel__resumo"><a href="mailto:${esc(EMAIL_REAL)}">${esc(EMAIL_REAL)}</a></p>
          <p class="painel__resumo" style="margin-top:.7rem;font-size:.9rem;color:var(--tinta-2)">
            Para pedidos sobre os seus dados pessoais, a garantia ou uma reclamação,
            o email deixa tudo escrito.</p>
        </div>` : ''}
      </div>
    </div>
    <!-- Sem «Onde estamos» nem mapa desde Outubro de 2026: a loja não tem porta
         aberta ao público. A morada da sede continua nas páginas legais, que é
         onde a lei a pede (DL 7/2004, art. 10.º). -->
    ${/* A IDENTIFICAÇÃO, numa linha, quando a titular e o NIF verdadeiros
          existirem (hoje são valores de espera, e a linha não sai): a
          auditoria pediu-a nos Contactos ou no rodapé; o rodapé ficou sem ela a
          pedido da cliente, por isso é aqui. */''}${TITULAR_REAL || NIF_REAL ? `<p class="contactos__id">${esc(def.empresa.nome_comercial)}${TITULAR_REAL ? ` · ${esc(TITULAR_REAL)}, empresária em nome individual` : ''}${NIF_REAL ? ` · NIF ${esc(NIF_REAL)}` : ''} · <a href="${u('termos/')}">termos e condições</a></p>` : ''}
  </div>
</section>`;

  return pagina({
    pag: 'contactos/',
    titulo: `${def.empresa.nome_comercial} - Contactos`,
    /* Sem o número aqui. Esta descrição é o que o Google mostra por baixo do
       título nos resultados, e um número à vista num resultado de pesquisa é um
       convite a ligar — que é precisamente o que se quis tirar. Além disso
       obrigaria a levar o aviso do custo da chamada para dentro dos 155
       caracteres da descrição. O número continua na página. */
    descricao: 'Fale com a AMMA Creative por WhatsApp ou Instagram: manda-nos a ideia, uma fotografia ou só uma pergunta.',
    corpo,
    jsonld: [migalhasLD([{ nome: 'Início', href: '' }, { nome: 'Contactos' }]), negocioLD],
  });
}

/* ------------------------------------------- markdown mínimo (páginas legais) */
/* `blocos`: HTML já feito, que entra tal e qual numa linha que seja só
   «{{{nome}}}» — a lista dos destinatários e o bloco dos direitos da política
   de privacidade, gerados pela biblioteca legal-comum (22 out 2026). Um nome
   que não exista pára a construção, em vez de publicar um buraco. */
function marcarDown(md, blocos = {}) {
  const linhas = md.split('\n');
  let html = '', lista = null;
  /* O negrito é convertido ANTES do itálico, senão a regra do itálico come o
     primeiro asterisco de cada par. */
  const inline = (s) => esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<![\w*])\*([^*]+)\*(?![\w*])/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, h) =>
      `<a href="${h.startsWith('http') || h.startsWith('mailto') ? h : u(h)}"${h.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`);

  /* UMA LINHA NÃO É UM PARÁGRAFO. Isto parece um pormenor e não é: os ficheiros
     em `conteudo/` estão escritos com as linhas cortadas aos 80 caracteres, como
     é hábito, e a versão anterior fazia um <p> por cada linha física. O
     resultado, publicado, era isto:

       <p>Contacto: <strong>925 110 570</strong> *(Chamada para a rede</p>
       <p>móvel nacional)*</p>

     ou seja, o negrito e o itálico partiam-se a meio (e apareciam os asteriscos
     em cru ao visitante), as frases quebravam onde calhava, e o aviso do custo
     da chamada deixava de acompanhar o número — que é justamente o que a lei
     manda. Eram quinze parágrafos assim nas três páginas legais.

     Agora acumulam-se as linhas seguidas e só se fecha o parágrafo numa linha em
     branco, num título, numa lista ou num traço — que é como o markdown sempre
     funcionou. As linhas de continuação de um item de lista também vão para o
     item, em vez de saltarem para fora dele. */
  let paragrafo = [], item = null;
  const escoarItem = () => { if (item !== null) { html += `<li>${inline(item)}</li>\n`; item = null; } };
  const escoarParagrafo = () => {
    if (paragrafo.length) { html += `<p>${inline(paragrafo.join(' '))}</p>\n`; paragrafo = []; }
  };
  const fechar = () => { escoarItem(); if (lista) { html += `</${lista}>\n`; lista = null; } };
  const cortar = () => { escoarParagrafo(); fechar(); };

  let tabela = null;
  const escoarTabela = () => {
    if (!tabela || !tabela.length) { tabela = null; return; }
    const [cab, ...corpo] = tabela;
    html += '<div class="tabela-rolar"><table>\n<thead><tr>'
      + cab.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead>\n<tbody>\n'
      + corpo.map((linha) => '<tr>' + linha.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('\n')
      + '\n</tbody>\n</table></div>\n';
    tabela = null;
  };

  for (const l of linhas) {
    const t = l.trim();
    if (!t) { cortar(); continue; }
    let m;
    /* TABELAS. A política de privacidade tem uma — que dado se recolhe, para quê,
       e com que fundamento legal — e sem isto saía em cru, com os `|` à vista, tudo
       colapsado num parágrafo só, porque o laço acumula linhas seguidas. Era a
       página que a lei manda ser clara, e a mais ilegível do site.

       Só o formato que os ficheiros usam: cabeçalho, linha de traços, corpo. Sem
       alinhamento por `:---:`, que aqui não faz falta. */
    if (t.startsWith('|') && t.endsWith('|')) {
      const celulas = (linha) => linha.slice(1, -1).split('|').map((c) => c.trim());
      if (/^\|[\s:|-]+\|$/.test(t)) continue;          // a linha dos traços não se escreve
      if (!tabela) { cortar(); tabela = []; }
      tabela.push(celulas(t));
      continue;
    }
    if (tabela) escoarTabela();

    if ((m = t.match(/^\{\{\{(\w+)\}\}\}$/))) {
      if (!Object.hasOwn(blocos, m[1])) throw new Error(`páginas legais: o bloco {{{${m[1]}}}} não existe. Blocos disponíveis: ${Object.keys(blocos).join(', ')}.`);
      cortar(); html += `${blocos[m[1]]}\n`;
    }
    else if ((m = t.match(/^###\s+(.*)$/))) { cortar(); html += `<h3>${inline(m[1])}</h3>\n`; }
    else if ((m = t.match(/^##\s+(.*)$/))) { cortar(); html += `<h2>${inline(m[1])}</h2>\n`; }
    else if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { cortar(); html += '<hr>\n'; }
    else if ((m = t.match(/^[-*]\s+(.*)$/))) {
      escoarParagrafo(); escoarItem();
      if (lista !== 'ul') { if (lista) html += `</${lista}>\n`; html += '<ul>\n'; lista = 'ul'; }
      item = m[1];
    } else if ((m = t.match(/^\d+\.\s+(.*)$/))) {
      escoarParagrafo(); escoarItem();
      if (lista !== 'ol') { if (lista) html += `</${lista}>\n`; html += '<ol>\n'; lista = 'ol'; }
      item = m[1];
    } else if (item !== null) {
      /* continuação de um item de lista partido em várias linhas */
      item += ' ' + t;
    } else { paragrafo.push(t); }
  }
  cortar();
  escoarTabela();
  fechar();
  return html;
}

/* O QUE VEM DOS DADOS DA LOJA É TEXTO, e nas páginas legais entra no meio de
   Markdown (dez 2026: uma ligação escrita na morada ou na frase dos portes
   virava ligação, e uma que não existe pára a publicação). Os sinais do
   Markdown trocam-se por letras que nenhum texto usa, e voltam a ser eles no
   HTML já feito. */
const SINAIS_MD = '*`[]';
const semMarkdown = (v) => String(v ?? '').replace(/[*`[\]]/g, (c) => String.fromCharCode(0xE000 + SINAIS_MD.indexOf(c)));
const comOsSinais = (html) => html.replace(/[\uE000-\uE003]/g, (c) => SINAIS_MD[c.charCodeAt(0) - 0xE000]);

/* =================================================================== main === */
/* OS AVISOS LEGAIS DA CONSTRUÇÃO (22 out 2026, grupo 1 da auditoria legal).
   Em modo AVISAR, sempre: dizem o que falta e onde se corrige, e a publicação
   segue — num site já no ar, trancar a publicação por um NIF de espera
   deixava a dona sem conseguir publicar o resto (decisão do grupo 4 do plano;
   nos sites novos é «bloquear»). Duas guardas da biblioteca legal-comum:
     · verificarIdentificacao: nome da titular, NIF, morada, email (DL 7/2004,
       art. 10.º). O «000000000» e o «(a confirmar)» aparecem aqui.
     · verificarProduto, por artigo publicado: fabricante, referência, avisos
       (GPSR, art. 19.º), a composição nos têxteis (bodies e têxtil), os tipos
       de perigo quando há uma vela (perigos preenchidos). Um resumo por artigo,
       para 34 artigos não darem 136 linhas.
   No GitHub Actions saem também como anotações da corrida (::warning, poucas,
   e ::notice com a conta), escapadas como a guarda do conteúdo as escapa; o
   que a biblioteca escreve não leva dados do repositório, só nomes de ecrãs e
   de artigos, que passam pelo umaLinha() de sempre.
   O prefixo é «aviso legal:», NUNCA «!!»: o «!!» do registo quer dizer «o
   gerador deixou cair alguma coisa», e o ensaio de ponta a ponta
   (.github/test-guardas.mjs) conta-o como uma falha. */
const ECRAS_IDENTIFICACAO = {
  nome: 'Dados da loja › Dados legais › Nome completo da titular',
  nif: 'Dados da loja › Dados legais › NIF',
  formaJuridica: 'Dados da loja › Dados legais › Forma jurídica',
  email: 'Dados da loja › Contactos › Email',
  telefone: 'Dados da loja › Contactos › Telefone',
  '*': 'Dados da loja › Morada da sede',
};
const umaLinha = (s) => String(s ?? '').replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ').replace(/##\[/g, '## [');
const anotacao = (tipo, titulo, msg) => `::${tipo} title=${titulo}::${umaLinha(msg).replace(/%/g, '%25')}`;
function avisosLegais() {
  const emCI = process.env.GITHUB_ACTIONS === 'true';
  const ident = verificarIdentificacao({
    nome: TITULAR_REAL || def.empresa.denominacao_social,
    formaJuridica: 'eni',
    nif: def.empresa.nif,
    morada: MORADA_COMPLETA,
    email: def.contactos.email,
    telefone: def.contactos.telefone,
  }, { modo: 'avisar', ecra: ECRAS_IDENTIFICACAO });
  if (ident.problemas.length) {
    console.log(`  aviso legal: identificação incompleta (DL 7/2004, art. 10.º) — a publicação segue; os Termos e a Privacidade mostram «(a indicar)» no que falta:`);
    for (const p of ident.problemas) {
      console.log(umaLinha(`     · ${p.campo}: ${p.mensagem}`));
      if (emCI) console.log(anotacao('warning', 'Identificação legal', `${p.campo}: ${p.mensagem}`));
    }
  }
  const incompletos = [];
  for (const p of produtos) {
    const categoria = Array.isArray(p.perigos) && p.perigos.some((x) => typeof x === 'string' && x.trim()) ? 'mistura-clp'
      : eDeTecido(catDe(p.categoria)) ? 'textil' : 'geral';
    /* `aVenda` só com preço: o site é uma montra, e «Sob consulta» é uma
       escolha da loja (o preço combina-se na conversa), não uma falha da ficha. */
    const r = verificarProduto({
      nome: p.nome, preco: p.preco, aVenda: typeof p.preco === 'number', fabricante: p.fabricante, referencia: p.referencia,
      avisos: p.avisos, composicao: p.composicao, perigos: p.perigos,
    }, { categoria, modo: 'avisar' });
    if (r.problemas.length) incompletos.push([p, r.problemas.map((x) => x.campo)]);
  }
  if (incompletos.length) {
    console.log(`  aviso legal: ${incompletos.length} de ${produtos.length} artigos publicados sem a informação do produto completa (GPSR, art. 19.º; têxteis: Reg. 1007/2011) — preenche-se em «Artigos › <artigo> › Informação do produto»; a publicação segue:`);
    for (const [p, campos] of incompletos) console.log(umaLinha(`     · ${p.slug}: falta ${campos.join(', ')}`));
    if (emCI) console.log(anotacao('notice', 'Fichas de produto', `${incompletos.length} de ${produtos.length} artigos sem fabricante, referência, avisos ou composição: ver o registo do passo «Gerar o site»`));
  }
}

function escrever(caminho, html) {
  const destino = join(SAIDA, caminho);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, html, 'utf8');
}

/* Que ficheiros de assets/produtos vão para o ar.
   O site serve as variantes -480/-960/-1600 e o cartão og.jpg. O ORIGINAL nunca
   é usado — mas era copiado à mesma, e são 40 MB de fotografias de 4096 px com
   os metadados do telemóvel dentro, incluindo coordenadas de GPS. Fica no
   repositório, para a biblioteca do backoffice o mostrar; deixa de ser publicado. */
const VARIANTE = /-(?:480|960|1600)\.webp$/;
const naoPublicados = [];
function publicavel(origem) {
  const rel = relative(RAIZ, origem).split(sep).join('/');
  if (!rel.startsWith('assets/produtos/')) return true;
  const nome = rel.split('/').pop();
  if (!nome.includes('.')) return true;                    // é pasta
  if (nome === 'og.jpg' || VARIANTE.test(nome)) return true;
  const base = nome.replace(/\.[a-z0-9]+$/i, '');
  const dir = dirname(origem);
  const tem = existsSync(dir) && readdirSync(dir).includes(`${base}-1600.webp`);
  if (tem) naoPublicados.push(rel);
  return !tem;
}

/* AS FOTOGRAFIAS PREPARAM-SE NO PAINEL desde 4 de Outubro de 2026. Havia aqui
   uma página, /preparar-fotos/, porque o Pages CMS recusava fotografias acima
   de ~3,37 MB com um «413» da Vercel sem explicação; o painel
   (backoffice.ammacreative.pt) reduz cada fotografia no navegador antes de a
   enviar, e a página deixou de ter uso. O endereço estava escrito no texto de
   ajuda do backoffice antigo, por isso não morre: leva ao painel. O
   /reduzir-fotos/ (o nome de umas horas, em Agosto) também. */
const PARA_O_PAINEL = ['preparar-fotos/', 'reduzir-fotos/'];
function paginaParaOPainel() {
  return `<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="robots" content="noindex, nofollow">
<title>As fotografias preparam-se no painel</title>
<meta http-equiv="refresh" content="0; url=${PAINEL}">
<style>body{font-family:system-ui,sans-serif;background:#FAF1E8;color:#2B1810;
display:grid;place-items:center;min-height:100svh;margin:0;padding:1.5rem;text-align:center}
a{color:#602601}</style>
</head>
<body>
<p>As fotografias preparam-se agora no painel, sozinhas.<br><a href="${PAINEL}">Abrir o painel</a></p>
<script>location.replace(${JSON.stringify(PAINEL)});</script>
</body>
</html>
`;
}

function main() {
  /* Uma categoria escrita à mão num artigo, com um erro de letra ou já apagada,
     não dá erro nenhum: o gerador escreve calmamente uma página em
     /catalogo/<o-que-lá-estiver>/ — sem ligação de sítio nenhum, sem página de
     categoria, e dentro do sitemap. Fica escondida até alguém dar por ela. */
  const conhecidas = new Set(categorias.map((c) => c.slug));
  const orfaos = produtos.filter((p) => !conhecidas.has(p.categoria));
  if (orfaos.length) {
    throw new Error('artigos com uma categoria que não existe:\n' +
      orfaos.map((p) => `  ${p.slug}: "${p.categoria}"`).join('\n'));
  }

  /* OS DADOS QUE A LEI OBRIGA NÃO PODEM SAIR EM SILÊNCIO. Em Agosto de 2026
     alguém abriu «Dados da loja» no backoffice e gravou com a morada em branco.
     O Pages CMS não guarda campos de texto vazios: apagou as chaves. O gerador
     escreveu `undefined` — que o `esc()` transforma em nada —, o CI passou verde
     nas quatro verificações que tem, e o site foi publicado sem morada no rodapé
     e na página de contactos. Ninguém deu por isso a não ser por acaso.

     O DL 7/2004 art. 10 obriga a morada geográfica e a identificação. Portanto:
     em falta, a construção morre. Vale mais o site ficar na versão anterior do
     que ir para o ar sem o que a lei manda.

     Repare-se no que NÃO está aqui: o NIF é verificado por existir, não por ser
     válido — está lá um `000000000` de propósito, à espera do número verdadeiro,
     e transformar isso em erro fatal trancaria a publicação hoje. */
  const OBRIGATORIOS = [
    ['local.morada', 'Dados da loja › Onde estão › Rua'],
    ['local.codigo_postal', 'Dados da loja › Onde estão › Código postal'],
    ['local.localidade', 'Dados da loja › Onde estão › Localidade'],
    ['local.concelho', 'Dados da loja › Onde estão › Concelho'],
    ['local.pais', 'Dados da loja › Onde estão › País'],
    ['empresa.nome_comercial', 'Dados da loja › A empresa › Nome comercial'],
    ['empresa.nif', 'Dados da loja › A empresa › NIF'],
    /* Estes três não são exigência da lei, são exigência do código: apagá-los
       rebentava a construção com um `TypeError` cru — «Cannot read properties of
       undefined» — que não diz a ninguém o que fazer. Descobertos apagando uma a
       uma as 26 chaves de definicoes.json e vendo o que acontecia; foram os
       únicos três de 26. O Pages CMS APAGA a chave quando o campo fica vazio, por
       isso o cenário é a distância de um campo limpo sem querer. */
    ['textos.sobre_texto', 'Dados da loja › Textos › Texto do «Sobre nós»'],
    ['textos.portes', 'Dados da loja › Textos › Frase dos portes'],
    ['contactos.whatsapp', 'Dados da loja › Contactos › WhatsApp'],
  ];
  const valorEm = (caminho) => caminho.split('.').reduce((o, k) => (o == null ? o : o[k]), def);
  const emFalta = OBRIGATORIOS
    .filter(([caminho]) => {
      const v = valorEm(caminho);
      return v == null || String(v).trim() === '';
    })
    .map(([caminho, onde]) => `  ${caminho}  →  ${onde}`);

  /* Um canal de contacto, pelo menos. O WhatsApp serve (CJEU C-649/17: não há
     obrigação de manter linha telefónica, mensagens instantâneas bastam), mas
     zero canais não serve de forma nenhuma. */
  if (!def.contactos?.whatsapp && !def.contactos?.email && !def.contactos?.telefone) {
    emFalta.push('  contactos  →  Dados da loja › Contactos: é preciso pelo menos um (WhatsApp, email ou telefone)');
  }

  if (emFalta.length) {
    throw new Error(
      'faltam dados sem os quais não se publica:\n' +
      emFalta.join('\n') +
      '\n\nA morada, a localidade, o concelho, o país, o nome comercial e o NIF são ' +
      'exigência do DL 7/2004 art. 10. Os restantes são exigência do site: sem eles ' +
      'há páginas que não se conseguem escrever.' +
      '\n\nSe isto apareceu depois de alguém gravar no backoffice, o mais provável é ' +
      'ter-se gravado o formulário com campos em branco — o Pages CMS apaga as chaves ' +
      'vazias em vez de as deixar vazias. Os valores anteriores estão no histórico do git.');
  }

  avisosLegais();

  rmSync(SAIDA, { recursive: true, force: true });
  mkdirSync(SAIDA, { recursive: true });
  cpSync(join(RAIZ, 'assets'), join(SAIDA, 'assets'), { recursive: true, filter: publicavel });

  if (existsSync(join(RAIZ, 'CNAME'))) cpSync(join(RAIZ, 'CNAME'), join(SAIDA, 'CNAME'));
  /* O /favicon.ico, que o Google e os browsers pedem à raiz, e a prova de que
     o site é nosso no Search Console (conta do Renato, 23 out 2026) — o ficheiro
     tem de ficar para a validação se manter. */
  cpSync(join(RAIZ, 'assets/img/favicon.ico'), join(SAIDA, 'favicon.ico'));
  writeFileSync(join(SAIDA, 'googleaf407b74814457e5.html'), 'google-site-verification: googleaf407b74814457e5.html');

  escrever('index.html', paginaInicial());
  escrever('catalogo/index.html', paginaCatalogo());
  escrever('como-encomendar/index.html', paginaComoEncomendar());
  escrever('sobre/index.html', paginaSobre());
  escrever('contactos/index.html', paginaContactos());
  for (const p of produtos) escrever(`catalogo/${p.categoria}/${p.slug}/index.html`, paginaProduto(p));
  for (const de of PARA_O_PAINEL) escrever(`${de}index.html`, paginaParaOPainel());

  /* páginas legais, em markdown */
  for (const [ficheiro, destino] of Object.entries({
    'privacidade.md': 'privacidade/index.html',
    'termos.md': 'termos/index.html',
    'resolucao-de-litigios.md': 'resolucao-de-litigios/index.html',
  })) {
    const caminho = join(RAIZ, 'conteudo', ficheiro);
    if (!existsSync(caminho)) continue;
    const bruto = readFileSync(caminho, 'utf8');
    const [, cab, cru] = bruto.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? [null, '', bruto];

    /* OS CONTACTOS NÃO SE ESCREVEM À MÃO NOS TEXTOS LEGAIS. Em Agosto de 2026 o
       número de WhatsApp mudou nos dados e ficou o antigo escrito nos três
       ficheiros de conteudo/ — ou seja, as páginas onde a lei manda estar um
       canal de contacto a funcionar passaram a apontar para um canal morto, e
       durante uma hora ninguém viu. O gerador não podia ver: para ele aquilo
       era texto.

       Agora sai daqui. Se um marcador não tiver valor, a construção morre em
       vez de publicar um link vazio numa página legal. */
    const MARCADORES = {
      whatsapp: semMarkdown(def.contactos.whatsapp),
      telefone: semMarkdown(def.contactos.telefone_texto),
      /* O INSTAGRAM (dez 2026): estava escrito à mão nas três páginas legais, e
         ficava o antigo quando a dona o mudasse. Sem nenhum, ou com o que não é
         um endereço (só escrito à mão: o painel não deixa), não pára a
         publicação, como no resto do site. */
      instagram: urlHttps(def.contactos.instagram) ? semMarkdown(def.contactos.instagram) : 'https://www.instagram.com/',
      conta_instagram: semMarkdown(arrobaInstagram()),
      /* O EMAIL, O NIF E O NOME DA TITULAR (22 out 2026): até aqui o NIF e a
         titular estavam escritos à mão nos Termos como «(a indicar)», e o
         email, que já estava nos dados, não aparecia em lado nenhum. Agora
         saem dos dados — o NIF e a titular só quando são os verdadeiros (ver
         NIF_REAL e TITULAR_REAL), senão fica «(a indicar)», que é o que lá
         estava, e a construção avisa (avisosLegais). */
      email: semMarkdown(EMAIL_REAL),
      nif: NIF_REAL || '(a indicar)',
      titular: semMarkdown(TITULAR_REAL) || '(a indicar)',
      nome_comercial: semMarkdown(def.empresa.nome_comercial),
      custo_chamada: CUSTO_CHAMADA,
      /* A MORADA TAMBÉM NÃO, e por uma razão que se descobriu da pior maneira:
         em Agosto de 2026 a morada foi apagada no backoffice e saiu do rodapé e
         da página de contactos — mas CONTINUOU publicada nas três páginas legais,
         porque lá estava escrita à mão. Quem a apagou não podia saber disso, e
         quem lê o backoffice não tem como adivinhar que há cópias.

         Seja para a mudar ou para a tirar, tem de haver um só sítio onde se mexe. */
      morada: semMarkdown(def.local.morada),
      morada_completa: semMarkdown(MORADA_COMPLETA),
      /* E a frase dos portes dos Termos, que a dona muda em «Textos do site»
         (21 out 2026: estava escrita à mão, e ficava a antiga). */
      portes: semMarkdown(PORTES),
      /* Os prazos e as frases da política de privacidade, da biblioteca
         legal-comum (os mesmos em todos os sites): escritos uma vez, lá. */
      prazo_contactos: prazos.pedidosDeContacto.texto,
      prazo_encomendas: prazos.encomendas.texto,
      prazo_registos: prazos.registosTecnicos.texto,
      frase_repositorio: FRASE_REPOSITORIO_PUBLICO,
      frase_fotografias: FRASE_FOTOGRAFIAS,
      frase_meta: frasePaginaMeta({ instagram: true }),
    };
    /* Linha a linha. Um marcador com «?» ({{email?}}, {{telefone?}}) é
       OPCIONAL: sem valor, a LINHA inteira sai (é uma linha de lista, «- **Email:**
       …»), em vez de publicar «Email:» com nada à frente. Um marcador sem «?»
       e sem valor pára a construção, como sempre. Uma linha que é só um bloco
       {{{nome}}} passa intacta: é o marcarDown() que a resolve. */
    const md = cru.split('\n').map((linha) => {
      if (/^\s*\{\{\{\w+\}\}\}\s*$/.test(linha)) return linha;
      const opcionais = [...linha.matchAll(/\{\{(\w+)\?\}\}/g)].map((m) => m[1]);
      if (opcionais.some((chave) => !MARCADORES[chave])) return null;
      return linha.replace(/\{\{(\w+)\??\}\}/g, (_, chave) => {
        const v = MARCADORES[chave];
        if (!v) {
          throw new Error(
            `${caminho}: o marcador {{${chave}}} não tem valor em data/definicoes.json. ` +
            `Marcadores disponíveis: ${Object.keys(MARCADORES).join(', ')}.`);
        }
        return v;
      });
    }).filter((l) => l !== null).join('\n');
    /* Os blocos de HTML da política de privacidade, da biblioteca: os
       destinatários reais dos dados — o alojamento e o DNS (Cloudflare), o
       email (Gmail) e o WhatsApp e o Instagram (Meta), com a
       base de cada transferência para fora da UE — e os direitos, com o email
       e o prazo de um mês. Sem email não há direitosHtml(): fica a lista dos
       direitos da biblioteca com os contactos de sempre. */
    const BLOCOS = {
      destinatarios: destinatariosHtml({ alojamento: 'cloudflare', dns: 'cloudflare', email: 'google', whatsapp: true, instagram: true, manutencao: { nome: 'R-Digital' } }, { formato: 'lista' }),
      /* Os 14 dias (DL 24/2014, arts. 10.º a 17.º), da biblioteca: o que tem, o que não tem e o formulário. */
      livre_resolucao: `<p id="desistir">${esc(LIVRE_RESOLUCAO)}</p>\n<p>${esc(SEM_LIVRE_RESOLUCAO_PERSONALIZADO)}</p>`,
      formulario: `<pre class="formulario">${esc(EMAIL_REAL && TITULAR_REAL ? formularioLivreResolucao({ nome: TITULAR_REAL, morada: MORADA_COMPLETA, email: EMAIL_REAL }) : FORMULARIO_LIVRE_RESOLUCAO.replace(/\[nome, endereço[^\]]*\]/, () => [def.empresa.nome_comercial, MORADA_COMPLETA, EMAIL_REAL].filter(Boolean).join(', ')))}</pre>`,
      direitos: EMAIL_REAL ? direitosHtml({ email: EMAIL_REAL }) : `<div class="direitos" lang="pt">
<p>Pode exercer os seus direitos por mensagem, pelos contactos acima. Respondemos no prazo de um mês (RGPD, art. 12.º, n.º 3).</p>
<ul>
${DIREITOS.map((d) => `<li><strong>${esc(d.nome)}</strong>: ${esc(d.descricao)}</li>`).join('\n')}
</ul>
<p>Se achar que o tratamento não cumpre a lei, pode reclamar à Comissão Nacional de Proteção de Dados: <a href="${CNPD_URL}" target="_blank" rel="noopener">cnpd.pt</a>.</p>
</div>`,
    };
    const meta = Object.fromEntries(cab.split('\n').filter(Boolean)
      .map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
    escrever(destino, pagina({
      pag: destino.replace('index.html', ''),
      titulo: `${meta.titulo} | ${def.empresa.nome_comercial}`,
      descricao: meta.descricao ?? meta.titulo,
      /* As páginas legais ficam fora do Google (mas as ligações seguem-se): no
         Google, a loja, o catálogo, os artigos, o Sobre nós e os contactos. */
      foraDoGoogle: true,
      corpo: `<section class="secao" style="padding-top:clamp(1.5rem,4vw,2.5rem)"><div class="envolve envolve--estreito">
        ${migalhas([{ nome: 'Início', href: '' }, { nome: meta.titulo }])}
        <h1 class="tit-g" style="margin-bottom:1.5rem">${esc(meta.titulo)}</h1>
        <article class="texto">${comOsSinais(marcarDown(md, BLOCOS))}</article>
      </div></section>`,
    }));
  }

  /* sitemap, robots, 404 */
  const urls = ['', 'catalogo/', 'como-encomendar/', 'sobre/', 'contactos/',
    ...produtos.map((p) => `catalogo/${p.categoria}/${p.slug}/`)];   // as legais ficam fora (noindex)
  const hoje = new Date().toISOString().slice(0, 10);
  escrever('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((p) => `  <url><loc>${abs(p)}</loc><lastmod>${hoje}</lastmod></url>`).join('\n')}
</urlset>
`);
  escrever('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${abs('sitemap.xml')}\n`);
  escrever('404.html', pagina({
    pag: '404.html', titulo: `Página não encontrada | ${def.empresa.nome_comercial}`,
    descricao: 'A página que procura não existe.',
    corpo: `<section class="secao"><div class="envolve vazio">
      <p class="sobre-linha sobre-linha--centro">Erro 404</p>
      <h1 class="tit-g" style="margin-bottom:1rem">Não encontrámos esta página</h1>
      <p>Pode ter sido removida, ou o endereço está errado.</p>
      <div style="margin-top:1.6rem"><a class="btn btn--cheio" href="${u('catalogo/')}">Ver o catálogo ${ic.seta}</a></div>
    </div></section>`,
  }));
  /* As páginas de reencaminhamento. Três mecanismos ao mesmo tempo, porque
     cada um cobre um caso que os outros não cobrem: o `canonical` diz ao Google
     qual é a página verdadeira, o `meta refresh` leva lá o visitante mesmo sem
     JavaScript, e o `location.replace` leva-o mais depressa e sem deixar o
     endereço morto no histórico — senão o botão «voltar» trá-lo outra vez para
     aqui e fica preso.

     SEM `noindex`. Estava aqui e saiu: `noindex` e `canonical` na mesma página
     são instruções contraditórias — um diz «não indexes isto» e o outro diz «a
     página a valer é aquela». O risco é o Google consolidar o `noindex` PARA a
     página de destino, que é precisamente a que se quer ver nos resultados. Um
     `meta refresh` a 0 segundos já é tratado como reencaminhamento permanente e
     estas páginas não são indexadas de qualquer maneira; e estão fora do
     sitemap.

     OS ENDEREÇOS ANTIGOS NUNCA PARAM A PUBLICAÇÃO (4 out 2026). Esta lista é
     histórico, e a dona mexe no que ela aponta sem saber que ela existe: muda
     a categoria de um artigo (e o endereço dele com ela), cria um artigo num
     endereço que já foi de outro, despublica um destino. Até aqui os dois
     primeiros rebentavam a construção — «para uma página que não existe»,
     «taparia uma página verdadeira» — e NADA do que ela gravasse a seguir ia
     ao ar, com um passo falhado e sem explicação (a revisão do servidor do
     painel apanhou-o: o painel gravava, a guarda do CI deixava passar, e o
     gerador parava). Agora:
       · uma página verdadeira ganha sempre a um endereço antigo, que salta;
       · o destino é a página, se existe; se é a ficha de um artigo, o endereço
         de HOJE desse artigo (pelo slug, que nunca muda — a categoria pode ter
         mudado), ou o catálogo se ele estiver despublicado; se é outro
         endereço da lista, o destino final dele; senão, o catálogo.
     Tudo se decide ANTES de escrever a primeira (a lista lê as páginas que
     existem, e uma página de reencaminhamento escrita a meio enganava as
     contas). O que não bate certo diz-se na consola, com «~», e a bateria
     .github/test-guardas.mjs exige que com os dados do repositório não haja
     nenhum: uma gralha na lista apanha-se lá, e não com o site parado. */
  const porSlug = new Map(todos.map((p) => [p.slug, p]));
  const fontes = new Map(REENCAMINHAR);
  const existe = (pag) => existsSync(join(SAIDA, pag, 'index.html'));
  const desviados = [];
  const resolver = (de, para0) => {
    let para = para0;
    for (let passos = 0; passos < REENCAMINHAR.length + 1; passos++) {
      if (existe(para)) return para;
      const m = /^catalogo\/[^/]+\/([^/]+)\/$/.exec(para);
      const p = m ? porSlug.get(m[1]) : undefined;
      if (p) {
        const hoje = `catalogo/${p.categoria}/${p.slug}/`;
        if (p.publicado !== false && existe(hoje)) {
          if (hoje !== para0) desviados.push(`${de} -> ${para0}: o artigo está agora em ${hoje}`);
          return hoje;
        }
        desviados.push(`${de} -> ${para0}: o artigo está despublicado — vai para o catálogo`);
        return 'catalogo/';
      }
      if (fontes.has(para) && fontes.get(para) !== para) { para = fontes.get(para); continue; }
      break;
    }
    desviados.push(`${de} -> ${para0}: o destino não existe — vai para o catálogo`);
    return 'catalogo/';
  };
  const aEscrever = [];
  for (const [de, paraOriginal] of REENCAMINHAR) {
    if (existe(de)) { desviados.push(`${de}: há uma página verdadeira neste endereço — fica a página`); continue; }
    aEscrever.push([de, resolver(de, paraOriginal)]);
  }
  /* UM ARTIGO RESPONDE EM TODAS AS CATEGORIAS (5 out 2026). A categoria faz
     parte do endereço, e a dona muda-a no painel: a 4 out o Sweat «LOVE»
     passou de Lembranças para Têxtil, e /catalogo/lembrancas/sweat-love/ — o
     endereço que andava partilhado no WhatsApp — passou a dar 404. O slug
     nunca muda e é único, por isso «este slug noutra categoria» só pode ser o
     mesmo artigo: cada um ganha uma página de reencaminhamento em cada uma das
     outras categorias, para a ficha dele (ou para o catálogo, se estiver
     despublicado — e então também no endereço dele, que deixou de ter
     página). Sem lista para manter e sem ninguém ter de se lembrar; a lista
     REENCAMINHAR e as páginas verdadeiras ganham sempre. Fora do sitemap,
     como as outras. Um endereço com espaços ou letras fora do ASCII (de um
     ficheiro feito à mão; a guarda já escondeu o artigo) não ganha nenhuma: o
     site não o serve, e o preparar-cloudflare.sh parava a publicação. */
  const tratados = new Set(aEscrever.map(([de]) => de));
  for (const p of todos) {
    if (!/^[A-Za-z0-9._~-]+$/.test(p.slug)) continue;
    const ficha = `catalogo/${p.categoria}/${p.slug}/`;
    const para = p.publicado !== false && existe(ficha) ? ficha : 'catalogo/';
    for (const c of categorias) {
      const de = `catalogo/${c.slug}/${p.slug}/`;
      if (de === para || existe(de) || fontes.has(de) || tratados.has(de)) continue;
      tratados.add(de);
      aEscrever.push([de, para]);
    }
  }
  /* A visita conta-se aqui, antes do salto: a página nova já só veria este site como origem. */
  for (const [de, para] of aEscrever) {
    const destino = u(para);
    escrever(`${de}index.html`, `<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Mudámos esta página</title>
<link rel="canonical" href="${abs(para)}">
<meta http-equiv="refresh" content="0; url=${destino}">
<style>body{font-family:system-ui,sans-serif;background:#FAF1E8;color:#2B1810;
display:grid;place-items:center;min-height:100svh;margin:0;padding:1.5rem;text-align:center}
a{color:#602601}</style>
</head>
<body>
<p>Este artigo mudou de sítio.<br><a href="${destino}">Continuar para a página nova</a></p>
<script>try { if (!navigator.webdriver) navigator.sendBeacon('/visita', JSON.stringify({ c: location.pathname, o: document.referrer ? new URL(document.referrer).hostname : '' })); } catch (e) {}
location.replace(${JSON.stringify(destino)});</script>
</body>
</html>
`);
  }

  writeFileSync(join(SAIDA, '.nojekyll'), '');

  console.log('gerado em _site/');
  console.log(`  ${produtos.length} produtos em ${categorias.length} categorias`);
  console.log(`  ${urls.length} páginas no sitemap`);
  if (REENCAMINHAR.length) console.log(`  ${REENCAMINHAR.length} endereço(s) antigo(s) a reencaminhar, e ${tratados.size - aEscrever.filter(([de]) => fontes.has(de)).length} de artigos noutras categorias`);
  if (desviados.length) {
    console.log(`  ${desviados.length} endereço(s) antigo(s) que não seguem a lista à letra:`);
    desviados.forEach((d) => console.log(`  ~ ${d}`));
  }
  console.log(`  base: ${BASE || '/'}   site: ${SITE}`);
  if (naoPublicados.length) {
    console.log(`  ${naoPublicados.length} originais ficaram fora do site (o site usa as variantes)`);
  }
}

main();
