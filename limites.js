/* Limites de texto usados pelo app (celular e computador) e pelo servidor: um número só, nos dois lados. */
export const COMENTARIO_MAX = 600; /* comentários e respostas, anônimos ou não */
export const IDADE_MIN = 16; /* idade mínima para criar conta (caixinha do cadastro, conferida também no servidor) */
export const FOTOS_MAX = 5; /* fotos por post (a 1ª é a capa). Mudar só aqui: vale para o compositor e para o servidor */
/* Vídeo no status: mude só aqui (vale para o app e para o servidor). */
export const VIDEO_SEG_MAX = 30; /* duração máxima, em segundos */
export const VIDEO_MB_MAX = 15; /* tamanho máximo do arquivo, em MB */
export const VIDEO_DIA_MAX = 3; /* vídeos por pessoa a cada 24 horas */
