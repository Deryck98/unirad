#!/bin/sh
# Monta a pasta "publicar" (página + bibliotecas). A pasta "exame" vem do preparar_exame.py e NÃO vai para o repositório.
set -e; cd "$(dirname "$0")"
npm i --no-save --no-package-lock --prefix . @cornerstonejs/core@5.29.5 @cornerstonejs/codec-charls@1.2.8 esbuild
rm -rf ../publicar; cp -r ../pagina ../publicar; mkdir -p ../publicar/lib
npx esbuild ent.js --bundle --format=iife --global-name=Cornerstone --minify --alias:xmlbuilder2=./vazio.js --outfile=../publicar/lib/cornerstone-core.js
cp node_modules/@cornerstonejs/codec-charls/dist/charlswasm_decode.js node_modules/@cornerstonejs/codec-charls/dist/charlswasm_decode.wasm node_modules/@cornerstonejs/codec-charls/dist/charlsjs_decode.js ../publicar/lib/
