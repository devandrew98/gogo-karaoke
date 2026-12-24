/* =====================================================================
   MUSICAS.JS — repertório próprio do Gogó
   Melodias em domínio público, com acompanhamento gerado pelo navegador.
   "Lua cheia" e "Quando o palco chamar" têm letra original do Gogó.

   Formato de cada nota:  NOTA/DURAÇÃO/sílaba
     - sílaba terminada em "-" gruda na próxima;  "~" = segura a sílaba anterior
     - R/DURAÇÃO = pausa.  Duração em unidades de "un" segundos.
   acordes: ACORDE:DURAÇÃO (a soma tem que bater com a das notas)
   ===================================================================== */
(function (raiz) {
  'use strict';
  const LISTA = [
    { id: 'noite-feliz', nome: 'Noite Feliz', autor: 'Franz Gruber · trad. Pedro Sinzig', idioma: 'pt', un: 0.46, comp: 3, voltas: 1, linhas: [
      'G4/1.5/Noi- A4/.5/te G4/1/fe- E4/3/liz! G4/1.5/Noi- A4/.5/te G4/1/fe- E4/3/liz!',
      'D5/2/Ó D5/1/Se- B4/3/nhor, C5/2/Deus C5/1/de_a- G4/3/mor,',
      'A4/2/po- A4/1/bre- C5/1.5/zi- B4/.5/nho A4/1/nas- G4/1.5/ceu A4/.5/em G4/1/Be- E4/3/lém.',
      'A4/2/Eis A4/1/na C5/1.5/la- B4/.5/pa A4/1/Je- G4/1.5/sus, A4/.5/nos- G4/1/so E4/3/bem.',
      'D5/2/Dor- D5/1/me_em F5/1.5/paz, D5/.5/ó B4/1/Je- C5/3/sus! E5/3/~',
      'C5/1.5/Dor- G4/.5/~ E4/1/me_em G4/1.5/paz, F4/.5/ó D4/1/Je- C4/6/sus!'],
      acordes: 'C:6 C:6 G:6 C:6 F:6 C:6 F:6 C:6 G:6 C:6 C:3 G:3 C:6' },
    { id: 'lua-cheia', nome: 'Lua cheia', autor: 'melodia tradicional francesa · letra Gogó', idioma: 'pt', un: 0.5, comp: 2, voltas: 2, linhas: [
      'C4/1/Lu- C4/1/a G4/1/chei- G4/1/a, A4/1/vem A4/1/me_ou- G4/2/vir,',
      'F4/1/que_es- F4/1/sa E4/1/noi- E4/1/te_eu D4/1/vou D4/1/su- C4/2/bir',
      'G4/1/num G4/1/pal- F4/1/qui- F4/1/nho E4/1/de E4/1/lu- D4/2/ar,',
      'G4/1/só G4/1/pra F4/1/ver F4/1/vo- E4/1/cê E4/1/dan- D4/2/çar.',
      'C4/1/Lu- C4/1/a G4/1/chei- G4/1/a, A4/1/vem A4/1/me_ou- G4/2/vir,',
      'F4/1/que_es- F4/1/sa E4/1/noi- E4/1/te_eu D4/1/vou D4/1/su- C4/2/bir.'],
      acordes: 'C:4 F:2 C:2 F:2 C:2 G:2 C:2 C:2 F:2 C:2 G:2 C:2 F:2 C:2 G:2 C:4 F:2 C:2 F:2 C:2 G:2 C:2' },
    { id: 'palco-chamar', nome: 'Quando o palco chamar', autor: 'Beethoven · letra Gogó', idioma: 'pt', un: 0.48, comp: 2, voltas: 1, linhas: [
      'E4/1/Vem E4/1/can- F4/1/tar G4/1/com G4/1/a F4/1/ci- E4/1/da- D4/1/de',
      'C4/1/que_a C4/1/noi- D4/1/te E4/1/vai E4/1.5/co- D4/.5/me- D4/2/çar.',
      'E4/1/To- E4/1/da F4/1/voz G4/1/a- G4/1/cha F4/1/co- E4/1/ra- D4/1/gem',
      'C4/1/quan- C4/1/do_o D4/1/pal- E4/1/co D4/1.5/nos C4/.5/cha- C4/2/mar.',
      'D4/1/Quem D4/1/tem E4/1/me- C4/1/do D4/1/can- E4/.5/ta F4/.5/~ E4/1/bai- C4/1/xo,',
      'D4/1/quem E4/.5/tem F4/.5/~ E4/1/so- D4/1/nho C4/1/can- D4/1/ta_ao G3/2/mar.',
      'E4/1/To- E4/1/da F4/1/voz G4/1/a- G4/1/cha F4/1/co- E4/1/ra- D4/1/gem',
      'C4/1/quan- C4/1/do_o D4/1/pal- E4/1/co D4/1.5/nos C4/.5/cha- C4/2/mar.'],
      acordes: 'C:4 G:4 C:4 G:4 C:4 G:4 C:4 G:2 C:2 G:4 G:4 G:4 C:2 G:2 C:4 G:4 C:4 G:2 C:2' },
    { id: 'jingle-bells', nome: 'Jingle Bells', autor: 'James Pierpont', idioma: 'en', un: 0.36, comp: 2, voltas: 2, linhas: [
      'E4/1/Jin- E4/1/gle E4/2/bells, E4/1/jin- E4/1/gle E4/2/bells,',
      'E4/1/jin- G4/1/gle C4/1.5/all D4/.5/the E4/4/way!',
      'F4/1/Oh F4/1/what F4/1.5/fun F4/.5/it F4/1/is E4/1/to E4/1/ride E4/.5/in E4/.5/a',
      'E4/1/one- D4/1/horse D4/1/o- E4/1/pen D4/2/sleigh, G4/2/hey!',
      'E4/1/Jin- E4/1/gle E4/2/bells, E4/1/jin- E4/1/gle E4/2/bells,',
      'E4/1/jin- G4/1/gle C4/1.5/all D4/.5/the E4/4/way!',
      'F4/1/Oh F4/1/what F4/1.5/fun F4/.5/it F4/1/is E4/1/to E4/1/ride E4/.5/in E4/.5/a',
      'G4/1/one- G4/1/horse F4/1/o- D4/1/pen C4/4/sleigh!'],
      acordes: 'C:4 C:4 C:4 C:4 F:4 C:4 D:4 G:4 C:4 C:4 C:4 C:4 F:4 C:4 G:4 C:4' },
    { id: 'saints', nome: 'When the Saints Go Marching In', autor: 'spiritual tradicional', idioma: 'en', un: 0.38, comp: 2, voltas: 2, linhas: [
      'R/1 C4/1/Oh E4/1/when F4/1/the G4/4/saints',
      'R/1 C4/1/go E4/1/mar- F4/1/ching G4/4/in,',
      'R/1 C4/1/oh E4/1/when F4/1/the G4/2/saints E4/2/go C4/2/mar- E4/2/ching D4/4/in,',
      'R/1 E4/1/oh E4/1/Lord, D4/1/I C4/3/want C4/1/to E4/2/be G4/1/in G4/1/that G4/1/num- F4/3/ber',
      'R/2 E4/1/when F4/1/the G4/2/saints E4/2/go C4/2/mar- D4/2/ching C4/4/in.'],
      acordes: 'C:16 C:12 G:4 C:4 C:4 C:4 F:4 F:2 C:6 G:4 C:4' },
    { id: 'frere-jacques', nome: 'Frère Jacques', autor: 'tradicional', idioma: 'fr', un: 0.5, comp: 2, voltas: 2, linhas: [
      'C4/1/Frè- D4/1/re E4/1/Jac- C4/1/ques, C4/1/frè- D4/1/re E4/1/Jac- C4/1/ques,',
      'E4/1/dor- F4/1/mez- G4/2/vous? E4/1/Dor- F4/1/mez- G4/2/vous?',
      'G4/.5/Son- A4/.5/nez G4/.5/les F4/.5/ma- E4/1/ti- C4/1/nes! G4/.5/Son- A4/.5/nez G4/.5/les F4/.5/ma- E4/1/ti- C4/1/nes!',
      'C4/1/Din, G3/1/dan, C4/2/don. C4/1/Din, G3/1/dan, C4/2/don.'],
      acordes: 'C:8 C:8 C:8 C:1 G:1 C:2 C:1 G:1 C:2' }
  ];

  const BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = s => 12 * (+s[1] + 1) + BASE[s[0]];

  // Traduz o texto acima para tempos em segundos. "tom" transpõe em semitons.
  function montar(m, tom = 0) {
    const notas = [], linhas = [], acordes = []; let t = 0, ta = 0;
    for (let v = 0; v < m.voltas; v++) {
      m.linhas.forEach((ln, i) => {
        const silabas = []; let ini = null;
        for (const tk of ln.split(' ')) {
          const [n, d, s] = tk.split('/'), dur = d * m.un;
          if (n !== 'R') {
            if (ini == null) ini = t;
            notas.push({ t, d: dur, m: midi(n) + tom });
            if (s === '~') silabas[silabas.length - 1].f = t + dur;
            else silabas.push({ t, f: t + dur, s: s.replace('_', ' ').replace(/-$/, ''), junta: s.endsWith('-') });
          }
          t += dur;
        }
        // Nos duetos: linhas alternadas, e a última de cada volta é dos dois juntos.
        // A cada volta quem começa troca, para os dois cantarem as mesmas partes (fáceis e difíceis)
        linhas.push({ t: ini, f: t, silabas, txt: silabas.map(x => x.s + (x.junta ? '' : ' ')).join('').trim(), q: i === m.linhas.length - 1 ? 2 : (i + v) % 2 });
      });
      for (const a of m.acordes.split(' ')) { const [n, d] = a.split(':'); acordes.push({ t: ta, d: d * m.un, r: BASE[n] + tom, menor: false }); ta += d * m.un; }
    }
    return { notas, linhas, acordes, dur: t, durAcordes: ta };
  }
  raiz.Musicas = { LISTA, montar };
})(typeof globalThis !== 'undefined' ? globalThis : window);
