/* Regiões dos CRTRs pela lista do CONTER (conferida em 01/01/2027): Alagoas e Sergipe são da 8ª; Rondônia e Acre, da 9ª.
   A 7ª e a 18ª não constam mais. Quem ainda estiver nelas (ou usar um app antigo) passa a ser lido e gravado na 8ª ou na 9ª. */
export const REG_DE = { 7: 8, 18: 9 };
export const regHoje = (r) => REG_DE[r] || r;
