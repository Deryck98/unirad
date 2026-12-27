# Prova de conceito: simulador de TC

Página isolada, fora do app. Não usa o `sw.js`, o banco nem o R2. **Não mesclar na `main`**: a pasta do repositório é publicada junto com o app.

- `pagina/`: a página. `testes/simulador.cjs`: testes. `../previas/simulador-tc/`: capturas.
- `preparo/preparar_exame.py`: transforma os DICOM em blocos JPEG-LS sem perda. `preparo/montar.sh`: junta as bibliotecas.
- O exame **não** fica no repositório.

## Exame
TC de crânio sem contraste, coleção CPTAC-CM, caso C3L-06715, séries "Head 0.5" e "Bone 0.5", baixadas do NCI Imaging Data Commons (v26). Licença CC BY 4.0.
- `1.3.6.1.4.1.14519.5.2.1.2099.3159.306746577371575917709022539473`
- `1.3.6.1.4.1.14519.5.2.1.2099.3159.169357095716491185890496091854`

Citação: National Cancer Institute Clinical Proteomic Tumor Analysis Consortium (CPTAC). *CPTAC-CM*. The Cancer Imaging Archive. https://doi.org/10.7937/K9/TCIA.2018.ODU24GZE

Mudanças: média de 3 cortes de 0,3 mm (passo de 0,9 mm), apoio de cabeça apagado, parte do pescoço retirada. O rosto já vem removido da origem.

## Bibliotecas
Cornerstone3D 5.29.5 (MIT), vtk.js (BSD-3-Clause), CharLS (BSD-3-Clause; pacote codec-charls, MIT).
