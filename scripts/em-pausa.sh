#!/usr/bin/env bash
# O SITE EM PAUSA. Corre no CI, depois do «Preparar para a Cloudflare», quando o EM_PAUSA do
# .github/workflows/publicar.yml está em «sim». Uso: scripts/em-pausa.sh _site _previa
#
#   _previa  o site inteiro, tal como iria para o domínio, mais o cabeçalho que o tira das pesquisas. Vai
#            para o Worker amma-creative-previa (workers.dev): é lá que a dona vê o que muda no painel.
#   _site    o que vai para ammacreative.pt: a página de em-pausa/ em vez de todas as outras. FICAM os
#            assets/ (o painel mostra as fotografias a partir de ammacreative.pt/assets/produtos/), o
#            robots.txt, o sitemap.xml e a prova do Search Console.
#
# As moradas das outras páginas vão para a raiz com um 302, que é TEMPORÁRIO: o Google guarda-as e
# volta a lê-las quando o site abrir. Um 301, um 404 ou um «noindex» tirava-as dos resultados.
set -euo pipefail
SITE="${1:?uso: scripts/em-pausa.sh <site> <previa>}"
PREVIA="${2:?uso: scripts/em-pausa.sh <site> <previa>}"
PAGINA="$(cd "$(dirname "$0")/.." && pwd)/em-pausa/index.html"
test -f "$PAGINA"         || { echo "::error title=Pausa::Falta o em-pausa/index.html."; exit 1; }
test -f "$SITE/index.html" || { echo "::error title=Pausa::Falta o index.html em ${SITE}."; exit 1; }
test ! -e "$PREVIA"        || { echo "::error title=Pausa::Já existe ${PREVIA}."; exit 1; }

cp -R "$SITE" "$PREVIA"
# O _headers acaba no bloco «/*», e a linha junta-se a ele: um segundo «/*» apagava o primeiro.
test "$(grep '^/' "$PREVIA/_headers" | tail -1)" = '/*' || { echo "::error title=Pausa::O _headers já não acaba no bloco «/*»."; exit 1; }
printf '  X-Robots-Tag: noindex, nofollow\n' >> "$PREVIA/_headers"

cd "$SITE"
PASTAS="$(find . -mindepth 1 -maxdepth 1 -type d ! -name assets | sed 's|^\./||' | LC_ALL=C sort)"
{
  echo "# Site em pausa: gerado por scripts/em-pausa.sh no CI — não editar à mão."
  echo "/ /index.html 200"
  find . -maxdepth 1 -name 'google*.html' | sed 's|^\./||; s|\.html$||' | awk '{ print "/" $0 " /" $0 ".html 200" }'
  printf '%s\n' "$PASTAS" | awk '$0 != "" { print "/" $0 " / 302"; print "/" $0 "/* / 302" }'
} > _redirects
printf '%s\n' "$PASTAS" | while IFS= read -r p; do if [ -n "$p" ]; then rm -rf "./$p"; fi; done
cp "$PAGINA" index.html
cp "$PAGINA" 404.html

SOBRAM="$(find . -name '*.html' ! -path ./index.html ! -path ./404.html ! -path './google*.html')"
test -z "$SOBRAM" || { echo "::error title=Pausa::Ficaram páginas do site: ${SOBRAM//$'\n'/ }"; exit 1; }
echo "em pausa: $(grep -c '^/' _redirects) regras; a pré-visualização tem $(find "$OLDPWD/$PREVIA" -name '*.html' | wc -l | tr -d ' ') páginas"
