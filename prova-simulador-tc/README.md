# Prova de conceito: simulador de TC

Página isolada, fora do app. Não usa o `sw.js`, o banco nem o R2. **Não mesclar na `main`**: a pasta do repositório é publicada junto com o app.

- `pagina/`: a página. `testes/simulador.cjs`: testes. `../previas/simulador-tc/`: capturas.
- `preparo/preparar_exame.py`: transforma os DICOM em blocos JPEG-LS sem perda. `preparo/montar.sh`: junta as bibliotecas.
- O exame **não** fica no repositório.

## Etapa 1: topograma, marcação e cortes
- `pagina/marcacao.js`: topograma e marcação com o dedo. `pagina/app.js`: os cortes, o MPR e o 3D saem do exame no plano marcado (`gradeMarcada`).
- Regra mostrada na tela: AAPM, Adult Routine Head CT v2.0 (2016). Sem margens de acerto e sem nota (decisão para a etapa 2).
- `testes/marcacao.cjs`: partes `dedo` e `cortes`, em 390x664 e 360x640. Capturas em `../previas/simulador-tc-etapa1/`.
- `preparo/para_texto.py`: monta a pasta para endereços que não aceitam `.bin`.
- O topograma é calculado somando os cortes do próprio exame; não é a imagem original do aparelho.

## Exame
TC de crânio sem contraste, coleção CPTAC-CM, caso C3L-06715, séries "Head 0.5" e "Bone 0.5", baixadas do NCI Imaging Data Commons (v26). Licença CC BY 4.0.
- `1.3.6.1.4.1.14519.5.2.1.2099.3159.306746577371575917709022539473`
- `1.3.6.1.4.1.14519.5.2.1.2099.3159.169357095716491185890496091854`

Citação: National Cancer Institute Clinical Proteomic Tumor Analysis Consortium (CPTAC). *CPTAC-CM*. The Cancer Imaging Archive. https://doi.org/10.7937/K9/TCIA.2018.ODU24GZE

Mudanças: média de 3 cortes de 0,3 mm (passo de 0,9 mm), apoio de cabeça apagado, os primeiros 8 mm de baixo do pescoço retirados. O rosto já vem removido da origem.

## Bibliotecas
Cornerstone3D 5.29.5 (MIT), vtk.js (BSD-3-Clause), CharLS (BSD-3-Clause; pacote codec-charls, MIT).
