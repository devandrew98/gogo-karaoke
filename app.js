/* =====================================================================
   APP.JS — telas e fluxo do Gogó
   Cada tela é uma função que escreve no <main>. Cliques chegam por
   data-a="acao" e são tratados no objeto ACOES, no fim do arquivo.
   ===================================================================== */
{
const $ = id => document.getElementById(id);
// Todo texto vindo de fora (nomes, letras, IA) passa por aqui antes de virar HTML
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const guarda = { le(k, p) { try { return JSON.parse(localStorage.getItem('gogo_' + k)) ?? p; } catch { return p; } }, poe(k, v) { try { localStorage.setItem('gogo_' + k, JSON.stringify(v)); } catch { } } };

// Dentro do Claude a página tem IA de verdade, mas não acessa outros sites (LRCLIB, YouTube)
const NO_CLAUDE = !!window.claude?.use;
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const LINK_CLAUDE = ''; // link público da versão com IA (preencher depois de compartilhar)

/* ---------- Idiomas: L('português','english','español') ---------- */
let lg = guarda.le('lingua', Math.max(0, ['pt', 'en', 'es'].indexOf((navigator.language || 'pt').slice(0, 2))));
if (!['pt', 'es'].includes((navigator.language || 'pt').slice(0, 2)) && guarda.le('lingua', null) == null) lg = 1; // resto do mundo: inglês
const L = (...t) => t[lg];
const num = n => n.toLocaleString(['pt-BR', 'en-US', 'es-ES'][lg], { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/* ---------- Estado ---------- */
let minhas = guarda.le('minhas', []), placar = guarda.le('placar', []), F = guarda.le('camp', null);
let jurados = guarda.le('jurados', []); // quem vota na 1ª fase, quando ela é por votação
let nomes = guarda.le('nomes', []), nome = guarda.le('nome', ''), nome2 = guarda.le('nome2', '');
let sample = null, atual = null, sessao = null, timerMic = 0, tela = 'inicio', nivelVoz = null, nivelDe = ''; // nivelVoz: volume da voz medido no teste de microfone
const pref = { fone: false, guia: false, tom: 0, letra: 'direita', nivel: 'medio', ...guarda.le('pref', {}) };
const cfg = { app: true, minhas: true, livre: false, capela: false, nivel: 'medio', corte: 60, duetos: true, equilibrio: true, quem: 'celular', corteJ: 6, regra: 'todos', ...guarda.le('cfg', {}) };
const LIVRE = { id: 'livre', tipo: 'livre', get nome() { return L('Música livre', 'Free song', 'Canción libre'); }, get autor() { return L('toque de onde quiser', 'play it from anywhere', 'suena desde donde quieras'); } };
// A capela: só a voz, sem música nenhuma e sem precisar procurar nada
const CAPELA = { id: 'capela', tipo: 'capela', get nome() { return L('A capela', 'A cappella', 'A capela'); }, get autor() { return L('só a sua voz, sem música e sem procurar nada', 'just your voice, no music, nothing to search', 'solo tu voz, sin música y sin buscar nada'); } };
const NIVEIS = () => ({ facil: L('Fácil', 'Easy', 'Fácil'), medio: L('Médio', 'Medium', 'Medio'), dificil: L('Difícil', 'Hard', 'Difícil') });
const DICA_NIVEL = () => ({ facil: L('A nota sobe bem mais rápido. Para cantar por diversão.', 'Scores climb much faster. For singing just for fun.', 'La nota sube mucho más rápido. Para cantar por diversión.'), medio: L('Um meio-termo: cobra, mas perdoa.', 'A middle ground: strict but forgiving.', 'Un punto medio: exige, pero perdona.'), dificil: L('O jurado mais exigente. 100 é quase impossível.', 'The strictest judge. 100 is almost impossible.', 'El jurado más exigente. El 100 es casi imposible.') });
const escolheNivel = (atual, id) => `<fieldset class="niveis" id="${id}"><legend>${L('Nível da nota', 'Scoring level', 'Nivel de la nota')}</legend><div>${Object.entries(NIVEIS()).map(([k, t]) => `<label><input type="radio" name="${id}" value="${k}" ${atual === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div><small id="${id}D">${DICA_NIVEL()[atual]}</small></fieldset>`;
const acharMusica = id => id === 'capela' ? CAPELA : id === 'livre' ? LIVRE : Musicas.LISTA.find(m => m.id === id) || minhas.find(m => m.id === id) || LIVRE;

/* ---------- Mascote: o microfone que julga ---------- */
function mascote(humor = 'normal') {
  const boca = { normal: 'M82 122q18 14 36 0', feliz: 'M76 116q24 36 48 0z', triste: 'M84 130q16-14 32 0', canta: 'M88 116a12 14 0 1 0 24 0a12 14 0 1 0-24 0z', pensa: 'M88 126h22' }[humor];
  const cheia = humor === 'feliz' || humor === 'canta';
  return `<svg viewBox="0 0 200 300" class="${humor === 'pensa' ? 'pensa' : 'pisca'}" aria-hidden="true"><g class="corpo">
  <path d="M74 158h52l-10 122q-16 10-32 0z" fill="#24262c"/><path d="M104 158h22l-10 122q-6 4-12 5z" fill="#121317"/><rect x="92" y="196" width="14" height="26" rx="7" fill="#ffd43a"/>
  <path d="M62 146h76l-8 22H70z" fill="#ffd43a"/><path d="M112 146h26l-8 22h-18z" fill="#c99400"/>
  <circle cx="100" cy="92" r="66" fill="#d9d5d0"/><path d="M100 26a66 66 0 0 1 0 132a92 92 0 0 0 0-132z" fill="#aaa39e"/>
  <g fill="none" stroke="#8b8380" stroke-width="2.5" opacity=".55"><path d="M40 66q60 24 120 0M34 92q66 26 132 0M42 124q58 22 116 0M70 34q-26 58 0 116M100 26v132M130 34q26 58 0 116"/></g>
  <path d="M52 60q12-22 34-28" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none"/>
  <g class="olho"><ellipse cx="78" cy="88" rx="14" ry="17" fill="#fff"/><circle cx="${humor === 'pensa' ? 82 : 80}" cy="${humor === 'pensa' ? 81 : 90}" r="8" fill="#24262c"/></g>
  <g class="olho"><ellipse cx="122" cy="88" rx="14" ry="17" fill="#fff"/><circle cx="${humor === 'pensa' ? 126 : 120}" cy="${humor === 'pensa' ? 81 : 90}" r="8" fill="#24262c"/></g>
  <path class="boca" d="${boca}" fill="${cheia ? '#6d1620' : 'none'}" stroke="#24262c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
}
// Cena da capa: cortina, facho de luz e o mascote no palco
const CENA = () => `<svg class="cena" viewBox="0 0 460 480" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${L('Microfone mascote cantando no palco', 'Microphone mascot singing on stage', 'Micrófono mascota cantando en el escenario')}">
  <defs><linearGradient id="lz" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff0a8"/><stop offset="1" stop-color="#ffd43a"/></linearGradient></defs>
  <path d="M0 0h460v480H0z" fill="#a81a0a"/>
  ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path d="M${i * 60 - 10} 0q22 220 0 480h30q18-240 0-480z" fill="${i % 2 ? '#8f1206' : '#c4240f'}"/>`).join('')}
  <path d="M150 0h70l170 440H40z" fill="url(#lz)" opacity=".9"/><path d="M0 0h460v34q-28 40-57 0q-29 40-58 0q-29 40-57 0q-29 40-58 0q-29 40-57 0q-29 40-58 0q-29 40-57 0q-29 40-58 0z" fill="#e2331f"/>
  <path d="M0 420q230-46 460 0v60H0z" fill="#38060c"/><ellipse cx="216" cy="424" rx="150" ry="24" fill="#ffd43a"/><ellipse cx="236" cy="428" rx="70" ry="11" fill="#c99400"/>
  <svg x="76" y="22" width="280" height="410" viewBox="0 0 200 300">${mascote('canta').replace(/<svg[^>]*>|<\/svg>/g, '')}</svg>
  <g fill="#fff3e2"><path d="M372 150v66a17 14 0 1 1-9-12v-66l48-12v64a17 14 0 1 1-9-12v-38z"/><path d="M52 216v58a15 12 0 1 1-8-11v-52z"/></g></svg>`;

/* ---------- IA ---------- */
async function pegarIA() {
  if (!NO_CLAUDE) return null;
  return Promise.race([window.claude.use('sample'), new Promise(r => setTimeout(() => r(null), 15000))]).catch(() => null);
}
async function conectarIA() {
  if (sample) { sample = null; guarda.poe('ia', false); return topo(); }
  if (!NO_CLAUDE) {
    return dialogo(`<h2>${L('Jurado com IA', 'AI judge', 'Jurado con IA')}</h2>
      <p>${L('A nota do Gogó já funciona sem IA e sem internet. A IA entra como um jurado extra, que comenta e ajusta a nota.', 'Gogó already scores you without AI or internet. The AI is an extra judge that comments and fine-tunes the score.', 'Gogó ya puntúa sin IA y sin internet. La IA es un jurado extra que comenta y ajusta la nota.')}</p>
      ${LINK_CLAUDE ? `<p>${L('Ela funciona na versão que roda dentro do Claude, com uma conta gratuita:', 'It works in the version that runs inside Claude, with a free account:', 'Funciona en la versión dentro de Claude, con una cuenta gratuita:')}</p><a class="bt" href="${esc(LINK_CLAUDE)}" target="_blank" rel="noopener">${L('Abrir com IA', 'Open with AI', 'Abrir con IA')}</a>`
      : `<p>${L('Depois de cantar, toque em "Pedir parecer ao Claude": ele abre com as medidas da sua voz já escritas. Só os números vão, nunca o áudio.', 'After singing, tap "Ask Claude for a review": it opens with your voice measurements filled in. Only numbers are sent, never audio.', 'Después de cantar, toca "Pedir opinión a Claude": se abre con las medidas de tu voz ya escritas. Solo van números, nunca el audio.')}</p>`}
      <button class="bt b3" data-a="fechar">${L('Entendi', 'Got it', 'Entendido')}</button>`);
  }
  const b = $('btIA'); b.disabled = true; b.textContent = L('Conectando…', 'Connecting…', 'Conectando…');
  try {
    const s = await pegarIA(); if (!s) throw 0;
    await s('Responda apenas: ok', { modelTier: 'quick' }); // a primeira chamada pede a autorização da pessoa
    sample = s; guarda.poe('ia', true);
  } catch {
    dialogo(`<h2>${L('A IA não conectou', 'AI did not connect', 'La IA no se conectó')}</h2><p>${L('Pode ser que a autorização foi recusada ou o limite de uso acabou por agora. A nota continua funcionando normalmente sem ela.', 'Permission may have been declined, or the usage limit was reached. Scoring still works without it.', 'Quizá se rechazó el permiso o se alcanzó el límite de uso. La nota sigue funcionando sin ella.')}</p><button class="bt" data-a="fechar">OK</button>`);
  }
  topo();
}
// O que a IA recebe: só medidas. Nenhum nome de cantor, nenhum áudio.
function resumoIA(r) {
  const d = r.dados, ls = [...(d.linhas || [])].sort((a, b) => a.v - b.v);
  return JSON.stringify({ musica: atual.rotulo || atual.mus.nome, nota: r.nota, nivel_da_nota: r.nivel, nota_no_nivel_dificil: r.pura, nota_maxima_possivel: 100, som_que_era_musica_e_nao_voz_pct: d.musica, pontos_perdidos_por_musica_no_fundo: d.desconto, ritmo_e_so_estimativa: !!d.ritmoEstimado, entradas: d.ritmo && { na_hora: d.ritmo.naHora, adiantadas: d.ritmo.cedo, atrasadas: d.ritmo.tarde, total: d.ritmo.total, atraso_medio_s: d.ritmo.media, foi_atrasando_s: d.ritmo.deriva }, partes_0a100: r.partes, desvio_cents: d.desvioCents, atraso_ms: d.atrasoMs, notas_certas: d.acertos, notas_total: d.total, notas_com_vibrato: d.vibratos, variacao_volume_db: d.dinamicaDb, extensao_semitons: d.extensao,
    trecho_mais_fraco: d.linhas ? ls[0]?.txt.slice(0, 60) : undefined, trecho_mais_forte: d.linhas ? ls[ls.length - 1]?.txt.slice(0, 60) : undefined });
}
async function parecerIA(r) {
  const idioma = L('português do Brasil', 'English', 'español');
  const c = new AbortController(), tm = setTimeout(() => c.abort(), 25000);
  try {
    const x = await sample.json(`Você é Gogó, jurado de karaokê exigente, divertido e respeitoso. Você NÃO ouviu o áudio; recebeu medidas feitas por um programa:\n${resumoIA(r)}\nafinacao=acerto das notas; ritmo=entrar na hora; firmeza=nota sem tremer; presenca=cantou tudo; expressao=volume, extensão e vibrato. desvio_cents negativo = abaixo do tom.\nResponda só com JSON: {"ajuste": número de -3 a 3 (0 se as medidas forem coerentes entre si; negativo se um defeito grave foi compensado por outras partes; positivo se o conjunto é melhor que a soma), "comentario": "2 frases em ${idioma} sobre esta apresentação, citando um dado concreto", "dica": "1 exercício prático em ${idioma} para o ponto mais fraco"}. Se mais de 30% do som era música, diga isso claramente e use ajuste 0 ou negativo. Se ritmo_e_so_estimativa, não critique o ritmo. Não invente nada que as medidas não mostrem.`, { signal: c.signal, cache: false });
    return { ajuste: Math.max(-3, Math.min(r.dados.musica > 30 ? 0 : 3, Number(x?.ajuste) || 0)), // música tocando nunca ganha ponto da IA
       comentario: String(x?.comentario || '').slice(0, 500), dica: String(x?.dica || '').slice(0, 400) };
  } catch { return null; } finally { clearTimeout(tm); }
}
// Jurado de casa: regras simples, sempre disponível
function parecerLocal(r) {
  const P = NOMES(), e = Object.entries(r.partes).filter(([k]) => k !== 'ritmo' || !r.dados.ritmoEstimado).sort((a, b) => b[1] - a[1]), forte = e[0][0], fraco = maisPerdeu(r), n = r.nota, d = r.dados;
  if (d.origem) return { comentario: d.origem === 'instrumento' ? L('O que ouvi foi um instrumento ou som eletrônico, não uma pessoa.', 'What I heard was an instrument or electronic sound, not a person.', 'Lo que oí fue un instrumento o sonido electrónico, no una persona.')
      : L(`Quem cantou foi a música, não você: ${d.musica}% do que o microfone ouviu era música ou som misturado, sem uma voz de perto. Por isso, zero.`, `The song did the singing, not you: ${d.musica}% of what the microphone heard was music or mixed sound, with no close voice. So, zero.`, `Cantó la canción, no tú: el ${d.musica}% de lo que oyó el micrófono era música o sonido mezclado, sin una voz cercana. Por eso, cero.`),
    dica: L('Se era você cantando, o som estava alto demais perto do microfone. Use fone, ou abaixe a música e chegue mais perto.', 'If it was you singing, the music was too loud near the microphone. Use headphones, or turn it down and get closer.', 'Si eras tú, la música estaba demasiado alta cerca del micrófono. Usa auriculares, o bájala y acércate más.') };
  if (!n && !(d.voz > 3)) return { comentario: L('Não ouvi voz suficiente para dar nota. Chegue mais perto do microfone e tente de novo.', 'I did not hear enough singing to score. Get closer to the microphone and try again.', 'No oí suficiente voz para puntuar. Acércate al micrófono e inténtalo de nuevo.'), dica: '' };
  const abre = n >= 90 ? L('Que apresentação! Isso é coisa de palco grande.', 'What a performance! That belongs on a big stage.', '¡Qué presentación! Eso es de escenario grande.')
    : n >= 75 ? L('Mandou muito bem, a plateia sentiu.', 'Really well sung, the crowd felt it.', 'Muy bien cantado, el público lo sintió.')
    : n >= 60 ? L('Passou no meu teste, mas dá para apertar os parafusos.', 'You passed my test, but there are screws to tighten.', 'Pasaste mi prueba, pero hay tuercas que ajustar.')
    : n >= 40 ? L('Tem coragem e tem caminho pela frente.', 'You have courage, and a road ahead.', 'Tienes valor y camino por delante.')
    : L('A música escapou de você desta vez.', 'The song got away from you this time.', 'La canción se te escapó esta vez.');
  const desc = d.desconto >= 1 ? L(` Ouvi bastante música junto com você, e isso custou ${num(d.desconto)} pontos.`, ` I heard a lot of music along with you, which cost ${num(d.desconto)} points.`, ` Oí bastante música junto contigo, y eso costó ${num(d.desconto)} puntos.`) : '';
  let det = '';
  if (d.desvioCents != null && Math.abs(d.desvioCents) > 12) det = d.desvioCents < 0 ? L(' Você cantou um pouco abaixo do tom.', ' You sang slightly flat.', ' Cantaste un poco por debajo del tono.') : L(' Você cantou um pouco acima do tom.', ' You sang slightly sharp.', ' Cantaste un poco por encima del tono.');
  const dicas = {
    afinacao: atual?.mus?.tipo === 'capela' ? L('Cante um trecho curto, ouça a sua gravação e repita devagar até a nota parar de escorregar.', 'Sing a short part, listen to your recording and repeat it slowly until the notes stop sliding.', 'Canta una parte corta, escucha tu grabación y repítela despacio hasta que la nota deje de resbalar.') : L('Cante a melodia só com "nu-nu-nu", devagar, ouvindo a guia com fone, antes de voltar para a letra.', 'Sing the melody slowly on "noo-noo-noo" with the guide in your headphones, then add the words back.', 'Canta la melodía con "nu-nu-nu", despacio y con la guía en los auriculares, antes de volver a la letra.'),
    ritmo: L('Bata o pé no tempo e respire antes da frase, para entrar junto com ela.', 'Tap your foot and breathe before each phrase so you enter on time.', 'Marca el tiempo con el pie y respira antes de la frase para entrar a tiempo.'),
    firmeza: L('Segure um "aaa" por 8 segundos sem deixar a nota balançar. Repita em 5 alturas.', 'Hold an "aah" for 8 seconds without wobbling. Repeat at 5 pitches.', 'Sostén una "aaa" 8 segundos sin que tiemble. Repite en 5 alturas.'),
    presenca: L('Não abandone o fim das frases: respire mais fundo e leve a última sílaba até o final.', 'Do not drop the ends of phrases: breathe deeper and carry the last syllable through.', 'No abandones el final de las frases: respira más hondo y lleva la última sílaba hasta el final.'),
    expressao: L('Conte a história: comece mais suave e guarde volume para o refrão.', 'Tell the story: start softer and save volume for the chorus.', 'Cuenta la historia: empieza más suave y guarda volumen para el estribillo.')
  };
  return { comentario: `${abre} ${L('Seu ponto forte foi', 'Your strong point was', 'Tu punto fuerte fue')} ${P[forte].toLowerCase()}, ${L('e o que mais tirou pontos foi', 'and what cost you most was', 'y lo que más restó fue')} ${P[fraco].toLowerCase()}.${det}${desc}`, dica: dicas[fraco] };
}
// O quesito que mais custou pontos (não o de menor porcentagem: os pesos são diferentes)
const maisPerdeu = r => Object.entries(r.pontos || {}).sort((a, b) => (b[1].max - b[1].ganhou) - (a[1].max - a[1].ganhou))[0]?.[0] || 'presenca';
// Explica o ritmo em palavras: o que aconteceu e o que treinar
function falaRitmo(d) {
  const r = d.ritmo; if (d.ritmoEstimado) return { txt: L('Sem a letra, não sei a hora certa de cada frase. O ritmo foi só estimado e vale poucos pontos. Escolha uma música com letra para eu medir de verdade.', 'Without lyrics I cannot know when each phrase should start. Timing was only estimated and is worth few points. Pick a song with lyrics for a real measurement.', 'Sin la letra no sé cuándo empieza cada frase. El ritmo fue solo una estimación y vale pocos puntos. Elige una canción con letra para medirlo de verdad.') };
  if (!r) return null;
  const s = num2(Math.abs(r.media)), txt = [L(`Você entrou na hora em ${r.naHora} de ${r.total} vezes: ${r.cedo} adiantadas e ${r.tarde} atrasadas.`, `You came in on time ${r.naHora} out of ${r.total} times: ${r.cedo} early and ${r.tarde} late.`, `Entraste a tiempo ${r.naHora} de ${r.total} veces: ${r.cedo} adelantadas y ${r.tarde} atrasadas.`)];
  let dica;
  if (Math.abs(r.deriva) > r.tol * 1.2) { txt.push(r.deriva > 0 ? L('Você foi ficando para trás ao longo da música.', 'You fell behind as the song went on.', 'Te fuiste quedando atrás a lo largo de la canción.') : L('Você foi acelerando ao longo da música.', 'You sped up as the song went on.', 'Te fuiste acelerando a lo largo de la canción.')); dica = L('Marque o tempo com o pé do começo ao fim, mesmo nas pausas.', 'Keep tapping your foot from start to end, even in the rests.', 'Marca el tiempo con el pie de principio a fin, incluso en las pausas.'); }
  else if (r.tarde > r.cedo * 1.5 && r.tarde > r.total * .2) { txt.push(L(`Em média, ${s} s de atraso.`, `On average, ${s} s late.`, `En promedio, ${s} s de retraso.`)); dica = L('Respire enquanto a frase anterior ainda está acabando, não depois. Você espera ouvir a música para então entrar.', 'Breathe while the previous phrase is still ending, not after. You are waiting to hear the music before coming in.', 'Respira mientras la frase anterior aún termina, no después. Esperas oír la música para entrar.'); }
  else if (r.cedo > r.tarde * 1.5 && r.cedo > r.total * .2) { txt.push(L(`Em média, ${s} s adiantado.`, `On average, ${s} s early.`, `En promedio, ${s} s antes.`)); dica = L('Segure a última sílaba até o fim: você corta a frase e corre para a próxima.', 'Hold the last syllable to its end: you cut the phrase and rush to the next.', 'Sostén la última sílaba hasta el final: cortas la frase y corres a la siguiente.'); }
  else if (r.naHora < r.total * .7) dica = L('Às vezes cedo, às vezes tarde: falta uma batida fixa na cabeça. O treino de ritmo ajuda nisso.', 'Sometimes early, sometimes late: you need a steady beat in your head. The rhythm trainer helps with that.', 'A veces antes, a veces después: falta un pulso fijo en la cabeza. El entrenador de ritmo ayuda con eso.');
  return { txt: txt.join(' '), dica, r };
}
const num2 = n => n.toLocaleString(['pt-BR', 'en-US', 'es-ES'][lg], { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const blocoRitmo = d => { const f = falaRitmo(d); if (!f) return ''; const k = f.r;
  return `<div class="campo"><h3>${L('Seu ritmo', 'Your timing', 'Tu ritmo')}</h3><p>${f.txt}</p>${d.letraAjustada ? `<p>${L('A letra estava fora do tempo deste vídeo. Isso não tirou pontos, e na próxima vez ela já começa ajustada.', 'The lyrics were out of time with this video. That cost you no points, and next time they start adjusted.', 'La letra estaba fuera de tiempo con este video. Eso no te quitó puntos, y la próxima vez ya empieza ajustada.')}</p>` : ''}${k ? `<div class="linhaR" role="img" aria-label="${L('Cada ponto é uma entrada: em cima adiantada, no meio na hora, embaixo atrasada', 'Each dot is one entry: top is early, middle on time, bottom late', 'Cada punto es una entrada: arriba antes, en medio a tiempo, abajo tarde')}">${k.pontos.map(a => `<i class="${Math.abs(a) <= k.tol ? 'ok' : ''}" style="top:${50 + Math.max(-1, Math.min(1, a / (k.tol * 3))) * 42}%"></i>`).join('')}</div><div class="lado entre"><small>${L('Em cima: cedo. Na faixa: na hora. Embaixo: tarde.', 'Top: early. On the band: on time. Bottom: late.', 'Arriba: antes. En la franja: a tiempo. Abajo: tarde.')}</small></div>` : ''}${f.dica ? `<p><b>${f.dica}</b></p>` : ''}${k && k.naHora < k.total * .8 ? `<div><button class="bt b3 mini" data-a="treino">${L('Treinar ritmo (30 s)', 'Rhythm trainer (30 s)', 'Entrenar ritmo (30 s)')}</button></div>` : ''}</div>`; };
const NOMES = () => ({ afinacao: L('Afinação', 'Pitch', 'Afinación'), ritmo: L('Ritmo', 'Timing', 'Ritmo'), firmeza: L('Firmeza', 'Steadiness', 'Firmeza'), presenca: L('Presença', 'Presence', 'Presencia'), expressao: L('Expressão', 'Expression', 'Expresión') });

/* ---------- Peças de tela ---------- */
function dialogo(html) { $('dlgCorpo').innerHTML = html; if (!$('dlg').open) $('dlg').showModal(); }
function topo() {
  document.documentElement.lang = ['pt-BR', 'en', 'es'][lg];
  $('topo').innerHTML = `<button class="marca" data-a="inicio">Gogó</button>
  <button class="ia ${sample ? 'on' : ''}" id="btIA" data-a="ia">${sample ? L('IA conectada', 'AI connected', 'IA conectada') : L('Conectar a IA', 'Connect AI', 'Conectar la IA')}</button>
  <select id="lingua" aria-label="Idioma / Language">${['PT', 'EN', 'ES'].map((x, i) => `<option value="${i}" ${i === lg ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
}
function mostra(t, html) { tela = t; if (t !== 'palco' && document.fullscreenElement) document.exitFullscreen().catch(() => { }); clearInterval(timerMic); $('tela').innerHTML = html; $('topo').classList.toggle('some', t === 'palco'); scrollTo(0, 0); }
const cartao = (m, modo) => `<button class="mus" data-a="escolher" data-id="${esc(m.id)}" data-modo="${modo}"><div><b>${esc(m.nome)}</b><small>${esc(m.autor)}</small></div><small>${m.idioma ? m.idioma.toUpperCase() : m.lrc ? L('com letra', 'with lyrics', 'con letra') : ''}</small></button>`;
const listaMusicas = modo => `<button class="mus destaque" data-a="escolher" data-id="capela" data-modo="${modo}"><div><b>${L('Cantar a capela', 'Sing a cappella', 'Cantar a capela')}</b><small>${L('Sem música e sem procurar nada: cante o que quiser.', 'No music, nothing to search: sing whatever you like.', 'Sin música y sin buscar nada: canta lo que quieras.')}</small></div></button><div class="busca">${formBusca()}</div>
  <h3>${L('Com letra, melodia e acompanhamento', 'With lyrics, melody and backing track', 'Con letra, melodía y acompañamiento')}</h3><small>${L('A nota mais precisa: compara cada sílaba com a nota certa.', 'The most accurate score: every syllable is checked against the right note.', 'La nota más precisa: compara cada sílaba con la nota correcta.')}</small>
  <ul class="lista">${Musicas.LISTA.map(m => `<li>${cartao(m, modo)}</li>`).join('')}</ul>
  <h3>${L('Minhas músicas', 'My songs', 'Mis canciones')}</h3>
  <ul class="lista">${minhas.map(m => `<li class="item">${cartao(m, modo)}<button class="x" data-a="apagarMusica" data-id="${esc(m.id)}" aria-label="${L('Remover', 'Remove', 'Quitar')} ${esc(m.nome)}">×</button></li>`).join('')}<li>${cartao(LIVRE, modo)}</li></ul>`;

/* ---------- Início ---------- */
function inicio() {
  const doNivel = placar.filter(p => (p.nivel || 'dificil') === pref.nivel); // cada nível tem a sua régua, então cada um tem o seu placar
  sessao = null; Som.parar(); Som.fecharMic();
  mostra('inicio', `<section class="faixa capa"><div class="miolo"><div class="texto">
    <h1>${L('Cante. O Gogó dá a nota.', 'Sing. Gogó gives the score.', 'Canta. Gogó pone la nota.')}</h1>
    <p>${L('Um jurado de verdade: ouve cada nota, de 0 a 100, e não dá pontos de graça. No Fácil e no Médio, ele pega mais leve.', 'A real judge: it hears every note, scores 0 to 100, and gives nothing away. On Easy and Medium, it goes gentler.', 'Un jurado de verdad: oye cada nota, de 0 a 100, y no regala puntos. En Fácil y Medio, es más suave.')}</p>
    <div class="modos">
      <button class="bt" data-a="modo" data-m="solo">${L('Cantar sozinho', 'Sing solo', 'Cantar solo')}<small>1</small></button>
      <button class="bt b2" data-a="modo" data-m="dueto">${L('Dueto', 'Duet', 'Dueto')}<small>2</small></button>
      <button class="bt b2" data-a="camp">${F && F.fase !== 'fim' ? L('Continuar campeonato', 'Resume tournament', 'Continuar campeonato') : L('Campeonato', 'Tournament', 'Campeonato')}<small>2–32</small></button>
    </div></div>${CENA()}</div></section>
  ${placar.length ? `<section class="faixa"><div class="miolo"><div class="lado entre"><h2>${L('Placar da casa', 'House leaderboard', 'Marcador de la casa')}</h2><button class="bt b3 mini" data-a="limparPlacar">${L('Limpar', 'Clear', 'Borrar')}</button></div>
    <div class="lado niveis" role="group" aria-label="${L('Nível da nota', 'Scoring level', 'Nivel de la nota')}">${Object.entries(NIVEIS()).map(([k, t]) => `<button class="bt ${k === pref.nivel ? 'b2' : 'b3'} mini" data-a="verNivel" data-n="${k}" aria-pressed="${k === pref.nivel}">${t}</button>`).join('')}</div>
    <ol class="placar">${(doNivel.length ? '' : `<li><small>${L('Ninguém cantou neste nível ainda.', 'Nobody has sung at this level yet.', 'Nadie cantó en este nivel todavía.')}</small></li>`) + doNivel.slice(0, 10).map(p => `<li><span><b>${esc(p.nome)}</b><br><small>${esc(p.mus)}</small></span><b class="n">${num(p.nota)}</b></li>`).join('')}</ol></div></section>` : ''}
  <section class="faixa" style="background:var(--vinho2)"><div class="miolo"><h2>${L('O que vale ponto', 'What scores points', 'Qué da puntos')}</h2>
    ${[['afinacao', 46, L('acertar a nota certa', 'hitting the right note', 'acertar la nota')], ['ritmo', 20, L('entrar na hora', 'coming in on time', 'entrar a tiempo')], ['presenca', 15, L('cantar tudo, até o fim da frase', 'singing it all, to the end of each phrase', 'cantarlo todo, hasta el final')], ['firmeza', 11, L('segurar a nota sem tremer', 'holding notes steady', 'sostener la nota sin temblar')], ['expressao', 8, L('volume, extensão e vibrato', 'volume, range and vibrato', 'volumen, extensión y vibrato')]]
      .map(([k, v, t]) => `<div><div class="barra"><span>${NOMES()[k]}</span><i style="--v:${v * 2}%;--c:var(--luz)"></i><b>${v}%</b></div><small>${t}</small></div>`).join('')}
    <p>${L('Só conta voz de pessoa perto do microfone. Se quem canta é a música, a nota é zero.', 'Only a person singing close to the microphone counts. If the song does the singing, the score is zero.', 'Solo cuenta la voz de una persona cerca del micrófono. Si canta la canción, la nota es cero.')}</p><div><button class="bt b3 mini" data-a="treino">${L('Treinar ritmo', 'Rhythm trainer', 'Entrenar ritmo')}</button></div>
    <p><small>${L('Pesos das músicas do app. Em outras músicas, sem a melodia de referência, a nota é menos precisa.', 'Weights for in-app songs. For other songs, without a reference melody, scoring is less precise.', 'Pesos de las canciones de la app. En otras, sin melodía de referencia, la nota es menos precisa.')}</small></p></div></section>
  <footer class="faixa"><div class="miolo"><small>${L('Sua voz é analisada no próprio aparelho e não é enviada para lugar nenhum.', 'Your voice is analysed on your own device and never sent anywhere.', 'Tu voz se analiza en tu propio dispositivo y no se envía a ningún lugar.')} ${NO_CLAUDE ? L('Com a IA conectada, só os números da apresentação vão para o Claude.', 'With AI connected, only the performance numbers go to Claude.', 'Con la IA conectada, solo los números van a Claude.') : L('Para instalar: menu do navegador → "Instalar app" ou "Adicionar à tela inicial".', 'To install: browser menu → "Install app" or "Add to Home Screen".', 'Para instalar: menú del navegador → "Instalar app" o "Añadir a pantalla de inicio".')}</small>${window._instalar ? `<div><button class="bt mini" data-a="instalar">${L('Instalar o Gogó', 'Install Gogó', 'Instalar Gogó')}</button></div>` : ''}</div></footer>`);
}
function escolha(modo) {
  mostra('escolha', `<section class="faixa"><div class="miolo"><h2>${modo === 'dueto' ? L('Escolham a música do dueto', 'Pick your duet song', 'Elijan la canción del dueto') : L('Escolha a música', 'Pick a song', 'Elige la canción')}</h2>${listaMusicas(modo)}</div></section>`);
  tela = 'escolha-' + modo;
}

/* ---------- Adicionar música: um campo só, aceita nome ou link ---------- */
const formBusca = () => NO_CLAUDE
  ? `<p>${L('Aqui dentro do Claude não dá para buscar letras na internet. Cole a letra e o Gogó sincroniza com você.', 'Inside Claude, lyrics cannot be searched online. Paste the lyrics and Gogó will sync them with you.', 'Dentro de Claude no se pueden buscar letras en internet. Pega la letra y Gogó la sincroniza contigo.')}</p><div><button class="bt" data-a="criarLetra">${L('Colar uma letra', 'Paste lyrics', 'Pegar una letra')}</button></div>`
  : `<form id="fBusca" class="campo"><label for="busca">${L('Qualquer música: escreva o nome ou cole o link', 'Any song: type its name or paste a link', 'Cualquier canción: escribe el nombre o pega el enlace')}</label><div class="lado" style="flex-wrap:nowrap"><input id="busca" required autocomplete="off" placeholder="Spotify, YouTube, Apple Music…"><button class="bt">${L('Buscar', 'Search', 'Buscar')}</button></div></form><div id="achados" class="campo" role="status"></div>`;
function adicionar() { NO_CLAUDE ? editor() : dialogo(`<h2>${L('Adicionar música', 'Add a song', 'Añadir canción')}</h2>${formBusca()}<button class="bt b3" data-a="fechar">${L('Fechar', 'Close', 'Cerrar')}</button>`); }
let achados = [], achado = null; // achado = o que o link revelou (título, vídeo)
const botaoCriar = () => `<div><button class="bt b2 mini" data-a="criarLetra">${L('Não é nenhuma: criar a letra', 'None of these: create the lyrics', 'Ninguna: crear la letra')}</button></div>`;
async function buscar(q) {
  const diz = t => { if ($('achados')) $('achados').innerHTML = t; };
  diz(L('Descobrindo a música…', 'Finding the song…', 'Buscando la canción…')); achados = []; achado = null;
  try {
    achado = await Repertorio.identificar(q);
    if (achado.link) diz(`${L('É', 'It is', 'Es')} <b>${esc(achado.titulo)}</b>. ${L('Buscando a letra…', 'Finding the lyrics…', 'Buscando la letra…')}`);
    achados = await Repertorio.buscarLetras(achado);
  } catch (e) {
    return diz(e.message === 'outro' ? L('Este serviço (como Amazon Music ou Deezer) não conta aos outros sites qual é a música do link. Escreva o nome dela aqui em cima.', 'This service (such as Amazon Music or Deezer) does not tell other sites which song the link is. Type its name above.', 'Este servicio (como Amazon Music o Deezer) no dice a otros sitios qué canción es. Escribe el nombre arriba.')
      : e.message === 'link' ? L('Não consegui ler este link. Confira se é de uma música só, ou escreva o nome.', 'I could not read this link. Check that it points to a single song, or type the name.', 'No pude leer este enlace. Revisa que sea de una sola canción, o escribe el nombre.')
      : L('A busca não respondeu. Confira a internet e tente de novo.', 'Search did not respond. Check your connection and try again.', 'La búsqueda no respondió. Revisa la conexión e inténtalo de nuevo.') + botaoCriar());
  }
  diz(achados.length ? `<b>${achado.link ? esc(achado.titulo) + '. ' : ''}${L('Qual destas?', 'Which one?', '¿Cuál de estas?')}</b>${achado.incerto ? `<small>${L('O link do Spotify diz só o nome da música. Se o cantor não aparecer, escreva nome e cantor.', 'Spotify links only reveal the song name. If the singer is missing, type song and artist.', 'El enlace de Spotify solo dice el nombre. Si falta el cantante, escribe canción y artista.')}</small>` : ''}
    <div class="lista">${achados.map((x, i) => `<button class="mus" data-a="pegar" data-i="${i}"><div><b>${esc(x.trackName)}</b><small>${esc(x.artistName)}</small></div><small>${x.hasWordSync ? L('palavra a palavra', 'word by word', 'palabra por palabra') : x.syncedLyrics ? L('linha a linha', 'line by line', 'línea a línea') : L('você marca o tempo', 'you set the timing', 'tú marcas el tiempo')}</small></button>`).join('')}</div>${botaoCriar()}`
    : `<b>${esc(achado.titulo)}</b><p>${L('Ninguém publicou a letra desta ainda, normal em lançamento. Você pode criar em poucos minutos.', 'Nobody has published these lyrics yet, which is normal for new releases. You can create them in a few minutes.', 'Nadie publicó esta letra todavía, normal en estrenos. Puedes crearla en unos minutos.')}</p><div><button class="bt" data-a="criarLetra">${L('Criar a letra', 'Create the lyrics', 'Crear la letra')}</button></div>`);
}
// Coloca a música no topo da lista e segue para cantar (ou volta ao campeonato)
function salvarMusica(m) {
  const velha = minhas.find(x => x.id === m.id || (x.nome === m.nome && x.autor === m.autor));
  const nova = { ...velha, ...m, id: velha?.id || 'm' + Date.now(), tipo: 'minha' };
  minhas = [nova, ...minhas.filter(x => x !== velha)]; minhas.slice(60).forEach(x => Repertorio.audios.tira(x.id)); minhas = minhas.slice(0, 60);
  guarda.poe('minhas', minhas); if ($('dlg').open) $('dlg').close();
  if (tela === 'campSetup' || volta === 'campSetup') { volta = ''; campSetup(); return nova; }
  const modo = tela.startsWith('escolha-') ? tela.slice(8) : atual && !atual.camp ? atual.modo : 'solo';
  preparar({ mus: nova, quem: modo === 'dueto' ? ['', ''] : [''], modo }); return nova;
}
function pegarLetra(x) {
  const m = { nome: x.trackName, autor: x.artistName, dur: x.duration, link: achado?.link, ...(achado?.yt ? { yt: achado.yt } : {}) };
  if (!x.syncedLyrics) return editor({ ...m, lrc: x.plainLyrics });
  salvarMusica({ ...m, lrc: x.syncedLyrics, palavras: x.hasWordSync ? x.lyricsfile : undefined });
}
// Linhas prontas para o palco, com as palavras dentro quando existem
const linhasDe = m => { const l = Repertorio.lerLrc(m.lrc, m.dur); return m.palavras ? Repertorio.casar(Repertorio.lerPalavras(m.palavras), l) : l; };

/* ---------- Editor: para músicas que ninguém publicou ainda ---------- */
let volta = '', ed = null;
function editor(m = {}) {
  if (tela === 'campSetup') volta = 'campSetup'; if ($('dlg').open) $('dlg').close(); Som.parar();
  ed = { arq: null, ...m };
  mostra('editor', `<section class="faixa"><div class="miolo duas"><div><h2>${L('Criar letra', 'Create lyrics', 'Crear letra')}</h2>
    <div class="campo"><label for="eNome">${L('Nome da música', 'Song name', 'Nombre de la canción')}</label><input id="eNome" maxlength="80" value="${esc(m.nome)}"></div>
    <div class="campo"><label for="eAutor">${L('Cantor', 'Artist', 'Artista')}</label><input id="eAutor" maxlength="80" value="${esc(m.autor)}"></div>
    ${NO_CLAUDE ? '' : `<div class="campo"><label for="eYt">${L('Link do YouTube (opcional)', 'YouTube link (optional)', 'Enlace de YouTube (opcional)')}</label><input id="eYt" type="url" value="${esc(m.yt)}"></div>`}
    <div class="campo"><label for="eArq">${L('Ou o arquivo de áudio (opcional)', 'Or the audio file (optional)', 'O el archivo de audio (opcional)')}</label><input id="eArq" type="file" accept="audio/*,video/mp4"><small>${L('Fica guardado só neste aparelho. Com o arquivo, a nota também fica mais precisa.', 'Stored only on this device. With the file, scoring is more accurate too.', 'Se guarda solo en este dispositivo. Con el archivo, la nota también es más precisa.')}</small></div>
    ${NO_CLAUDE ? '' : `<details id="auto"><summary>${L('Não tenho a letra: escrever a partir do áudio (experimental)', 'I do not have the lyrics: write them from the audio (experimental)', 'No tengo la letra: escribirla desde el audio (experimental)')}</summary><div class="campo" style="margin-top:12px"><label for="eLing">${L('Idioma da música', 'Song language', 'Idioma de la canción')}</label><select id="eLing">${[['portuguese', 'Português'], ['english', 'English'], ['spanish', 'Español'], ['french', 'Français'], ['italian', 'Italiano'], ['german', 'Deutsch'], ['japanese', '日本語'], ['korean', '한국어'], ['chinese', '中文'], ['hindi', 'हिन्दी'], ['arabic', 'العربية'], ['russian', 'Русский']].map(([v, n], i) => `<option value="${v}" ${i === lg ? 'selected' : ''}>${n}</option>`).join('')}</select><small>${L('Precisa do arquivo de áudio. Na primeira vez baixa cerca de 80 MB. Demora alguns minutos e erra palavras, principalmente com muito instrumento: revise antes de salvar.', 'Needs the audio file. The first time downloads about 80 MB. It takes a few minutes and gets words wrong, especially with loud instruments: review before saving.', 'Necesita el archivo. La primera vez descarga unos 80 MB. Tarda unos minutos y se equivoca, sobre todo con muchos instrumentos: revisa antes de guardar.')}</small><div><button class="bt b2 mini" id="btAuto" data-a="transcrever">${L('Escrever a letra', 'Write the lyrics', 'Escribir la letra')}</button></div><p id="autoTxt" role="status"></p></div></details>`}</div>
    <div><div class="campo"><label for="eLetra">${L('Letra, uma frase por linha', 'Lyrics, one phrase per line', 'Letra, una frase por línea')}</label><textarea id="eLetra" style="min-height:min(46vh,420px)">${esc(m.lrc)}</textarea><small>${L('Se já tiver tempos no formato [00:12.30], é só salvar.', 'If it already has [00:12.30] times, just save.', 'Si ya tiene tiempos [00:12.30], solo guarda.')}</small></div><div id="erro" role="alert"></div>
    <div class="lado"><button class="bt" data-a="marcar">${L('Marcar os tempos', 'Set the timing', 'Marcar los tiempos')}</button><button class="bt b2" data-a="salvarLetra">${L('Salvar', 'Save', 'Guardar')}</button><button class="bt b3" data-a="sairEditor">${L('Voltar', 'Back', 'Volver')}</button></div></div></div></section>`);
}
const avisa = t => { if ($('erro')) $('erro').innerHTML = `<p class="aviso">${t}</p>`; };
// Lê os campos; devolve false se faltar algo
function lerEditor() {
  ed.nome = $('eNome').value.trim(); ed.autor = $('eAutor').value.trim() || '–'; ed.lrc = $('eLetra').value.trim(); if ($('eYt')) ed.yt = $('eYt').value.trim(); ed.arq = $('eArq').files[0] || ed.arq;
  if (!ed.nome) return avisa(L('Escreva o nome da música.', 'Type the song name.', 'Escribe el nombre de la canción.')), false;
  if (!ed.lrc) return avisa(L('Cole a letra.', 'Paste the lyrics.', 'Pega la letra.')), false;
  return true;
}
function salvarLetra() {
  if (tela === 'editor' && !lerEditor()) return; const { arq, marcas, linhas, pinta, ...m } = ed; m.palavras = m.sinc = undefined; m.mao = true; // letra nova invalida os tempos antigos
  const n = salvarMusica({ ...m, arquivo: !!arq || m.arquivo }); if (arq) Repertorio.audios.poe(n.id, arq);
}
// Karaokê ao contrário: a música toca e a pessoa toca na tela no começo de cada frase
async function marcar() {
  if (!lerEditor()) return; const ls = ed.lrc.split(/\r?\n/).map(l => l.replace(/\[[^\]]*\]/g, '').trim()).filter(Boolean), yt = Som.idYoutube(ed.yt);
  Som.contexto(); ed.marcas = []; const arq = ed.arq || (ed.id && await Repertorio.audios.le(ed.id));
  mostra('marcar', `<div class="palco telao"><div class="cima"><div class="quem"><b>${esc(ed.nome)}</b><small id="mTempo">0:00</small></div></div>${yt && !arq ? '<div class="video"><div id="yt1"></div></div>' : ''}
    <div class="letra" id="mLetra"></div><div class="lado" style="justify-content:center"><button class="bater" id="bater">${L('Tocar a música', 'Play the song', 'Poner la canción')}</button></div>
    <div class="lado" style="justify-content:center"><button class="bt b3 mini" data-a="desmarcar">${L('Desfazer', 'Undo', 'Deshacer')}</button><button class="bt mini" data-a="fimMarcar">${L('Salvar', 'Save', 'Guardar')}</button><button class="bt b3 mini" data-a="voltarEditor">${L('Voltar', 'Back', 'Volver')}</button></div></div>`);
  $('topo').classList.add('some');
  const pinta = ed.pinta = () => { const i = ed.marcas.length; $('mLetra').innerHTML = `<div class="depois">${esc(ls[i - 1] || ' ')}</div><div class="agora">${esc(ls[i] ?? L('Acabou! Toque em Salvar.', 'Done! Tap Save.', '¡Listo! Toca Guardar.'))}</div><div class="depois">${esc(ls[i + 1] || ' ')}</div>`; };
  ed.linhas = ls; pinta(); let foi = false;
  try { if (arq) await Som.prepararArquivo(arq); else if (yt) await Som.prepararYoutube(yt, 'yt1'); } catch (e) { editor(ed); return avisa(esc(erroMic(e))); }
  const bate = async () => {
    if (!foi) { foi = true; if (arq || yt) { try { await Som.play(); } catch { } } else Som.iniciarFora(); $('bater').textContent = L('Começou a frase!', 'Phrase starts!', '¡Empieza la frase!'); return; }
    if (ed.marcas.length < ls.length && Som.tempo() > 0) { ed.marcas.push(Math.max(0, Som.tempo() - .18)); pinta(); } // 0,18 s = tempo de reação de quem marca
  };
  $('bater').onpointerdown = bate; $('bater').onkeydown = e => { if ([' ', 'Enter'].includes(e.key) && !e.repeat) { e.preventDefault(); bate(); } };
  timerMic = setInterval(() => { const t = Som.tempo(); if ($('mTempo')) $('mTempo').textContent = Som.anuncio() ? L('Anúncio do YouTube: espere a música', 'YouTube ad: wait for the song', 'Anuncio de YouTube: espera la canción') : Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + ` · ${ed.marcas.length}/${ls.length}`; }, 250);
}
function fimMarcar() {
  if (ed.marcas.length < 2) return; clearInterval(timerMic); Som.parar(); $('topo').classList.remove('some');
  ed.lrc = Repertorio.paraLrc(ed.marcas.map((t, i) => ({ t, txt: ed.linhas[i] }))); salvarLetra();
}
// Transcrição no próprio aparelho: o áudio não sai daqui
let operario = null;
async function transcrever() {
  const arq = $('eArq').files[0] || ed.arq || (ed.id && await Repertorio.audios.le(ed.id)), diz = t => { if ($('autoTxt')) $('autoTxt').textContent = t; };
  if (!arq) return diz(L('Escolha o arquivo de áudio primeiro.', 'Choose the audio file first.', 'Elige primero el archivo de audio.'));
  $('btAuto').disabled = true; diz(L('Abrindo o áudio…', 'Opening the audio…', 'Abriendo el audio…'));
  const fim = t => { operario?.terminate(); operario = null; diz(t); if ($('btAuto')) $('btAuto').disabled = false; };
  let audio; try { audio = await Som.mono16k(arq); } catch { return fim(erroMic({ message: 'arquivo' })); }
  operario?.terminate(); operario = new Worker('transcrever.js', { type: 'module' });
  const falhou = () => fim(L('Não consegui escrever a letra neste aparelho. Confira a internet, ou cole a letra ao lado.', 'I could not write the lyrics on this device. Check your connection, or paste the lyrics.', 'No pude escribir la letra en este dispositivo. Revisa la conexión, o pega la letra.'));
  operario.onerror = falhou;
  operario.onmessage = ({ data: d }) => {
    if (d.fase === 'baixar') diz(L('Baixando o ouvido', 'Downloading the listener', 'Descargando el oído') + `: ${Math.round(d.mb)} MB`);
    if (d.fase === 'ouvir') diz(L('Escutando a música', 'Listening to the song', 'Escuchando la canción') + `: ${d.pct}%`);
    if (d.fase === 'erro') { console.warn('transcrição', d.msg); falhou(); }
    if (d.fase === 'fim') {
      const ls = Repertorio.quebrar(d.saida); if (ls.length && $('eLetra')) $('eLetra').value = Repertorio.paraLrc(ls);
      fim(ls.length ? L('Pronto. Leia, corrija as palavras e salve. Os tempos já estão marcados.', 'Done. Read it, fix the words and save. Timing is already set.', 'Listo. Lee, corrige las palabras y guarda. Los tiempos ya están marcados.') : L('Não consegui entender palavras neste áudio.', 'I could not make out any words in this audio.', 'No entendí palabras en este audio.'));
    }
  };
  operario.postMessage({ audio, idioma: $('eLing').value }, [audio.buffer]);
}

/* ---------- Preparar: última tela antes de cantar ---------- */
// at = { mus, quem:[nomes], dueto, camp? }
function preparar(at) {
  atual = at; const m = at.mus, d = at.quem.length > 1;
  const campo = (id, v, t) => `<div class="campo"><label for="${id}">${t}</label><input id="${id}" maxlength="24" value="${esc(v)}" autocomplete="off"></div>`;
  mostra('preparar', `<section class="faixa"><div class="miolo duas"><div>
    <div>${at.aviso ? `<p class="aviso">${esc(at.aviso)}</p><br>` : ''}<h2>${esc(m.nome)}</h2><small>${esc(m.autor)}</small></div>
    ${at.camp ? `<h3>${at.quem.map(esc).join(' × ')}</h3>` : campo('nome', nome, d ? L('Cantor 1', 'Singer 1', 'Cantante 1') : L('Seu nome', 'Your name', 'Tu nombre')) + (d ? campo('nome2', nome2, L('Cantor 2', 'Singer 2', 'Cantante 2')) : '')}
    ${d ? `<small>${L('O microfone é um só: o Gogó separa as vozes pelos turnos. Cante só na sua vez; no "juntos", os dois ganham os mesmos pontos.', 'There is one microphone: Gogó tells voices apart by turns. Sing only on your turn; in "together", both earn the same points.', 'Hay un solo micrófono: Gogó separa las voces por turnos. Canta solo en tu turno; en "juntos", ambos ganan los mismos puntos.')}</small>` : ''}
    ${m.tipo === 'minha' ? `<div class="campo"><label for="fonte">${L('De onde vem a música', 'Where the music comes from', 'De dónde viene la música')}</label><select id="fonte">${NO_CLAUDE ? '' : `<option value="yt">${L('Vídeo do YouTube, com o som aqui', 'YouTube video, sound plays here', 'Video de YouTube, con el sonido aquí')}</option>`}<option value="arquivo">${L('Arquivo de áudio meu (nota mais precisa)', 'My own audio file (more accurate score)', 'Un archivo de audio mío (nota más precisa)')}</option><option value="fora">${L('Toco por fora (Spotify, TV, caixa de som…)', 'I play it elsewhere (Spotify, TV, speaker…)', 'La pongo aparte (Spotify, TV, altavoz…)')}</option></select></div><div id="fonteX" class="campo"></div>${at.camp ? '' : `<div><button class="bt b3 mini" data-a="editarLetra">${L('Corrigir a letra', 'Edit lyrics', 'Corregir la letra')}</button></div>`}`
      : m.tipo === 'capela' ? `<p>${L('Cante o que vier à cabeça, sem música nenhuma. Pelo menos 20 segundos, para eu conseguir avaliar.', 'Sing whatever comes to mind, with no music at all. At least 20 seconds, so I can judge it.', 'Canta lo que se te ocurra, sin música. Al menos 20 segundos, para que pueda evaluar.')}${d ? ' ' + L('Em dueto, vocês se revezam a cada 15 segundos: cantem pelo menos 1 minuto.', 'In a duet you swap every 15 seconds: sing for at least 1 minute.', 'En dueto se turnan cada 15 segundos: canten al menos 1 minuto.') : ''}</p><small>${L('A nota sai quando você tocar em "Terminei" ou ficar em silêncio por 12 segundos. Sem melodia para comparar, eu avalio se a sua voz fica no tom, firme e com expressão.', 'The score comes when you tap "Done" or stay silent for 12 seconds. With no melody to compare, I judge whether your voice stays in key, steady and expressive.', 'La nota sale cuando toques "Terminé" o estés 12 segundos en silencio. Sin melodía para comparar, evalúo si tu voz se mantiene en el tono, firme y con expresión.')}</small>`
      : m.tipo === 'livre' ? `<div class="campo"><label for="qual">${L('Que música vai ser? (opcional)', 'Which song? (optional)', '¿Qué canción será? (opcional)')}</label><input id="qual" maxlength="60" autocomplete="off"></div>${NO_CLAUDE ? '' : `<div><button class="bt b2 mini" data-a="buscarQual">${L('Buscar a letra desta música', 'Find lyrics for this song', 'Buscar la letra de esta canción')}</button></div>`}<small>${L('Sabendo a música, eu meço ritmo e entradas de verdade.', 'If I know the song, I can truly measure timing and entries.', 'Si sé la canción, mido de verdad el ritmo y las entradas.')}</small><small>${L('Depois do 3, 2, 1, solte a música em qualquer lugar e cante. A nota sai quando você tocar em "Terminei" ou ficar em silêncio por 12 segundos.', 'After 3, 2, 1, start the music anywhere and sing. The score comes when you tap "Done" or stay silent for 12 seconds.', 'Después del 3, 2, 1, pon la música donde quieras y canta. La nota sale al tocar "Terminé" o tras 12 segundos de silencio.')}</small>`
      : `<div class="campo"><label for="tom">${L('Tom', 'Key', 'Tono')}: <b id="tomV">${pref.tom > 0 ? '+' : ''}${pref.tom}</b></label><input type="range" id="tom" min="-5" max="5" value="${pref.tom}"></div><small>${L('Pode cantar uma oitava abaixo ou acima, vale igual.', 'Singing an octave higher or lower counts the same.', 'Puedes cantar una octava arriba o abajo, vale igual.')}</small>`}
    </div><div>
    ${at.camp ? `<p>${L('Nível da nota', 'Scoring level', 'Nivel de la nota')}: <b>${NIVEIS()[F.nivel || 'dificil']}</b></p>` : escolheNivel(pref.nivel, 'nivelNota')}
    ${m.tipo === 'capela' ? '' : `<label class="op"><input type="checkbox" id="fone" ${pref.fone ? 'checked' : ''}><span>${L('Estou de fone', 'I am wearing headphones', 'Uso auriculares')}<small>${L('Deixa a nota mais justa: o microfone ouve só a sua voz.', 'Makes scoring fairer: the mic hears only your voice.', 'Hace la nota más justa: el micrófono oye solo tu voz.')}</small></span></label>`}
    ${m.linhas ? `<label class="op"><input type="checkbox" id="guia" ${pref.guia ? 'checked' : ''}><span>${L('Tocar a melodia-guia', 'Play the guide melody', 'Tocar la melodía guía')}<small>${L('Só com fone, para o microfone não ouvir a guia no seu lugar.', 'Headphones only, so the mic does not hear the guide instead of you.', 'Solo con auriculares, para que el micrófono no oiga la guía.')}</small></span></label>` : ''}
    <div class="campo"><div class="medidor"><i id="nivel"></i></div><div class="lado entre"><small id="micTxt">${L('Teste antes: cante um "aaa".', 'Test first: sing an "aah".', 'Prueba antes: canta una "aaa".')}</small><button class="bt b3 mini" data-a="testarMic">${L('Testar minha voz', 'Test my voice', 'Probar mi voz')}</button></div><small id="micOk" role="status">${nivelVoz != null && nivelDe === (at.camp ? at.quem[0] : nome) ? L('Voz já aprendida. Mudou de lugar ou de cantor? Teste de novo.', 'Voice already learned. New spot or new singer? Test again.', 'Voz ya aprendida. ¿Otro lugar u otro cantante? Prueba de nuevo.') : ''}</small></div>
    <div id="erro" role="alert"></div>
    <div class="lado"><button class="bt" id="vai" data-a="cantar">${L('Começar', 'Start', 'Empezar')}</button>${at.camp && Campeonato.podeTrocar(F) ? `<button class="bt b3" data-a="trocar">${L('Sortear outra', 'Draw another', 'Sortear otra')}</button>` : ''}<button class="bt b3" data-a="${at.camp ? 'camp' : 'voltarEscolha'}">${L('Voltar', 'Back', 'Volver')}</button></div></div></div></section>`);
  // O vídeo é o padrão; só muda se a pessoa já escolheu outra coisa para esta música
  if ($('fonte')) $('fonte').value = m.fonte && !(NO_CLAUDE && m.fonte === 'yt') ? m.fonte : m.yt && !NO_CLAUDE ? 'yt' : m.arquivo ? 'arquivo' : NO_CLAUDE ? 'fora' : 'yt';
  fonteMudou(); guiaPode();
}
function guiaPode() { const g = $('guia'); if (g && $('fone')) { g.disabled = !$('fone').checked; if (g.disabled) g.checked = false; } }
function fonteMudou() {
  const f = $('fonte'), x = $('fonteX'); if (!f) return;
  const m = atual.mus, busca = extra => esc('https://www.youtube.com/results?search_query=' + encodeURIComponent(m.nome + ' ' + (m.autor || '').replace('–', '') + extra)), id = Som.idYoutube(m.yt);
  x.innerHTML = f.value === 'yt' ? `${id ? `<div class="previa"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" width="160" height="90"><div><b id="ytNome">${L('Vídeo escolhido', 'Video chosen', 'Video elegido')}</b><small>${L('Toca aqui dentro, com som.', 'Plays right here, with sound.', 'Suena aquí mismo.')}</small></div></div>`
      : `<p><b>${L('Falta o vídeo desta música.', 'This song needs a video.', 'Falta el video de esta canción.')}</b> ${L('Abra a busca, copie o link do vídeo e volte aqui.', 'Open the search, copy the video link and come back.', 'Abre la búsqueda, copia el enlace del video y vuelve.')}</p>`}
      <div class="lado"><a class="bt ${id ? 'b3' : 'b2'} mini" href="${busca(' karaoke')}" target="_blank" rel="noopener">${L('Buscar karaokê', 'Find karaoke', 'Buscar karaoke')}</a><a class="bt b3 mini" href="${busca(L(' áudio oficial', ' official audio', ' audio oficial'))}" target="_blank" rel="noopener">${L('Buscar a original', 'Find the original', 'Buscar la original')}</a></div>
      <label for="yt">${id ? L('Trocar o vídeo', 'Change the video', 'Cambiar el video') : L('Link do vídeo', 'Video link', 'Enlace del video')}</label><div class="lado" style="flex-wrap:nowrap"><input id="yt" type="url" value="${esc(m.yt || '')}" placeholder="https://www.youtube.com/watch?v=…">${navigator.clipboard?.readText ? `<button class="bt b2 mini" data-a="colarYt">${L('Colar', 'Paste', 'Pegar')}</button>` : ''}</div>
      <small>${L('Karaokê, sem a voz do cantor, dá a nota mais justa. Com a original, use fone e prefira o áudio oficial: clipe costuma ter abertura e cenas que tiram a letra do tempo.', 'Karaoke versions, without the singer, score most fairly. With the original, wear headphones and pick the official audio: video clips often have intros and scenes that throw the lyrics off.', 'El karaoke, sin la voz del cantante, da la nota más justa. Con la original, usa auriculares y elige el audio oficial: los clips suelen tener introducciones y escenas que desajustan la letra.')}</small>`
    : f.value === 'arquivo' ? `<label for="arq">${m.arquivo ? L('Áudio já guardado. Trocar arquivo:', 'Audio already stored. Replace file:', 'Audio ya guardado. Cambiar archivo:') : L('Arquivo de áudio', 'Audio file', 'Archivo de audio')}</label><input id="arq" type="file" accept="audio/*"><small>${L('Fica só no seu aparelho.', 'It stays on your device.', 'Se queda en tu dispositivo.')}</small>`
    : `${m.link && !m.yt ? `<div><a class="bt b2 mini" href="${esc(m.link)}" target="_blank" rel="noopener">${L('Abrir a música', 'Open the song', 'Abrir la canción')}</a></div>` : ''}<small>${L('Depois do 3, 2, 1, solte a música. Se a letra ficar fora do tempo, use os botões "Letra antes" e "Letra depois" no palco.', 'After 3, 2, 1, press play on the song. If the lyrics drift, use the "Lyrics earlier" and "Lyrics later" buttons on stage.', 'Después del 3, 2, 1, pon la canción. Si la letra no coincide, usa los botones "Letra antes" y "Letra después" en el escenario.')}</small>`;
  if (f.value === 'yt' && id) conferirVideo(m, id);
}
// Mostra o nome do vídeo e avisa antes de cantar se ele não puder tocar fora do YouTube
async function conferirVideo(m, id) {
  const v = await Repertorio.sobreVideo(id); if (atual?.mus !== m || !$('ytNome') || Som.idYoutube(m.yt) !== id) return;
  if (v.nome) $('ytNome').textContent = v.nome; if (v.bloqueado) falha(new Error('youtube'));
}
// Link novo vindo do campo, do botão Colar ou de um Ctrl+V em qualquer lugar da tela
function usarVideo(txt) {
  const id = Som.idYoutube(txt); if (!id || tela !== 'preparar' || !$('fonte') || NO_CLAUDE) return false;
  const m = atual.mus; m.yt = 'https://www.youtube.com/watch?v=' + id; m.fonte = 'yt'; guarda.poe('minhas', minhas); $('erro').innerHTML = ''; $('fonte').value = 'yt'; fonteMudou(); return true;
}
// Voltou da busca com o link copiado? Se o navegador já tem permissão, ele entra sozinho
addEventListener('focus', async () => {
  if (tela !== 'preparar' || $('fonte')?.value !== 'yt' || atual.mus.yt) return;
  try { if ((await navigator.permissions.query({ name: 'clipboard-read' })).state === 'granted') usarVideo(await navigator.clipboard.readText()); } catch { }
});
const erroMic = e => e?.name === 'NotAllowedError' ? (NO_CLAUDE ? L('Sem acesso ao microfone. Abra esta página no navegador do celular ou do computador (não no app do Claude) e autorize.', 'No microphone access. Open this page in your phone or computer browser (not the Claude app) and allow it.', 'Sin acceso al micrófono. Abre esta página en el navegador (no en la app de Claude) y autorízalo.') : L('O microfone está bloqueado. Toque no cadeado ao lado do endereço, libere o microfone e tente de novo.', 'The microphone is blocked. Tap the lock next to the address, allow the microphone and try again.', 'El micrófono está bloqueado. Toca el candado junto a la dirección, permítelo e inténtalo de nuevo.'))
  : e?.message === 'youtube' ? L('Este vídeo não deixa tocar fora do YouTube. Escolha outro ou toque a música por fora.', 'This video cannot be played outside YouTube. Pick another or play the song elsewhere.', 'Este video no se puede reproducir fuera de YouTube. Elige otro o pon la canción aparte.')
  : e?.message === 'colar' ? L('Não achei um link do YouTube copiado. Copie o link do vídeo e toque em Colar de novo.', 'No copied YouTube link found. Copy the video link and tap Paste again.', 'No encontré un enlace de YouTube copiado. Copia el enlace del video y toca Pegar otra vez.')
  : e?.message === 'link' ? L('Falta o link do vídeo do YouTube. Se preferir cantar sem vídeo, escolha "Toco por fora".', 'The YouTube video link is missing. To sing without a video, choose "I play it elsewhere".', 'Falta el enlace del video de YouTube. Para cantar sin video, elige "La pongo aparte".')
  : e?.message === 'arquivo' ? L('Escolha um arquivo de áudio que o navegador consiga abrir, como MP3 ou WAV.', 'Pick an audio file the browser can open, such as MP3 or WAV.', 'Elige un archivo de audio que el navegador pueda abrir, como MP3 o WAV.')
  : L('Não encontrei um microfone neste aparelho. Conecte um e tente de novo.', 'No microphone found on this device. Connect one and try again.', 'No encontré un micrófono en este dispositivo. Conecta uno e inténtalo de nuevo.');
const falha = e => { if ($('erro')) $('erro').innerHTML = `<p class="aviso">${esc(erroMic(e))}</p>`; };
const NOTA = ['Dó', 'Dó#', 'Ré', 'Ré#', 'Mi', 'Fá', 'Fá#', 'Sol', 'Sol#', 'Lá', 'Lá#', 'Si'], NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
async function testarMic() {
  try { await Som.abrirMic(!!$('fone')?.checked); } catch (e) { return falha(e); }
  clearInterval(timerMic); const niveis = [];
  timerMic = setInterval(() => {
    const f = Som.ouvir(); if (!$('nivel')) return;
    $('nivel').style.transform = `scaleX(${Math.max(0, Math.min(1, (f.r + 65) / 50))})`;
    if (f.c > .88 && f.r > -50) niveis.push(f.r);
    if (niveis.length === 20) { nivelVoz = Motor.percentil(niveis, .7); nivelDe = atual.camp ? atual.quem[0] : $('nome').value.trim(); $('micOk').textContent = L('Voz aprendida: sons mais distantes serão ignorados.', 'Voice learned: more distant sounds will be ignored.', 'Voz aprendida: se ignorarán sonidos más lejanos.'); }
    if (f.c > .85 && f.r > -50) $('micTxt').textContent = L('Ouvi a nota ', 'I hear ', 'Oigo la nota ') + (lg === 1 ? NOTE : NOTA)[((Math.round(f.m) % 12) + 12) % 12] + '.';
  }, 60);
}

/* ---------- Palco ---------- */
async function cantar() {
  const at = atual, m = at.mus; clearInterval(timerMic);
  // guarda as escolhas da tela
  if ($('nome')) { nome = $('nome').value.trim(); guarda.poe('nome', nome); at.quem[0] = nome || L('Cantor 1', 'Singer 1', 'Cantante 1'); }
  if ($('nome2')) { nome2 = $('nome2').value.trim(); guarda.poe('nome2', nome2); at.quem[1] = nome2 || L('Cantor 2', 'Singer 2', 'Cantante 2'); }
  if ($('fone')) pref.fone = $('fone').checked; pref.guia = !!$('guia')?.checked; if ($('tom')) pref.tom = +$('tom').value; guarda.poe('pref', pref);
  const fonte = m.linhas ? 'app' : $('fonte')?.value || 'fora', arqNovo = $('arq')?.files[0], linkYt = $('yt')?.value;
  if ($('fonte')) { m.fonte = fonte; guarda.poe('minhas', minhas); }
  at.rotulo = $('qual')?.value.trim() || m.nome;
  const b = $('vai'), txt = b.textContent; b.disabled = true; b.textContent = L('Preparando…', 'Getting ready…', 'Preparando…');
  const s = { m, fonte, quem: at.quem, quadros: [], corte: -48, linhas: null, notas: null, croma: null, vivo: at.quem.map(() => 0), gravando: false, ultVoz: 0, aj: { a: 0, k: 0 }, ancoras: [], mapa: null,
    nivel: at.quem.length === 1 && nivelVoz != null && nivelDe === (at.camp ? at.quem[0] : nome) ? nivelVoz : undefined }; // só vale para quem fez o teste
  try {
    Som.contexto(); // precisa acontecer dentro do toque
    if (fonte === 'yt' && !Som.idYoutube(linkYt)) throw new Error('link');
    const arq = fonte === 'arquivo' ? arqNovo || (m.arquivo && await Repertorio.audios.le(m.id)) : null;
    if (fonte === 'arquivo' && !arq) throw new Error('arquivo');
    if (arqNovo) { m.arquivo = true; guarda.poe('minhas', minhas); Repertorio.audios.poe(m.id, arqNovo); } // da próxima vez não precisa escolher de novo
    await Som.abrirMic(pref.fone && m.tipo !== 'capela');
    if (fonte === 'app') { s.dados = Musicas.montar(m, pref.tom); s.notas = s.dados.notas; s.linhas = s.dados.linhas; s.dur = s.dados.dur; s.notas.forEach(n => { n.q = s.linhas.find(l => n.t >= l.t - .001 && n.t < l.f)?.q; }); }
    else if (m.lrc) { s.linhas = linhasDe(m); if (!s.linhas.length) { s.parada = m.lrc; s.linhas = null; } else { s.base = s.linhas; s.dur0 = s.dur = Math.max(m.dur || 0, s.linhas[s.linhas.length - 1].f + 3); } }
    if (fonte === 'arquivo') { try { s.croma = await Som.analisarArquivo(arq); } catch { throw new Error('arquivo'); } await Som.prepararArquivo(arq); }
  } catch (e) { Som.fecharMic(); Som.parar(); b.disabled = false; b.textContent = txt; return falha(e); }
  // 1ª fase por votação: as cadeiras ficam no palco e a nota ao vivo some, para não influenciar ninguém
  if (at.camp?.tipo === 'class' && F?.juri?.nomes) s.juri = { nomes: Campeonato.cadeiras(F, at.camp.quem[0]), virou: new Set() };
  s.nivelNota = at.camp ? F.nivel || 'dificil' : pref.nivel;
  s.notas10 = !!at.camp && Campeonato.porNotas(F); // jurados no celular: a nota do Gogó fica escondida até eles votarem
  sessao = s; const d = s.quem.length > 1;
  mostra('palco', `<div class="palco ${pref.telao ? 'telao' : ''} ${s.juri ? 'comJuri' : ''}"><div class="cima">${mascote('normal')}<div class="quem"><b>${esc(at.rotulo)}</b><small><span class="grava"></span><span id="relogio">0:00</span><span id="ouve"></span></small></div>${s.juri ? `<div class="vivo"><span id="votos">0/${s.juri.nomes.length}</span><small>${esc(s.quem[0])}</small></div>` : s.notas10 ? `<div class="vivo"><small>${L('Os jurados decidem', 'The judges decide', 'Deciden los jurados')}</small></div>` : s.quem.map((q, i) => `<div class="vivo p${i}"><span id="v${i}">–</span><small>${esc(q)}</small></div>`).join('')}</div>
    ${s.juri ? cadeiras(s) : ''}
    ${d ? '<div class="vez" id="vez">&nbsp;</div>' : ''}
    <div class="meio ${pref.letra}" id="meio"><div class="visual">${fonte === 'yt' ? '<div class="video"><div id="yt1"></div></div>' : ''}
    <canvas id="pista" aria-label="${L('Desenho da sua voz em tempo real', 'Your voice drawn live', 'Dibujo de tu voz en vivo')}"></canvas></div>
    <div class="toda" id="letra" ${s.linhas || s.parada ? '' : 'hidden'}>${s.parada ? `<div class="rolo parada">${esc(s.parada)}</div>` : ''}</div></div>
    <p class="dicaT" id="dicaT" role="status" hidden></p>
    <div class="lado" style="justify-content:center">${s.linhas && !s.notas ? `<button class="bt b2 mini" data-a="sincro">${L('A 1ª frase começou agora', 'First phrase starts now', 'La 1ª frase empezó ahora')}</button><button class="bt b3 mini" data-a="lrc" data-d="-0.5">${L('Letra antes', 'Lyrics earlier', 'Letra antes')}</button><button class="bt b3 mini" data-a="lrc" data-d="0.5">${L('Letra depois', 'Lyrics later', 'Letra después')}</button>` : ''}<button class="bt b3 mini" data-a="telao">${L('Telão', 'Big screen', 'Pantalla grande')}</button>${s.linhas || s.parada ? `<select id="ondeLetra" class="ondeLetra" aria-label="${L('Onde a letra aparece', 'Where the lyrics appear', 'Dónde aparece la letra')}">${Object.entries({ direita: L('Letra à direita', 'Lyrics on the right', 'Letra a la derecha'), esquerda: L('Letra à esquerda', 'Lyrics on the left', 'Letra a la izquierda'), baixo: L('Letra embaixo', 'Lyrics below', 'Letra abajo'), centro: L('Letra no centro', 'Lyrics in the center', 'Letra en el centro') }).map(([k, v]) => `<option value="${k}" ${pref.letra === k ? 'selected' : ''}>${v}</option>`).join('')}</select>` : ''}<button class="bt mini" data-a="terminar">${L('Terminei', 'Done', 'Terminé')}</button><button class="bt b3 mini" data-a="cancelar">${L('Cancelar', 'Cancel', 'Cancelar')}</button></div>
    <div class="conta" id="conta"><h2>${d ? s.quem.map(esc).join(' × ') : esc(s.quem[0])}</h2><b id="cn">3</b><p>${L('Silêncio: medindo o barulho da sala…', 'Quiet: measuring room noise…', 'Silencio: midiendo el ruido de la sala…')}</p></div></div>`);
  if (fonte === 'yt') { try { await Som.prepararYoutube(Som.idYoutube(linkYt), 'yt1'); m.yt = linkYt; guarda.poe('minhas', minhas); s.chave = Som.idYoutube(linkYt); } catch (e) { if (sessao !== s) return; Som.fecharMic(); Som.parar(); preparar(at); $('fonte').value = 'yt'; fonteMudou(); return falha(e); } if (sessao !== s) return Som.parar(); }

  if (fonte === 'arquivo') s.chave = 'arquivo';
  if (s.base && s.chave) { // letra no tempo deste vídeo
    const certo = m.sinc?.[s.chave] || Repertorio.acerto(s.chave, m); if (certo) ajustarLetra(s, certo); else if (NO_CLAUDE === false) await Promise.race([letraDoVideo(s, Som.duracao()), new Promise(r => setTimeout(r, 4000))]);
    if (sessao !== s) return Som.parar();
    /* Vídeo com outra duração: não dá para saber onde a música começa, e letra correndo na hora errada atrapalha quem
       canta e estraga o ritmo. Então ela espera, inteira na tela, até ouvir a voz ou alguém tocar na 1ª frase. */
    if (s.outra) { s.espera = true; const x = Math.round(Som.duracao() - m.dur), n = Math.abs(x); dicaTempo(L(`Este vídeo é ${n} s mais ${x > 0 ? 'longo' : 'curto'} que a música gravada. A letra espera você: comece a cantar ou toque na 1ª frase quando ela começar.`, `This video is ${n} s ${x > 0 ? 'longer' : 'shorter'} than the recorded song. The lyrics wait for you: start singing, or tap the first phrase when it starts.`, `Este video dura ${n} s ${x > 0 ? 'más' : 'menos'} que la canción grabada. La letra te espera: empieza a cantar o toca la 1ª frase cuando empiece.`)); }
  }

  /* Contagem 3, 2, 1: mede o volume da sala (já com o acompanhamento tocando) para saber o que NÃO é voz */
  const passo = m.linhas ? Math.max(.55, m.un * (m.comp === 3 ? 1.5 : 2)) : .9, ctx = Som.contexto(), t0 = ctx.currentTime + .15 + 3 * passo;
  if (fonte === 'app') Som.tocarApp(m, s.dados, t0, pref.guia, passo);
  Som.simularAgora?.(s, t0);
  const amb = [], escuta = setInterval(() => amb.push(Som.ouvir().r), 40);
  for (const n of [3, 2, 1]) { if ($('cn')) $('cn').textContent = n; await new Promise(r => setTimeout(r, passo * 1000)); }
  clearInterval(escuta); if (sessao !== s) return;
  s.corte = Math.max(-56, Math.min(-38, Motor.percentil(amb, .3) + 7)); // quem conversa na contagem não pode virar "barulho da sala"
  $('conta').remove();
  if (fonte === 'fora') Som.iniciarFora();
  else if (fonte !== 'app') try { await Som.play(); } catch { }
  Som.gravar(); s.gravando = true; Som.erroVideo = () => { if (sessao === s) { cancelar(); falha(new Error('youtube')); } };
  s.captura = setInterval(() => capturar(s), 20); s.placar = setInterval(() => aoVivo(s), 700);
  if (m.tipo === 'capela') dicaTempo(L('Sem música: só a sua voz. Quando acabar, toque em "Terminei".', 'No music: just your voice. When you finish, tap "Done".', 'Sin música: solo tu voz. Cuando acabes, toca "Terminé".'));
  requestAnimationFrame(() => desenhar(s));
  try { s.tela = await navigator.wakeLock?.request('screen'); } catch { } // não deixa a tela apagar
}
// De quem é a vez neste instante? 0, 1 ou 2 (juntos)
function vezDe(s, t) {
  if (s.quem.length < 2) return 0;
  if (s.espera) return s.linhas[0].q;
  if (s.linhas) { let q = s.linhas[0].q; const tl = tLetra(s, t); for (const l of s.linhas) if (l.t - .25 <= tl) q = l.q; return q; }
  return Math.floor(Math.max(0, t) / 15) % 2;
}
function capturar(s) {
  if (sessao !== s || !s.gravando) return;
  if (Som.acabou()) { s.acabou = true; return terminar(); }
  const toca = Som.tocando(); Som.pausarGravacao(!toca); if (!toca) return; // vídeo pausado ou em anúncio não conta
  const t = Som.tempo() - Som.ATRASO_JANELA, u = s.quadros[s.quadros.length - 1];
  if (u && t <= u.t) { if (t < u.t - 1) s.quadros = s.quadros.filter(f => f.t < t); return; } // voltou a música: descarta o que será recantado
  const f = Som.ouvir(); f.t = t; f.q = vezDe(s, t); s.quadros.push(f);
  if (f.c > .78 && f.r > s.corte) s.ultVoz = t;
  if (s.fonte === 'app' ? t > s.dur + .5 : s.fonte === 'fora' && s.dur ? t > s.dur : s.fonte === 'fora' && t > 20 && t - s.ultVoz > 12) terminar();
}
// Monta a referência de um cantor e chama o motor
function avaliarCantor(s, i, ate) {
  const d = s.quem.length > 1, meu = x => !d || x.q === i || x.q === 2, q = s.quadros.filter(meu), linhas = s.espera ? null : s.linhas; // letra que nunca foi acertada não pode tirar ponto de ritmo
  const u = s.quadros[s.quadros.length - 1]?.t ?? 0, fim = ate ?? (s.fonte === 'app' || (s.fonte === 'arquivo' && !s.acabou) ? 1e9 : u + 1);
  // Com letra ou melodia, fim = música inteira: quem para no meio perde as notas que faltaram.
  // Se o áudio acabou sozinho antes da letra, só vale a letra que coube nele
  const r = Motor.avaliar(q, { minimo: s.m.tipo === 'capela' ? 8 : 0, ate: s.notas || linhas ? fim : Math.min(fim, u), tempo: d ? q.length * .02 : undefined, croma: s.croma, nivelVoz: s.nivel,
    notas: s.notas?.filter(meu), linhas: linhas?.filter(meu) }, s.corte);
  r.nivel = s.nivelNota; r.pura = r.nota; r.nota = Math.round(Motor.nivelar(r.nota, r.nivel, r.dados.canto) * 10) / 10; return r; // o nível só entra aqui, na hora de dar a nota
}
function aoVivo(s) {
  if (sessao !== s || !s.gravando) return; const t = Som.tempo();
  s.quem.forEach((_, i) => { const r = avaliarCantor(s, i, t - .4); if (!s.juri && !s.notas10 && (r.nota || t > 8)) { s.vivo[i] = r.nota; $('v' + i).textContent = Math.round(r.nota); }
    if (!i && s.espera) { const v = !(r.dados.musica > 34) && vozEntrou(s.quadros, s.corte, s.base[0].t); if (v) { const j = acertarFrase(s.aj, s.base, [], 0, v).j; s.espera = false; ajustarLetra(s, j); avisarAcerto(s); } }
    if (!i && s.base && !s.espera && s.quem.length === 1) { const e = encaixeFirme(r.dados, t, 4); if (e) { s.mapa = e; dicaTempo(''); } } // a letra segue a música que você está seguindo
    if (!i && $('ouve')) $('ouve').textContent = r.dados.ouviu > 2 && (r.dados.origem || r.dados.musica > 34) ? ' · ' + L('ouço mais música que voz', 'hearing more music than voice', 'oigo más música que voz') : ''; });
}
/* Pista: blocos = notas da música; linha = a sua voz */
function desenhar(s) {
  const c = $('pista'); if (sessao !== s || !c) return;
  const dpr = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight, t = Som.tempo(), g = c.getContext('2d');
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const seg = Math.max(5, Math.min(9, W / 110)), agora = W * (s.notas ? .35 : .8), X = x => agora + (x - t) * W / seg;
  const rec = []; for (let i = s.quadros.length - 1; i >= 0 && s.quadros[i].t > t - seg; i--) rec.push(s.quadros[i]);
  const voz = rec.filter(f => f.c > .78 && f.r > s.corte && f.m > 34 && f.m < 90);
  let a, b;
  if (s.notas) { a = Math.min(...s.notas.map(n => n.m)) - 3; b = Math.max(...s.notas.map(n => n.m)) + 3; }
  else { const m = voz.map(f => f.m), md = m.length ? Motor.mediana(m) : 57; s.centro = (s.centro ?? md) * .96 + md * .04; a = s.centro - 11; b = s.centro + 11; }
  const Y = m => H - (m - a) / (b - a) * H, alt = Math.max(9, Math.min(20, H / (b - a) * .95)), cor = ['#ffd43a', '#8fe3ff', '#fff3e2'], d = s.quem.length > 1;
  g.fillStyle = '#ffffff0f'; for (let m = Math.ceil(a); m < b; m++) if ([0, 2, 4, 5, 7, 9, 11].includes(((m % 12) + 12) % 12)) g.fillRect(0, Y(m), W, 1);
  if (s.notas) for (const n of s.notas) {
    const x = X(n.t), w = n.d * W / seg - 3; if (x + w < 0 || x > W) continue;
    g.fillStyle = d ? cor[n.q] : cor[0]; g.globalAlpha = n.t + n.d < t ? .35 : .95; g.beginPath(); g.roundRect ? g.roundRect(x, Y(n.m) - alt / 2, w, alt, alt / 2) : g.rect(x, Y(n.m) - alt / 2, w, alt); g.fill();
  }
  g.globalAlpha = 1; g.fillStyle = '#ffffff40'; g.fillRect(agora, 0, 2, H);
  // a voz é desenhada na oitava da música, para homem e mulher verem o mesmo desenho
  g.strokeStyle = s.notas ? '#ff6b57' : '#ffd43a'; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); let ant = null, ult = null;
  for (const f of voz) {
    let m = f.m;
    if (s.notas) { const n = s.notas.find(n => f.t < n.t + n.d + .1) || s.notas[s.notas.length - 1]; m = n.m + Motor.dobra(f.m - n.m); }
    const x = X(f.t), y = Y(m); ult ??= [x, y];
    ant && ant.t - f.t < .1 && Math.abs(ant.m - m) < 3 ? g.lineTo(x, y) : g.moveTo(x, y); ant = { t: f.t, m };
  }
  g.stroke(); if (ult && t - voz[0].t < .15) { g.fillStyle = '#fff'; g.beginPath(); g.arc(ult[0], ult[1], 8, 0, 7); g.fill(); }
  // relógio = posição exata da música que está tocando
  const mmss = x => Math.floor(Math.max(0, x) / 60) + ':' + String(Math.floor(Math.max(0, x) % 60)).padStart(2, '0'), tot = s.fonte === 'app' ? s.dur : Som.duracao(), rel = Som.anuncio() ? L('Anúncio do YouTube', 'YouTube ad', 'Anuncio de YouTube') : mmss(t) + (tot ? ' / ' + mmss(tot) : '');
  if (s.ultRel !== rel) $('relogio').textContent = s.ultRel = rel;
  letra(s, t); requestAnimationFrame(() => desenhar(s));
}
function letra(s, t) {
  const q = vezDe(s, t);
  if ($('vez') && s.ultVez !== q) { s.ultVez = q; $('vez').className = 'vez q' + q; $('vez').textContent = q === 2 ? L('Juntos!', 'Together!', '¡Juntos!') : L('Vez de ', 'Turn: ', 'Turno de ') + s.quem[q]; }
  if (!s.linhas) return;
  if (s.desenhada !== s.base && s.base || !s.nos) montarLetra(s);
  if (s.espera) { t = -1; } else t = tLetra(s, t);
  let i = s.espera ? 0 : s.linhas.findIndex(l => t < l.f + .15); if (i < 0) i = s.linhas.length - 1;
  const l = s.linhas[i], k = s.espera ? 0 : l.silabas ? l.silabas.filter(x => x.t <= t).length : t >= l.t ? 1 : 0;
  // Pausa antes da frase: três bolinhas vão sumindo até a hora de entrar
  const falta = l.t - t, antes = s.linhas[i - 1]?.f ?? 0, bolas = Som.anuncio() ? L('Espere o anúncio acabar', 'Wait for the ad to end', 'Espera a que acabe el anuncio') : s.espera ? L('Toque na 1ª frase quando ela começar', 'Tap the first phrase when it starts', 'Toca la 1ª frase cuando empiece') : falta > 0 && l.t - antes > 2.5 && falta < 60 ? '●'.repeat(Math.min(3, Math.ceil(falta))) + (falta > 4 ? ' ' + Math.ceil(falta) + ' s' : '') : '';
  if ($('entra').textContent !== bolas) $('entra').textContent = bolas;
  if (s.ultLetra === i + '/' + k) return;
  const mudou = !s.ultLetra || s.ultI !== i; s.ultLetra = i + '/' + k; s.ultI = i;
  if (mudou) s.nos.forEach((n, j) => { n.classList.toggle('agora', j === i); n.classList.toggle('passou', j < i); if (j !== i) for (const x of n.children) x.classList.remove('foi'); });
  [...s.nos[i].children].forEach((x, j) => x.classList.toggle('foi', j < k));
  if (mudou) rolarLetra(s);
}
// A letra inteira fica na tela; tocar em uma frase diz "é esta que está tocando agora"
function montarLetra(s) {
  s.desenhada = s.base; s.ultLetra = ''; const toca = !!s.base;
  $('letra').innerHTML = `<div class="entra" id="entra"></div><div class="rolo" id="rolo">${s.linhas.map((l, i) => `<${toca ? 'button tabindex="-1" data-a="frase"' : 'p'} class="fr q${s.quem.length > 1 ? l.q : 0}" data-i="${i}">${l.silabas ? l.silabas.map(x => `<i>${esc(x.s)}${x.junta ? '' : ' '}</i>`).join('') : `<i>${esc(l.txt)}</i>`}</${toca ? 'button' : 'p'}>`).join('')}</div>`;
  const r = $('rolo'); s.nos = [...r.children];
  for (const e of ['wheel', 'touchmove']) r.addEventListener(e, () => { s.rolou = performance.now(); }, { passive: true }); // quem está procurando uma frase não é puxado de volta
}
function rolarLetra(s) {
  const r = $('rolo'), n = s?.nos?.[s.ultI]; if (!r || !n || performance.now() - (s.rolou ?? -1e9) < 5000) return;
  r.scrollTo({ top: n.offsetTop - r.clientHeight * .4 + n.offsetHeight / 2, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
function fecharPalco() { const s = sessao; if (!s) return; s.gravando = false; clearInterval(s.captura); clearInterval(s.placar); s.tela?.release?.(); }
function cancelar() { fecharPalco(); sessao = null; Som.parar(); Som.fecharMic(); preparar(atual); }

/* ---------- Jurados: cadeiras que viram ----------
   Cada jurado toca na própria cadeira (ou aperta o número dela no teclado). Tocar de novo desfaz.
   Sem som ao virar: o microfone está gravando e o barulho entraria na nota. */
const CADEIRA = de_frente => `<svg viewBox="0 0 64 52" aria-hidden="true">${de_frente ? '<path d="M13 9q19-9 38 0v31H13z" fill="#c99400"/><circle cx="32" cy="19" r="8" fill="#38060c"/><path d="M18 42q0-14 14-14t14 14z" fill="#38060c"/><path d="M5 25q7-3 9 4v11h36V29q2-7 9-4v18q0 6-6 6H11q-6 0-6-6z" fill="#e0a800"/>' : '<path d="M13 9q19-9 38 0v31H13z" fill="var(--verm)"/><path d="M5 25q7-3 9 4v11h36V29q2-7 9-4v18q0 6-6 6H11q-6 0-6-6z" fill="var(--verm2)"/><path d="M22 15q10-4 20 0" fill="none" stroke="#ffffff55" stroke-width="3" stroke-linecap="round"/>'}</svg>`;
// Uma fileira no computador; no celular, mais de 4 cadeiras viram duas fileiras
const fileiras = n => `style="--n:${n};--m:${n > 4 ? Math.ceil(n / 2) : n}"`;
const viraram = j => j.nomes.filter((_, i) => j.virou.has(i));
const aprovou = j => j.virou.size >= Campeonato.precisa(F, j.nomes.length);
const faltam = j => { const n = Campeonato.precisa(F, j.nomes.length) - j.virou.size; return n === 1 ? L('Falta 1 cadeira.', '1 more chair needed.', 'Falta 1 silla.') : L(`Faltam ${n} cadeiras.`, `${n} more chairs needed.`, `Faltan ${n} sillas.`); };
const recadoJuri = s => aprovou(s.juri) ? L(`${s.quem[0]} passou!`, `${s.quem[0]} is through!`, `¡${s.quem[0]} pasó!`) : (s.juri.virou.size ? '' : L('Jurados: gostou, toque na sua cadeira. ', 'Judges: like it? Tap your chair. ', 'Jurados: si les gusta, toquen su silla. ')) + faltam(s.juri);
const cadeiras = (s, grande) => `<div class="cadeiras ${grande ? 'gr' : ''}" ${fileiras(s.juri.nomes.length)} role="group" aria-label="${L('Cadeiras dos jurados', 'Judges\' chairs', 'Sillas de los jurados')}">${s.juri.nomes.map((n, i) => `<button class="cad" data-a="virar" data-i="${i}" aria-pressed="${s.juri.virou.has(i)}" aria-label="${esc(n)}"><span class="giro"><span class="costas">${CADEIRA()}<b>${esc(n)}</b><kbd>${i + 1}</kbd></span><span class="frente">${CADEIRA(true)}<b>${esc(n)}</b></span></span></button>`).join('')}</div><p class="recado ${aprovou(s.juri) ? 'sim' : ''}" id="recado" role="status">${esc(recadoJuri(s))}</p>`;
function virar(i) {
  const s = sessao, b = document.querySelector(`.cad[data-i="${i}"]`); if (!s?.juri || !b || s.juri.fechou) return;
  if (tela === 'palco' && !s.gravando) return; // na contagem ainda não se ouviu nada
  s.juri.virou.has(i) ? s.juri.virou.delete(i) : s.juri.virou.add(i);
  b.setAttribute('aria-pressed', s.juri.virou.has(i));
  if ($('votos')) $('votos').textContent = s.juri.virou.size + '/' + s.juri.nomes.length;
  $('recado').textContent = recadoJuri(s); $('recado').classList.toggle('sim', aprovou(s.juri));
}
// Fim da música: última chance, para quem canta com o celular na mão poder passar o aparelho aos jurados
function votacao(s) {
  if (s.juri.virou.size === s.juri.nomes.length) return; // todo mundo já virou
  return new Promise(ok => {
    s.juri.fechar = ok;
    mostra('votacao', `<section class="faixa"><div class="miolo" style="text-align:center;justify-items:center"><h1>${L('Última chance, jurados!', 'Last chance, judges!', '¡Última oportunidad, jurados!')}</h1><p>${L(`Quem ainda quer aprovar ${esc(s.quem[0])}, toque na sua cadeira. Tocar de novo desfaz.`, `Still want ${esc(s.quem[0])} through? Tap your chair. Tap again to undo.`, `Quien aún quiera aprobar a ${esc(s.quem[0])}, toque su silla. Tocar de nuevo lo deshace.`)}</p>
      ${cadeiras(s, true)}<div><button class="bt" data-a="fecharVotos">${L('Fechar votação', 'Close voting', 'Cerrar la votación')}</button></div></div></section>`);
  });
}

/* ---------- Jurados: cada um no seu celular ----------
   sala = { chave, linha, jur: id → {nome, i, visto}, tirados, v: votação aberta, u: último resultado }
   A tela manda o estado (quem canta, votação aberta, votos já recebidos) e os celulares mandam as notas.
   Nada sobre as notas dos outros vai para os celulares antes de a votação fechar. */
let sala = null;
const CONVITE = () => (LOCAL ? 'https://devandrew98.github.io/gogo-karaoke/' : location.origin + location.pathname) + '#j=' + sala.chave;
function ligarSala() {
  if (!Campeonato.porNotas(F)) { desligarSala(); return; }
  if (sala?.chave === F.juri.sala) return; desligarSala();
  sala = { chave: F.juri.sala, jur: new Map(), tirados: new Set(), v: null, u: null, linha: null };
  if (NO_CLAUDE !== false) return; // dentro do Claude não há rede: todos votam no aparelho
  sala.linha = Sala.abrir(sala.chave, 'tela', ouvirJurado, () => { difunde(); pintaJurados(); });
  sala.pulso = setInterval(() => { difunde(); pintaJurados(); }, 5000);
}
function desligarSala() { if (!sala) return; clearInterval(sala.pulso); sala.linha?.fecha(); sala = null; }
const perto = j => performance.now() - j.visto < 14000;
const barrado = (v, j) => v.fora.some(i => i === j.i || F.nomes[i].toLowerCase() === j.nome.toLowerCase());
function ouvirJurado(m) {
  if (m.t === 'ola') return difunde(); // celular que acabou de abrir, ainda sem nome
  if (!sala || !F || typeof m.id !== 'string' || !/^[\w-]{4,24}$/.test(m.id) || typeof m.nome !== 'string' || !m.nome.trim() || sala.tirados.has(m.id)) return;
  if (!sala.jur.has(m.id) && sala.jur.size >= 60) return;
  const novo = !sala.jur.has(m.id), j = { nome: m.nome.trim().slice(0, 24), i: Number.isInteger(m.i) && F.nomes[m.i] != null ? m.i : null, visto: performance.now() }; sala.jur.set(m.id, j);
  const v = sala.v;
  if (m.t === 'v' && v && tela === 'votacao' && m.n === v.n && !barrado(v, j) && Array.isArray(m.notas) && m.notas.length === v.quem.length && m.notas.every(x => Number.isInteger(x) && x >= 1 && x <= 10) && !(v.votos.get(m.id)?.c > m.c)) { v.votos.set(m.id, { notas: m.notas, c: m.c }); difunde(); }
  else if (novo) difunde(); // quem acabou de entrar já recebe o que está acontecendo
  pintaJurados();
}
// O que os celulares precisam saber agora
function difunde() {
  if (!sala?.linha || !F) return; const p = Campeonato.proximo(F), v = tela === 'votacao' ? sala.v : null, canta = tela === 'palco' && atual?.camp;
  const quem = v ? v.quem : canta ? atual.quem : F.fase === 'fim' ? [F.nomes[F.campeao]] : (p?.quem || []).map(i => F.nomes[i]);
  const k = {}; for (const [id] of sala.jur) k[id] = [1, v?.votos.get(id)?.c ?? 0];
  sala.linha.envia({ t: 'e', f: v ? 'vota' : canta ? 'canta' : tela === 'calc' && atual?.camp ? 'calc' : F.fase === 'fim' ? 'fim' : 'espera', n: v?.n ?? 0, q: quem, x: v?.fora || [], nomes: F.nomes, k, r: [...sala.tirados], u: v || canta ? null : sala.u });
}
const painelJurados = () => sala?.linha ? `<div class="agoraVai convite"><div class="qr">${Sala.qrSvg(CONVITE(), L('QR code para os jurados', 'QR code for the judges', 'Código QR para los jurados'))}</div><div class="campo"><h2>${L('Jurados, leiam com a câmera do celular', 'Judges, scan with your phone camera', 'Jurados, escaneen con la cámara del celular')}</h2><p>${L('É só uma vez: o celular acompanha todas as apresentações.', 'Just once: the phone follows every performance.', 'Solo una vez: el celular sigue todas las presentaciones.')}</p><div id="quemVota" aria-live="polite"></div><div><button class="bt b2 mini" data-a="convite">${L('Copiar o link', 'Copy the link', 'Copiar el enlace')}</button></div></div></div>` : '';
function pintaJurados() {
  const e = $('quemVota'); if (!e || !sala) return; const v = sala.v && tela === 'votacao' ? sala.v : null, l = [...sala.jur].filter(([, j]) => !v || !barrado(v, j)), n = v ? v.votos.size : 0;
  const h = `<p><b>${v ? L(`${n} ${n === 1 ? 'voto recebido' : 'votos recebidos'}`, `${n} ${n === 1 ? 'vote' : 'votes'} in`, `${n} ${n === 1 ? 'voto recibido' : 'votos recibidos'}`) : l.length ? L(`${l.length} ${l.length === 1 ? 'jurado na sala' : 'jurados na sala'}`, `${l.length} ${l.length === 1 ? 'judge' : 'judges'} in`, `${l.length} ${l.length === 1 ? 'jurado' : 'jurados'} en la sala`) : ''}</b> ${!sala.linha ? '' : !sala.linha.ligada ? L('Ligando os celulares… Sem internet, votem neste aparelho.', 'Connecting phones… With no internet, vote on this device.', 'Conectando celulares… Sin internet, voten en este dispositivo.') : !l.length ? L('Esperando o primeiro jurado entrar.', 'Waiting for the first judge.', 'Esperando al primer jurado.') : ''}</p>
    <div class="nomes">${l.map(([id, j]) => `<button data-a="tirarJurado" data-id="${esc(id)}" class="${perto(j) ? '' : 'longe'}" aria-label="${L('Remover', 'Remove', 'Quitar')} ${esc(j.nome)}">${v?.votos.has(id) ? '✓ ' : ''}${esc(j.nome)} ×</button>`).join('')}</div>`;
  if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; }
  if ($('fecharNotas')) { $('fecharNotas').textContent = n ? L('Fechar a votação', 'Close voting', 'Cerrar la votación') : L('Ninguém votou: usar a nota do Gogó', 'No votes: use Gogó\'s score', 'Nadie votó: usar la nota de Gogó'); $('fecharNotas').classList.toggle('b3', !n); }
}
// Fim da música: abre a votação e devolve a média de cada cantor (null = ninguém votou)
async function votarNoCelular(s, p) {
  ligarSala(); const v = sala.v = { n: Date.now(), quem: s.quem, fora: Campeonato.impedidos(F, p), votos: new Map() };
  const dez = k => `<div class="campo"><b>${esc(s.quem[k])}</b><div class="dez" role="radiogroup" aria-label="${L('Nota para', 'Score for', 'Nota para')} ${esc(s.quem[k])}">${Array.from({ length: 10 }, (_, j) => `<button type="button" data-a="notaAqui" data-k="${k}" data-n="${j + 1}" aria-pressed="false">${j + 1}</button>`).join('')}</div></div>`;
  mostra('votacao', `<section class="faixa"><div class="miolo"><h1>${L('Jurados, votem!', 'Judges, vote!', '¡Jurados, voten!')}</h1><p>${L(`De 1 a 10, que nota merece ${s.quem.map(esc).join(' e ')}?`, `From 1 to 10, how did ${s.quem.map(esc).join(' and ')} do?`, `Del 1 al 10, ¿qué nota merece ${s.quem.map(esc).join(' y ')}?`)}</p>
    ${painelJurados() || '<div id="quemVota" aria-live="polite"></div>'}
    <details class="como" ${sala.linha ? '' : 'open'}><summary>${L('Votar neste aparelho', 'Vote on this device', 'Votar en este dispositivo')}</summary><form id="fAqui" class="campo"><p>${L('Um jurado de cada vez. A nota some da tela depois de registrada.', 'One judge at a time. The score disappears once saved.', 'Un jurado a la vez. La nota desaparece al registrarse.')}</p><label for="nomeAqui">${L('Nome do jurado', 'Judge name', 'Nombre del jurado')}</label><input id="nomeAqui" maxlength="24" autocomplete="off">${s.quem.map((_, k) => dez(k)).join('')}<div><button class="bt b2">${L('Registrar voto', 'Save vote', 'Registrar voto')}</button></div><p id="erroAqui" role="alert"></p></form></details>
    <div><button class="bt" id="fecharNotas" data-a="fecharNotas"></button></div></div></section>`);
  sala.u = null; pintaJurados(); difunde(); await new Promise(ok => { v.fechar = ok; });
  const r = s.quem.map((_, k) => { const m = Campeonato.mediaJurados([...v.votos.values()].map(x => x.notas[k])); return m && { media: m.media, votos: [...v.votos.values()].map(x => x.notas[k]).sort((a, b) => b - a) }; });
  sala.v = null; return r;
}
// As duas notas, lado a lado: a dos jurados decide, a do Gogó acompanha
function notasLado(at, i, r) {
  const m = at.medias[i], corta = m?.votos.length >= 5, passou = at.camp.tipo === 'class' && Campeonato.passou(F, at.camp.quem[i]);
  const dec = m ? m.media : Math.round(r.nota) / 10;
  return `${at.camp.tipo === 'class' ? `<div class="veredito ${passou ? 'sim' : ''}"><h2>${passou ? L('Passou de fase!', 'Goes through!', '¡Pasa de fase!') : L('Não passou', 'Does not qualify', 'No pasó')}</h2><p>${L(`Precisava de média ${num(F.juri.corte)}.`, `Needed an average of ${num(F.juri.corte)}.`, `Necesitaba un promedio de ${num(F.juri.corte)}.`)}</p></div>` : ''}
    <div class="lados"><div><h3>${L('Nota dos jurados', 'Judges\' score', 'Nota de los jurados')}</h3>${at.segredo ? `<div class="nota">?</div><p>${L(`Guardada. Aparece depois que ${esc(F.nomes[at.camp.contra])} cantar.`, `Saved. It appears after ${esc(F.nomes[at.camp.contra])} sings.`, `Guardada. Aparece después de que cante ${esc(F.nomes[at.camp.contra])}.`)}</p>` : `<div class="nota" data-n="${dec}">0</div><p>${L('de 10', 'out of 10', 'de 10')} · ${m ? L(`média de ${m.votos.length} ${m.votos.length === 1 ? 'voto' : 'votos'}`, `average of ${m.votos.length} ${m.votos.length === 1 ? 'vote' : 'votes'}`, `promedio de ${m.votos.length} ${m.votos.length === 1 ? 'voto' : 'votos'}`) : L('ninguém votou: vale a nota do Gogó', 'no votes: Gogó\'s score counts', 'nadie votó: vale la nota de Gogó')}</p>`}</div>
    <div><h3>${L('Nota do Gogó', 'Gogó\'s score', 'Nota de Gogó')}</h3><div class="nota menor" data-n="${r.nota}">0</div><p>${L('de 100', 'out of 100', 'de 100')} · ${L('não decide', 'does not decide', 'no decide')}</p></div></div>
    ${m && !at.segredo ? `<div class="votos10" aria-label="${L('Votos', 'Votes', 'Votos')}">${m.votos.map((x, k) => corta && (!k || k === m.votos.length - 1) ? `<s>${x}</s>` : `<b>${x}</b>`).join('')}</div>${corta ? `<small>${L('Riscadas: a maior e a menor nota não contam.', 'Crossed out: the highest and lowest do not count.', 'Tachadas: la nota más alta y la más baja no cuentan.')}</small>` : ''}` : ''}
    <p>${resumo(r)}</p>`;
}
function placarDuelo(at) {
  const d = at.duelo; if (!d || at.segredo) return ''; const N = i => esc(F.nomes[i]);
  if (d.v == null) return `<div class="veredito"><h1>${L('Empate dos jurados!', 'The judges are tied!', '¡Empate de los jurados!')}</h1><p>${N(d.a)} ${num(d.res[0].media)} × ${num(d.res[1].media)} ${N(d.b)}. ${L('Um dueto decide.', 'A duet decides.', 'Un dueto decide.')}</p></div>`;
  const [x, y] = d.dueto || d.res; return `<div class="veredito sim"><h1>${L(`${N(d.v)} venceu o duelo!`, `${N(d.v)} wins the duel!`, `¡${N(d.v)} ganó el duelo!`)}</h1><p>${N(d.a)} ${num(x.media)} × ${num(y.media)} ${N(d.b)}${x.media === y.media ? ' · ' + L('a nota do Gogó desempatou', 'Gogó\'s score broke the tie', 'desempató la nota de Gogó') : ''}</p></div>`;
}

/* ---------- Calculando + resultado ---------- */
async function terminar() {
  const s = sessao, at = atual; if (!s || !s.gravando) return;
  // Só vale o que já tocou: parar antes do fim custa presença nas músicas do app
  fecharPalco(); const audio = await Som.pararGravacao(); Som.parar(); Som.fecharMic();
  if (s.juri) { await votacao(s); if (sessao !== s) return; s.juri.fechou = true; }
  const medias = s.notas10 ? await votarNoCelular(s, at.camp) : null; if (sessao !== s) return;
  mostra('calc', `<div class="calc">${mascote('pensa')}<h2>${L('Calculando…', 'Calculating…', 'Calculando…')}</h2><p id="passo" role="status">&nbsp;</p></div>`);
  if (medias) difunde();
  const frases = [L('Conferindo a afinação', 'Checking your pitch', 'Revisando la afinación'), L('Contando os atrasos', 'Counting late entries', 'Contando los retrasos'), sample ? L('Ouvindo o jurado de IA', 'Asking the AI judge', 'Consultando al jurado de IA') : L('Fechando a nota', 'Settling the score', 'Cerrando la nota')];
  let fi = 0; $('passo').textContent = frases[0]; const tf = setInterval(() => { if ($('passo')) $('passo').textContent = frases[Math.min(++fi, 2)]; }, 900);
  const espera = new Promise(r => setTimeout(r, 2700));
  const res = s.quem.map((q, i) => ({ nome: q, ...avaliarCantor(s, i) }));
  const duelo = at.camp && at.camp.tipo !== 'class';
  // O que a voz mostrou sobre o tempo da letra vale para a próxima vez neste vídeo
  if (s.base && res.length === 1 && res[0].nota) {
    const u = s.quadros[s.quadros.length - 1].t, e = encaixeFirme(res[0].dados, u, 6);
    if (e) { guardarAjuste(s, { a: (1 + e.k) * s.aj.a + e.l - e.k * e.t0, k: (1 + e.k) * (1 + s.aj.k) - 1, s: s.aj.s?.map(([x, d]) => [x, d * (1 + e.k)]) }); res[0].dados.letraAjustada = !!s.chave; }
  }
  await Promise.all(res.map(async r => {
    r.fala = parecerLocal(r);
    if (sample && r.nota) { const x = await parecerIA(r); if (x && x.comentario) { r.fala = x; r.ia = true; if (!duelo && x.ajuste) { r.ajuste = x.ajuste; r.nota = Math.round(Math.max(0, Math.min(100, r.nota + x.ajuste)) * 10) / 10; } } }
  }));
  await espera; clearInterval(tf); if (sessao !== s) return; sessao = null;
  // Com jurados, quem decide são as cadeiras; a nota só serve para montar os duelos
  at.votos = s.juri ? { virou: viraram(s.juri), de: s.juri.nomes.length, passou: aprovou(s.juri), juri: s.juri } : null;
  // Zero por música ou falta de voz não elimina ninguém sem perguntar
  at.pendente = at.camp && !s.juri && !medias && res.some(r => !r.nota) ? res : null;
  at.duelo = at.camp ? Campeonato.duelo(F) : null; at.medias = medias;
  if (at.camp && !at.pendente) { Campeonato.registrar(F, res.map((r, i) => ({ nota: Motor.desnivelar(r.nota, F.nivel), afinacao: r.partes.afinacao, ...(at.votos && { virou: at.votos.virou, de: at.votos.de }), ...(medias && { ...(medias[i] || { media: Math.round(r.nota) / 10, semVoto: true }) }) }))); guarda.poe('camp', F); }
  // Duelo solo: a média do primeiro só aparece depois que o segundo cantar, para não influenciar ninguém
  at.segredo = !!medias && !!at.duelo && !at.duelo.res?.[1] && !at.duelo.dueto;
  if (medias) sala.u = res.map((r, i) => ({ q: r.nome, m: at.segredo ? null : medias[i]?.media ?? Math.round(r.nota) / 10 }));
  res.forEach(r => { r.antes = Math.max(0, ...placar.filter(p => p.nome === r.nome && p.mus === at.rotulo && (p.nivel || 'dificil') === r.nivel).map(p => p.nota)); });
  res.forEach(r => { if (r.nota) placar.push({ nome: r.nome, mus: at.rotulo, nota: r.nota, nivel: r.nivel }); }); placar.sort((a, b) => b.nota - a.nota); { const n = {}; placar = placar.filter(p => (n[p.nivel || 'dificil'] = (n[p.nivel || 'dificil'] || 0) + 1) <= 50); } guarda.poe('placar', placar);
  resultado(res, audio); if (medias) difunde(); // só depois de trocar a tela, senão o celular recebe "calculando" de novo
}
let urlAudio;
function resultado(res, audio) {
  const at = atual; if (urlAudio) URL.revokeObjectURL(urlAudio); urlAudio = audio && URL.createObjectURL(audio);
  const mx = Math.max(...res.map(r => r.nota));
  const venc = at.medias ? placarDuelo(at) : res.length > 1 && res[0].nota !== res[1].nota ? `<h2>${esc(res.find(r => r.nota === mx).nome)} ${L('levou o dueto', 'wins the duet', 'ganó el dueto')}</h2>` : '';
  const v = at.votos, votos = v ? `<div class="veredito ${v.passou ? 'sim' : ''}"><h1>${v.passou ? L(`${esc(res[0].nome)} passou!`, `${esc(res[0].nome)} is through!`, `¡${esc(res[0].nome)} pasó!`) : L(`${esc(res[0].nome)} não passou`, `${esc(res[0].nome)} is out`, `${esc(res[0].nome)} no pasó`)}</h1>
    <div class="cadeiras gr" ${fileiras(v.de)}>${v.juri.nomes.map((n, i) => `<div class="cad parada"><span class="${v.juri.virou.has(i) ? 'frente' : 'costas'}">${CADEIRA(v.juri.virou.has(i))}<b>${esc(n)}</b></span></div>`).join('')}</div><p><b>${contaVotos(v.virou.length, v.de)}</b></p></div>` : '';
  const selo = r => at.medias ? '' : v ? L('Aqui quem decide são os jurados. A nota do Gogó só ajuda a montar os duelos.', 'Here the judges decide. Gogó\'s score only helps set up the duels.', 'Aquí deciden los jurados. La nota de Gogó solo ayuda a armar los duelos.') : at.pendente ? L('Esta ainda não valeu. Cante de novo ou aceite a nota.', 'This one has not counted yet. Sing again or accept the score.', 'Esta aún no cuenta. Canta de nuevo o acepta la nota.') : at.camp?.tipo === 'class' ? (r.nota >= F.corte ? L('Classificado', 'Qualified', 'Clasificado') : L(`Abaixo da nota de corte (${F.corte})`, `Below the cut-off (${F.corte})`, `Por debajo del corte (${F.corte})`)) : '';
  mostra('resultado', `<section class="faixa"><div class="miolo">${venc}${votos}<div class="res">${res.map((r, i) => `<article>
    <div><h3>${esc(r.nome)}</h3><small>${esc(at.rotulo)}</small></div>${at.medias ? notasLado(at, i, r) : `<div><div class="nota" data-n="${r.nota}">0</div><p>${resumo(r)}</p></div>`}${selo(r) ? `<p class="aviso">${selo(r)}</p>` : ''}
    ${extrato(r)}
    <div class="fala juiz">${mascote(r.nota >= 75 ? 'feliz' : r.nota >= 45 ? 'normal' : 'triste')}<div><small>${r.ia ? L('Jurado de IA (Claude)', 'AI judge (Claude)', 'Jurado de IA (Claude)') + (r.ajuste ? ` · ${r.ajuste > 0 ? '+' : ''}${num(r.ajuste)} ${L('na nota', 'on the score', 'en la nota')}` : '') : 'Gogó'}</small><p>${esc(r.fala.comentario)}</p></div></div>
    ${r.fala.dica ? `<div><h3>${L('Para a próxima', 'For next time', 'Para la próxima')}</h3><p>${esc(r.fala.dica)}</p></div>` : ''}
    ${r.nota ? blocoRitmo(r.dados) : ''}
    ${r.nota && r.dados.linhas?.length > 1 ? trechos(r.dados.linhas) : ''}
    ${!NO_CLAUDE && r.nota ? `<div><a class="bt b3 mini" target="_blank" rel="noopener" href="https://claude.ai/new?q=${encodeURIComponent(L('Seja meu jurado de karaokê, exigente e divertido. Um programa mediu minha apresentação (você não ouviu o áudio). Comente e me dê um treino: ', 'Be my tough but fun karaoke judge. A program measured my performance (you did not hear audio). Comment and give me a practice plan: ', 'Sé mi jurado de karaoke, exigente y divertido. Un programa midió mi presentación (no oíste el audio). Comenta y dame un entrenamiento: ') + resumoIA(r))}">${L('Pedir parecer ao Claude', 'Ask Claude for a review', 'Pedir opinión a Claude')}</a></div>` : ''}
    </article>`).join('')}</div>
    ${urlAudio ? `<div class="campo"><h3>${L('Sua gravação', 'Your recording', 'Tu grabación')}</h3><audio controls src="${urlAudio}"></audio><small>${L('Fica só neste aparelho e some ao sair desta tela.', 'It stays on this device and disappears when you leave this screen.', 'Se queda en este dispositivo y desaparece al salir.')} ${NO_CLAUDE ? '' : `<a download="gogo.webm" href="${urlAudio}">${L('Baixar', 'Download', 'Descargar')}</a>`}</small></div>` : ''}
    <div class="lado">${at.pendente ? `<button class="bt" data-a="subir">${L('Cantar de novo', 'Sing again', 'Cantar de nuevo')}</button><button class="bt b3" data-a="aceitar">${L('Aceitar esta nota', 'Accept this score', 'Aceptar esta nota')}</button>` : at.camp ? `<button class="bt" data-a="camp">${L('Continuar o campeonato', 'Continue the tournament', 'Seguir el campeonato')}</button>` : `<button class="bt" data-a="denovo">${L('Cantar de novo', 'Sing again', 'Cantar de nuevo')}</button><button class="bt b2" data-a="voltarEscolha">${L('Outra música', 'Another song', 'Otra canción')}</button>`}<button class="bt b3" data-a="inicio">${L('Início', 'Home', 'Inicio')}</button></div></div></section>`);
  // suspense: a nota sobe até o valor final
  const ini = performance.now(), sobe = () => { const k = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : Math.min(1, (performance.now() - ini) / 1500); document.querySelectorAll('.nota[data-n]').forEach(e => { e.textContent = num(e.dataset.n * (1 - (1 - k) ** 3)); }); if (k < 1) requestAnimationFrame(sobe); }; sobe();
}
const contaVotos = (n, de) => L(`${n} de ${de} ${de > 1 ? 'cadeiras' : 'cadeira'} ${n === 1 ? 'virou' : 'viraram'}`, `${n} of ${de} ${de > 1 ? 'chairs' : 'chair'} turned`, `${n} de ${de} ${de > 1 ? 'sillas' : 'silla'} ${n === 1 ? 'giró' : 'giraron'}`);
// Frase que explica a nota: escala, aproveitamento, ponto forte e onde perdeu
function resumo(r) {
  const P = NOMES(), t = `${L('Você tirou', 'You scored', 'Sacaste')} <b>${num(r.nota)}</b> ${L('de', 'out of', 'de')} <b>100</b> ${L('pontos', 'points', 'puntos')} ${L('no nível', 'on', 'en el nivel')} ${NIVEIS()[r.nivel]}.${r.nivel !== 'dificil' && r.nota ? ` ${L('No Difícil seria', 'On Hard it would be', 'En Difícil sería')} ${num(r.pura)}.` : ''}`;
  if (!r.nota || !r.pontos) return t;
  const f = Object.entries(r.partes).filter(([k]) => k !== 'ritmo' || !r.dados.ritmoEstimado).sort((a, b) => b[1] - a[1])[0], p = maisPerdeu(r), x = r.pontos[p];
  const ev = r.antes ? ' ' + (r.nota > r.antes ? L(`Seu novo recorde nesta música: +${num(r.nota - r.antes)}.`, `Your new best on this song: +${num(r.nota - r.antes)}.`, `Tu nuevo récord en esta canción: +${num(r.nota - r.antes)}.`) : L(`Seu recorde nesta música é ${num(r.antes)}.`, `Your best on this song is ${num(r.antes)}.`, `Tu récord en esta canción es ${num(r.antes)}.`)) : '';
  return `${t} ${L('Ponto forte', 'Strong point', 'Punto fuerte')}: <b>${P[f[0]].toLowerCase()}</b> (${f[1]}%). ${L('Onde mais perdeu', 'Where you lost most', 'Donde más perdiste')}: <b>${P[p].toLowerCase()}</b> (−${num(x.max - x.ganhou)}).${ev}`;
}
// Extrato: quanto cada quesito rendeu de quanto podia, e os descontos. A soma fecha com a nota.
function extrato(r) {
  const P = NOMES(), d = r.dados, voz = 100 - (d.musica ?? 0);
  const som = d.musica == null ? '' : `<div class="barra pts"><span>${L('Som ouvido', 'Sound heard', 'Sonido oído')}</span><i style="--v:${voz}%;--c:var(--luz)"></i><b>${voz}% ${L('voz', 'voice', 'voz')}</b></div>`;
  if (d.origem || !r.pontos) return `<div class="campo">${som}</div>`;
  const linha = (n, v) => `<div class="barra pts"><span style="grid-column:1/3">${n}</span><b>${v}</b></div>`;
  return `<div class="campo">${Object.entries(r.pontos).map(([k, x]) => `<div class="barra pts"><span>${P[k]}</span><i style="--v:${x.ganhou / x.max * 100}%"></i><b>${num(x.ganhou)} / ${num(x.max)}</b></div>`).join('')}
    ${d.rigor >= .1 ? linha(`${L('Rigor do jurado', 'Judge strictness', 'Rigor del jurado')} <small>${L('desafinar ou falhar em um item derruba o conjunto', 'singing off key or failing one item drags the whole score down', 'desafinar o fallar en un punto baja todo el conjunto')}</small>`, '−' + num(d.rigor)) : ''}
    ${d.desconto >= .1 ? linha(L('Desconto: música mais alta que a voz', 'Penalty: music louder than voice', 'Descuento: música más alta que la voz'), '−' + num(d.desconto)) : ''}${r.nivel !== 'dificil' ? linha(`${L('Nível', 'Level', 'Nivel')} ${NIVEIS()[r.nivel]}${d.canto < .9 ? ` <small>${L('subiu menos: ouvi mais fala do que canto, ou quase sempre a mesma nota', 'raised less: I heard more talking than singing, or nearly the same note throughout', 'subió menos: oí más habla que canto, o casi siempre la misma nota')}</small>` : ''}`, '+' + num(r.nota - (r.ajuste || 0) - r.pura)) : ''}${r.ajuste ? linha(L('Ajuste do jurado de IA', 'AI judge adjustment', 'Ajuste del jurado de IA'), (r.ajuste > 0 ? '+' : '') + num(r.ajuste)) : ''}
    ${som}${d.total == null ? `<small>${L('Não tenho a melodia desta música: a afinação é medida pela firmeza e pelo tom da sua própria voz.', 'I do not have this song\'s melody: pitch is judged by how steady and in key your own voice is.', 'No tengo la melodía de esta canción: la afinación se mide por la firmeza y el tono de tu propia voz.')}</small>` : ''}</div>`;
}
/* ---------- Treino de ritmo: 8 batidas com som, 8 em silêncio ---------- */
function treino() {
  Som.parar(); let bpm = 90, t0 = 0, toques = [], tm;
  const desenha = msg => mostra('treino', `<section class="faixa"><div class="miolo" style="justify-items:center;text-align:center"><h2>${L('Treino de ritmo', 'Rhythm trainer', 'Entrenador de ritmo')}</h2>
    <p>${msg || L('Toque no botão junto com cada batida. Depois de 8, o som some e você continua sozinho por mais 8.', 'Tap the button on every beat. After 8, the sound stops and you keep going alone for 8 more.', 'Toca el botón con cada golpe. Después de 8, el sonido desaparece y sigues tú solo 8 más.')}</p>
    <button class="bater" id="bater">${L('Começar', 'Start', 'Empezar')}</button><div class="campo" style="width:min(100%,360px)"><label for="bpm">${L('Velocidade', 'Speed', 'Velocidad')}: <b id="bpmV">${bpm}</b></label><input type="range" id="bpm" min="60" max="140" step="5" value="${bpm}"></div><button class="bt b3" data-a="inicio">${L('Início', 'Home', 'Inicio')}</button></div></section>`);
  const liga = () => {
    $('bpm').oninput = e => { bpm = +e.target.value; $('bpmV').textContent = bpm; };
    $('bater').onpointerdown = bate; $('bater').onkeydown = e => { if ([' ', 'Enter'].includes(e.key) && !e.repeat) { e.preventDefault(); bate(); } };
  };
  function bate() {
    const c = Som.contexto(), p = 60 / bpm;
    if (!t0) {
      t0 = c.currentTime + .3 + 4 * p; $('bpm').disabled = true;
      for (let i = -4; i < 8; i++) Som.clique(t0 + i * p, i % 4 === 0);
      const passo = () => { if (tela !== 'treino') return; const i = Math.floor((c.currentTime - t0) / p + .02); if ($('bater')) $('bater').textContent = i < 0 ? -i : i < 8 ? L('Bata!', 'Tap!', '¡Toca!') : i < 16 ? L('Continue!', 'Keep going!', '¡Sigue!') : '…'; i < 16.5 ? tm = setTimeout(passo, 40) : fim(p); };
      return passo();
    }
    const t = c.currentTime - (c.outputLatency || c.baseLatency || 0) - t0, i = Math.round(t / p); // desconta o atraso do alto-falante
    if (i >= 0 && i < 16) toques.push({ i, a: t - i * p });
  }
  function fim(p) {
    clearTimeout(tm); const n = new Set(toques.map(x => x.i)).size, m = Motor.mediana(toques.map(x => x.a)), dp = toques.length ? Math.sqrt(toques.reduce((s, x) => s + (x.a - m) ** 2, 0) / toques.length) : 1, ms = Math.round(Math.abs(m) * 1000);
    const nota = Math.round(100 * (n / 16) * Math.max(0, Math.min(1, 1.15 - dp / (p * .25))));
    const txt = n < 6 ? L('Foram poucos toques. Tente de novo, um toque por batida.', 'Too few taps. Try again, one tap per beat.', 'Muy pocos toques. Inténtalo de nuevo, uno por golpe.')
      : `<b>${nota}/100.</b> ${ms < 40 ? L('Bem no centro da batida.', 'Right on the beat.', 'Justo en el golpe.') : m > 0 ? L(`Você bate ${ms} ms depois: antecipe um pouco.`, `You tap ${ms} ms late: lean forward a little.`, `Tocas ${ms} ms tarde: adelántate un poco.`) : L(`Você bate ${ms} ms antes: espere a batida.`, `You tap ${ms} ms early: wait for the beat.`, `Tocas ${ms} ms antes: espera el golpe.`)} ${dp > p * .12 ? L('Seus toques variam bastante; diminua a velocidade e repita.', 'Your taps vary a lot; slow down and repeat.', 'Tus toques varían mucho; baja la velocidad y repite.') : L('Está firme: aumente a velocidade.', 'Steady: try a faster speed.', 'Vas firme: sube la velocidad.')}`;
    t0 = 0; toques = []; desenha(txt); liga();
  }
  desenha(); liga();
}
function trechos(ls) {
  const o = [...ls].sort((a, b) => b.v - a.v), a = o[0], b = o[o.length - 1];
  return `<div><p><small>${L('Melhor trecho', 'Best line', 'Mejor parte')}</small><br>${esc(a.txt)}</p><p style="margin-top:8px"><small>${L('Trecho para treinar', 'Line to practise', 'Parte para practicar')}</small><br>${esc(b.txt)}</p></div>`;
}

/* ---------- Campeonato ---------- */
/* Explicação das regras, escrita com as opções marcadas. Quem manda são as regras de campeonato.js:
   mudou lá, mude aqui. "o" pode ser a configuração (cfg) ou um campeonato em andamento (F). */
let regrasAbertas = innerWidth > 760;
function regras(o, n) {
  const passo = (t, x) => `<li><b>${t}</b> ${x}</li>`, mesma = o.pool1 ? o.pool1.length < o.pool.length && !!Musicas.LISTA.find(m => m.id === o.pool1[0]) : !o.pool && o.app && (o.minhas || o.livre || o.capela);
  const modo = o.nomes ? (Campeonato.porNotas(o) ? 'celular' : o.juri ? 'cadeira' : 'nota') : o.quem, cel = modo === 'celular', cj = cel ? num(o.juri?.corte ?? o.corteJ) : '';
  const j = modo === 'cadeira' && (o.juri?.regra || o.regra), quer = { todos: L('todas as cadeiras virarem', 'every chair turns', 'todas las sillas giran'), maioria: L('mais da metade das cadeiras virar', 'more than half the chairs turn', 'más de la mitad de las sillas giran'), um: L('pelo menos uma cadeira virar', 'at least one chair turns', 'al menos una silla gira') }[j];
  return `<ol class="regras">
    ${passo(L('1ª fase.', 'Round 1.', '1ª fase.'), (cel ? L(`Cada pessoa canta sozinha uma música sorteada. Quando a música acaba, os jurados dão nota de 1 a 10 no próprio celular. Média ${cj} ou mais passa.`, `Each person sings a drawn song alone. When the song ends, judges score it from 1 to 10 on their own phones. An average of ${cj} or more qualifies.`, `Cada persona canta sola una canción sorteada. Cuando termina, los jurados dan una nota de 1 a 10 en su propio celular. Con promedio ${cj} o más, pasa.`) : j ? L(`Cada pessoa canta sozinha uma música sorteada. Quem é jurado e gostou toca na própria cadeira, e ela vira. A pessoa passa se ${quer}. Quem canta não vota em si. A nota do Gogó fica escondida até o fim da votação e só ajuda a montar os duelos.`, `Each person sings a drawn song alone. Judges who like it tap their own chair, and it turns. The singer qualifies if ${quer}. Nobody votes for themselves. Gogó's score stays hidden until voting ends and only helps set up the duels.`, `Cada persona canta sola una canción sorteada. El jurado al que le gusta toca su silla, y esta gira. La persona pasa si ${quer}. Quien canta no vota por sí mismo. La nota de Gogó queda oculta hasta el final de la votación y solo ayuda a armar los duelos.`) : L(`Cada pessoa canta sozinha uma música sorteada. Quem tira ${o.corte} ou mais passa.`, `Each person sings a drawn song alone. A score of ${o.corte} or more qualifies.`, `Cada persona canta sola una canción sorteada. Quien saca ${o.corte} o más pasa.`)) + (mesma ? ' ' + L('Aqui só saem músicas do Gogó, para todos serem medidos do mesmo jeito. As outras entram no mata-mata.', 'Only Gogó songs are drawn here, so everyone is measured the same way. The others join in the knockout.', 'Aquí solo salen canciones de Gogó, para medir a todos igual. Las demás entran en la eliminatoria.') : ''))}
    ${cel ? passo(L('Voto justo.', 'Fair voting.', 'Voto justo.'), L('Quem canta não vota em si, e no duelo o adversário também não vota. Ninguém vê o voto dos outros nem a nota do Gogó antes de a votação fechar. Com 5 votos ou mais, a maior e a menor nota não contam.', 'Singers cannot score themselves, and in a duel the rival does not vote either. Nobody sees other votes or Gogó\'s score before voting closes. With 5 or more votes, the highest and lowest do not count.', 'Quien canta no vota por sí mismo, y en el duelo el rival tampoco vota. Nadie ve los votos de los demás ni la nota de Gogó antes de cerrar la votación. Con 5 votos o más, la nota más alta y la más baja no cuentan.')) : ''}
    ${passo(L('Sorteio dos duelos.', 'Drawing the duels.', 'Sorteo de los duelos.'), L('Quem ficou na metade de cima da 1ª fase enfrenta alguém da metade de baixo. Se sobrar uma pessoa, a mais bem colocada que ainda não folgou passa direto.', 'Those in the top half of round 1 face someone from the bottom half. If one person is left over, the best placed who has not had a bye goes straight through.', 'Quien quedó en la mitad de arriba de la 1ª fase se enfrenta a alguien de la mitad de abajo. Si sobra una persona, la mejor clasificada que aún no descansó pasa directo.'))}
    ${passo(L('Mata-mata.', 'Knockout.', 'Eliminatoria.'), (j ? L('Daqui em diante vale a nota do Gogó. ', 'From here on Gogó\'s score decides. ', 'Desde aquí vale la nota de Gogó. ') : '') + (cel ? L('Os dois cantam a mesma música, um de cada vez, e os jurados votam depois de cada um. A maior média vence. A média do primeiro fica escondida até o segundo cantar.', 'Both sing the same song, one at a time, and judges vote after each. The higher average wins. The first average stays hidden until the second has sung.', 'Los dos cantan la misma canción, uno a la vez, y los jurados votan después de cada uno. Gana el promedio más alto. El promedio del primero queda oculto hasta que cante el segundo.') : L('Os dois cantam a mesma música, um de cada vez. A maior nota vence e o outro sai.', 'Both sing the same song, one at a time. The higher score wins and the other is out.', 'Los dos cantan la misma canción, uno a la vez. Gana la nota más alta y el otro queda fuera.')) + (o.duetos ? ' ' + L('Em cerca de 3 a cada 10 duelos o Gogó escolhe um dueto: os dois sobem juntos, e cada um ganha a nota das próprias frases.', 'In about 3 out of 10 duels Gogó picks a duet: both go up together, and each is scored on their own lines.', 'En unos 3 de cada 10 duelos Gogó elige un dueto: suben juntos y cada uno recibe la nota de sus propias frases.') : ''))}
    ${passo(L('Desempate.', 'Tie-break.', 'Desempate.'), cel ? (o.duetos ? L('Um dueto decide quando as médias ficam a menos de 0,2, ou quando as duas são 9 ou mais e ficam a menos de 0,5.', 'A duet decides when the averages are within 0.2, or when both are 9 or more and within 0.5.', 'Un dueto decide cuando los promedios quedan a menos de 0,2, o cuando ambos son 9 o más y quedan a menos de 0,5.') + ' ' : '') + L('Se os jurados derem médias iguais, só aí a nota do Gogó desempata.', 'Only if the judges\' averages are equal does Gogó\'s score break the tie.', 'Solo si los promedios de los jurados son iguales, desempata la nota de Gogó.') : (o.duetos ? L('Um dueto decide quando a diferença é menor que 1,5 ponto, ou quando os dois tiram 80 ou mais e ficam a menos de 6 pontos.', 'A duet decides when the gap is under 1.5 points, or when both score 80 or more and are less than 6 points apart.', 'Un dueto decide cuando la diferencia es menor que 1,5 puntos, o cuando ambos sacan 80 o más y quedan a menos de 6 puntos.') + ' ' : '') + L('Notas iguais: vence a melhor afinação e, depois, a melhor nota da 1ª fase.', 'Equal scores: better pitch wins, then the better round 1 score.', 'Notas iguales: gana la mejor afinación y, después, la mejor nota de la 1ª fase.'))}
    ${o.equilibrio && !cel ? passo(L('Pontos extras.', 'Extra points.', 'Puntos extra.'), L('No mata-mata, quem supera a própria melhor nota ganha metade da diferença, até 8 pontos. O extra diminui acima de 70 e acaba em 90.', 'In the knockout, beating your own best earns half the difference, up to 8 points. The extra shrinks above 70 and ends at 90.', 'En la eliminatoria, superar tu propia mejor nota da la mitad de la diferencia, hasta 8 puntos. El extra baja por encima de 70 y termina en 90.')) : ''}
    ${passo(L('Final.', 'Final.', 'Final.'), L('Os duelos seguem até sobrar uma pessoa: quem vence a noite.', 'Duels go on until one person is left: the winner of the night.', 'Los duelos siguen hasta que queda una persona: quien gana la noche.'))}</ol>
    ${(o.nivel || 'dificil') === 'dificil' ? '' : `<p><b>${L('Nível', 'Level', 'Nivel')} ${NIVEIS()[o.nivel]}.</b> ${L('A nota do Gogó sobe para todos do mesmo jeito, então quem canta melhor continua na frente. Empates e pontos extras são calculados na régua do Difícil.', 'Gogó\'s score rises the same way for everyone, so better singers stay ahead. Ties and extra points are worked out on the Hard scale.', 'La nota de Gogó sube igual para todos, así que quien canta mejor sigue adelante. Los empates y puntos extra se calculan con la escala del Difícil.')}</p>`}
    <p><b>${L('Pouca gente passou?', 'Too few qualified?', '¿Pasaron pocos?')}</b> ${L('Com menos de 2, vocês escolhem: final entre os 2 melhores, ou quem ficou fora canta de novo.', 'With fewer than 2, you choose: a final between the top 2, or those who fell sing again.', 'Con menos de 2, ustedes eligen: final entre los 2 mejores, o quienes cayeron cantan de nuevo.')}</p>
    <p><b>${cel ? L('Ninguém votou?', 'No votes?', '¿Nadie votó?') : L('Nota zero por engano?', 'Zero by mistake?', '¿Cero por error?')}</b> ${cel ? L('Aí vale a nota do Gogó, dividida por 10, e o resultado avisa.', 'Then Gogó\'s score counts, divided by 10, and the result says so.', 'Entonces vale la nota de Gogó, dividida entre 10, y el resultado lo avisa.') : L('Se o microfone ouviu só a música, ninguém é eliminado por isso: dá para cantar de novo.', 'If the mic only heard the music, nobody is out because of it: you can sing again.', 'Si el micrófono solo oyó la música, nadie queda fuera por eso: se puede cantar de nuevo.')}</p>
    ${n > 1 ? `<p><b>${L(`Com ${n} pessoas:`, `With ${n} people:`, `Con ${n} personas:`)}</b> ${L(`${n} apresentações na 1ª fase e no máximo ${n - 1} ${n > 2 ? 'duelos' : 'duelo'}.`, `${n} performances in round 1 and at most ${n - 1} ${n > 2 ? 'duels' : 'duel'}.`, `${n} presentaciones en la 1ª fase y como máximo ${n - 1} ${n > 2 ? 'duelos' : 'duelo'}.`)}</p>` : ''}`;
}
const comoFunciona = (o, n, aberta) => `<details class="como" ${aberta ? 'open' : ''}><summary>${L('Como funciona o campeonato', 'How the tournament works', 'Cómo funciona el campeonato')}</summary><div id="regras">${regras(o, n)}</div></details>`;
// Sem melodia para comparar, a nota sai mais baixa (medido em teste/justica.mjs): avisa na hora de escolher o corte
const dicaCorte = () => cfg.app ? '' : L(`Sem as músicas do Gogó, as notas saem cerca de 10 pontos mais baixas. Para a mesma exigência, use ${Math.max(30, cfg.corte - 10)}.`, `Without Gogó songs, scores come out about 10 points lower. For the same difficulty, use ${Math.max(30, cfg.corte - 10)}.`, `Sin las canciones de Gogó, las notas salen unos 10 puntos más bajas. Para la misma exigencia, usa ${Math.max(30, cfg.corte - 10)}.`);
function atualizaRegras() { if (tela === 'campSetup') { $('regras').innerHTML = regras(cfg, nomes.length); if ($('dicaCorte')) $('dicaCorte').textContent = dicaCorte(); } }
function campSetup() {
  mostra('campSetup', `<section class="faixa"><div class="miolo duas"><div><h2>${L('Quem vai cantar?', 'Who is singing?', '¿Quién va a cantar?')}</h2>
    <form id="fNome" class="lado" style="flex-wrap:nowrap"><input id="novoNome" maxlength="24" autocomplete="off" aria-label="${L('Nome', 'Name', 'Nombre')}" placeholder="${L('Nome do participante', 'Participant name', 'Nombre del participante')}"><button class="bt mini">${L('Incluir', 'Add', 'Añadir')}</button></form>
    <div class="nomes">${nomes.map((n, i) => `<button data-a="tirarNome" data-i="${i}" aria-label="${L('Remover', 'Remove', 'Quitar')} ${esc(n)}">${esc(n)} ×</button>`).join('')}</div><small>${nomes.length ? nomes.length + ' ' + L('na lista', 'on the list', 'en la lista') : L('Inclua pelo menos 2 pessoas (até 32).', 'Add at least 2 people (up to 32).', 'Añade al menos 2 personas (hasta 32).')}</small>${comoFunciona(cfg, nomes.length, regrasAbertas)}</div>
    <div><h3>${L('Quem decide quem passa?', 'Who decides who goes through?', '¿Quién decide quién pasa?')}</h3>
    ${[['celular', L('Jurados, cada um no seu celular', 'Judges, each on their own phone', 'Jurados, cada uno en su celular'), NO_CLAUDE ? L('Notas de 1 a 10. Dentro do Claude, todos votam neste aparelho.', 'Scores from 1 to 10. Inside Claude, everyone votes on this device.', 'Notas de 1 a 10. Dentro de Claude, todos votan en este dispositivo.') : L('Leem o QR code e dão nota de 1 a 10. Vale para todas as fases.', 'They scan the QR code and score from 1 to 10. Used in every round.', 'Leen el código QR y dan nota de 1 a 10. Vale para todas las fases.')],
      ['nota', L('A nota do Gogó', 'Gogó\'s score', 'La nota de Gogó'), L('Passa quem alcança a nota de corte.', 'Reach the cut-off score to qualify.', 'Pasa quien alcanza la nota de corte.')],
      ['cadeira', L('Jurados, virando a cadeira', 'Judges, turning their chairs', 'Jurados, girando la silla'), L('Votam neste aparelho durante a música, só na 1ª fase.', 'They vote on this device during the song, round 1 only.', 'Votan en este dispositivo durante la canción, solo en la 1ª fase.')]].map(([v, t, x]) => `<label class="op"><input type="radio" name="quemDecide" id="qd-${v}" value="${v}" ${cfg.quem === v ? 'checked' : ''}><span>${t}<small>${x}</small></span></label>`).join('')}
    ${cfg.quem === 'celular' ? `<div class="campo"><label for="corteJ">${L('Média para passar da 1ª fase', 'Average needed to pass round 1', 'Promedio para pasar la 1ª fase')}: <b id="corteJV">${num(cfg.corteJ)}</b></label><input type="range" id="corteJ" min="3" max="9" step="0.5" value="${cfg.corteJ}"><small>${NO_CLAUDE ? '' : L('O QR code aparece depois do sorteio.', 'The QR code appears after the draw.', 'El código QR aparece después del sorteo.')}</small></div>` : cfg.quem === 'cadeira' ? `<div class="campo quadro"><form id="fJur" class="lado" style="flex-wrap:nowrap"><input id="novoJur" maxlength="24" autocomplete="off" aria-label="${L('Nome do jurado', 'Judge name', 'Nombre del jurado')}" placeholder="${L('Nome do jurado', 'Judge name', 'Nombre del jurado')}"><button class="bt mini">${L('Incluir', 'Add', 'Añadir')}</button></form>
      <div class="nomes">${jurados.map((n, i) => `<button data-a="tirarJur" data-i="${i}" aria-label="${L('Remover', 'Remove', 'Quitar')} ${esc(n)}">${esc(n)} ×</button>`).join('')}</div>
      <small>${jurados.length ? jurados.length + ' ' + L('de 8 cadeiras', 'of 8 chairs', 'de 8 sillas') : L('Inclua de 1 a 8 jurados. Quem canta também pode votar nos outros.', 'Add 1 to 8 judges. Singers can also vote for the others.', 'Añade de 1 a 8 jurados. Quien canta también puede votar por los demás.')}</small>
      ${nomes.length ? `<div><button class="bt b3 mini" data-a="cantoresVotam">${L('Usar quem vai cantar', 'Use the singers', 'Usar a quienes cantan')}</button></div>` : ''}
      <label for="regra">${L('Para passar', 'To qualify', 'Para pasar')}</label><select id="regra">${[['todos', L('Todas as cadeiras precisam virar', 'Every chair must turn', 'Todas las sillas deben girar')], ['maioria', L('Mais da metade precisa virar', 'More than half must turn', 'Más de la mitad debe girar')], ['um', L('Uma cadeira já basta', 'One chair is enough', 'Una silla basta')]].map(([v, t]) => `<option value="${v}" ${cfg.regra === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>` : `<div class="campo"><label for="corte">${L('Nota para passar da 1ª fase', 'Score needed to pass round 1', 'Nota para pasar la 1ª fase')}: <b id="corteV">${cfg.corte}</b></label><input type="range" id="corte" min="30" max="90" step="5" value="${cfg.corte}"><small id="dicaCorte">${dicaCorte()}</small></div>`}
    ${escolheNivel(cfg.nivel, 'nivelCamp')}
    <h3>${L('Músicas do sorteio', 'Songs in the draw', 'Canciones del sorteo')}</h3>
    <label class="op"><input type="checkbox" id="cApp" data-cfg="app" ${cfg.app ? 'checked' : ''}><span>${L('Músicas do Gogó', 'Gogó songs', 'Canciones de Gogó')} (${Musicas.LISTA.length})<small>${L('Mais justas: todos comparados com a mesma melodia.', 'Fairest: everyone is measured against the same melody.', 'Las más justas: todos se comparan con la misma melodía.')}</small></span></label>
    <label class="op"><input type="checkbox" id="cMin" data-cfg="minhas" ${cfg.minhas ? 'checked' : ''}><span>${L('Minhas músicas', 'My songs', 'Mis canciones')} (${minhas.length})</span></label>
    <label class="op"><input type="checkbox" id="cLiv" data-cfg="livre" ${cfg.livre ? 'checked' : ''}><span>${L('Música livre', 'Free song', 'Canción libre')}<small>${L('Quem canta escolhe e toca por fora.', 'The singer picks and plays it elsewhere.', 'Quien canta elige y la pone aparte.')}</small></span></label>
    <label class="op"><input type="checkbox" id="cCap" data-cfg="capela" ${cfg.capela ? 'checked' : ''}><span>${L('A capela', 'A cappella', 'A capela')}<small>${L('Cada um canta o que quiser, sem música. Para ser tudo a capela, desmarque as outras.', 'Everyone sings what they like, with no music. For all a cappella, untick the others.', 'Cada uno canta lo que quiera, sin música. Para que todo sea a capela, desmarca las otras.')}</small></span></label>
    <div><button class="bt b3 mini" data-a="adicionar">${L('Adicionar outra música', 'Add another song', 'Añadir otra canción')}</button></div>
    <label class="op"><input type="checkbox" id="cDue" data-cfg="duetos" ${cfg.duetos ? 'checked' : ''}><span>${L('Duetos surpresa', 'Surprise duets', 'Duetos sorpresa')}<small>${L('O Gogó sorteia duelos em dupla e usa um dueto para desempatar.', 'Gogó draws head-to-head duets and uses one to break ties.', 'Gogó sortea duelos a dúo y usa un dueto para desempatar.')}</small></span></label>
    ${cfg.quem === 'celular' ? '' : `<label class="op"><input type="checkbox" id="cEq" data-cfg="equilibrio" ${cfg.equilibrio ? 'checked' : ''}><span>${L('Equilibrar níveis', 'Balance skill levels', 'Equilibrar niveles')}<small>${L('No mata-mata, quem supera a própria melhor nota ganha até 8 pontos extras. Premia quem evolui durante a noite.', 'In the knockout, beating your own best earns up to 8 extra points. It rewards those who improve during the night.', 'En la eliminatoria, superar tu propia mejor nota da hasta 8 puntos extra. Premia a quien mejora durante la noche.')}</small></span></label>`}
    <div id="erro" role="alert"></div><div class="lado"><button class="bt" data-a="iniciarCamp">${L('Sortear e começar', 'Draw and start', 'Sortear y empezar')}</button></div></div></div></section>`);
}
function camp() {
  Som.fecharMic(); if (!F) return campSetup(); ligarSala();
  const V = n => num(Campeonato.mostra(F, n)), N = i => esc(F.nomes[i]), p = Campeonato.proximo(F), cel = Campeonato.porNotas(F);
  const motivo = { empate: L('Empate técnico! O Gogó chamou um dueto para decidir.', 'Too close to call! Gogó wants a duet to decide.', '¡Empate técnico! Gogó pide un dueto para decidir.'), 'alto-nivel': L('Nível altíssimo dos dois! Só um dueto resolve.', 'Both were superb! Only a duet can settle it.', '¡Nivel altísimo de ambos! Solo un dueto lo resuelve.') };
  let agora = '';
  if (F.fase === 'fim') agora = `<div class="agoraVai duas" style="display:flex;align-items:center;gap:20px"><div style="width:110px;flex:none">${mascote('feliz')}</div><div style="flex:1"><p>${L('Venceu a noite', 'Winner of the night', 'Ganó la noche')}</p><h1 style="overflow-wrap:anywhere">${N(F.campeao)}</h1></div></div>`;
  else if (F.fase === 'repescagem') agora = `<div class="agoraVai"><h2>${L('Menos de dois passaram', 'Fewer than two qualified', 'Pasaron menos de dos')}</h2><p>${L('O que fazemos?', 'What now?', '¿Qué hacemos?')}</p><div class="lado"><button class="bt" data-a="repescagem" data-m="melhores">${L('Final entre os 2 melhores', 'Final between the top 2', 'Final entre los 2 mejores')}</button><button class="bt b2" data-a="repescagem" data-m="refazer">${L('Quem caiu canta de novo', 'Those who fell sing again', 'Los que cayeron cantan de nuevo')}</button></div></div>`;
  else if (p) agora = `<div class="agoraVai"><p>${p.tipo === 'class' ? L('Fase classificatória: no palco agora', 'Qualifying round: on stage now', 'Fase clasificatoria: ahora en el escenario') : p.tipo === 'dueto' ? (motivo[p.motivo] || L('O Gogó decidiu: este duelo é em dueto!', 'Gogó has decided: this one is a duet!', '¡Gogó decidió: este duelo es a dúo!')) : [LIVRE.id, CAPELA.id].includes(p.mus) ? L('Mata-mata solo: cada um canta a música que quiser', 'Solo knockout: each sings any song they like', 'Eliminatoria solo: cada uno canta la canción que quiera') : L('Mata-mata solo: os dois cantam a mesma música', 'Solo knockout: both sing the same song', 'Eliminatoria solo: ambos cantan la misma canción')}</p>
    <h1 style="overflow-wrap:anywhere">${p.quem.map(N).join(' × ')}</h1><p>${p.contra != null ? L('contra', 'versus', 'contra') + ' ' + N(p.contra) + ' · ' : ''}${L('Música sorteada', 'Song drawn', 'Canción sorteada')}: <b>${esc(acharMusica(p.mus).nome)}</b></p>${p.tipo === 'class' && F.juri?.nomes ? `<p>${L('Quem vota', 'Voting', 'Votan')}: <b>${Campeonato.cadeiras(F, p.quem[0]).map(esc).join(', ')}</b></p>` : ''}<div class="lado"><button class="bt" data-a="subir">${L('Subir no palco', 'Take the stage', 'Subir al escenario')}</button></div></div>`;
  const nomeRod = n => n === 1 ? 'Final' : n === 2 ? L('Semifinal', 'Semifinal', 'Semifinal') : n <= 4 ? L('Quartas', 'Quarterfinals', 'Cuartos') : L('Mata-mata', 'Knockout', 'Eliminatoria');
  mostra('camp', `<section class="faixa"><div class="miolo">${agora}
    ${Campeonato.porNotas(F) && F.fase !== 'fim' ? painelJurados() : ''}${F.fase === 'fim' ? '' : comoFunciona(F, F.nomes.length, false)}
    ${F.rodadas.length ? `<h2>${L('Chave', 'Bracket', 'Cuadro')}</h2><div class="chave" tabindex="0">${[...F.rodadas].reverse().map(r => `<section><h3>${nomeRod(r.length)}</h3>${r.map(d => d.folga ? `<div class="duelo"><div class="v">${N(d.a)}</div><small>${L('passou direto (número ímpar)', 'gets a bye (odd number)', 'pasa directo (número impar)')}</small></div>` : `<div class="duelo">${[d.a, d.b].map((x, i) => { const n = (d.dueto || d.res)[i]; return `<div class="${d.v === x ? 'v' : ''}"><span>${N(x)}</span><span>${n ? (n.bonus ? `<small>+${num(Campeonato.mostra(F, n.nota) - Campeonato.mostra(F, n.pura))}</small> ` : '') + (!cel ? V(n.nota) : d.v == null && !d.dueto && !d.res?.[1] ? '✓' : num(n.media)) : '–'}</span></div>`; }).join('')}<small>${d.motivo ? L('desempate em dueto', 'duet tie-break', 'desempate a dúo') + (d.res?.[1] ? '<br>' + L('antes, no solo', 'solo before', 'antes, en solo') + ': ' + d.res.map(x => cel ? num(x.media) : V(x.nota)).join(' × ') : '') : d.tipo === 'dueto' ? L('dueto', 'duet', 'dueto') : 'solo'}</small></div>`).join('')}</section>`).join('')}</div>` : ''}
    <h2>${L('Classificatória', 'Qualifying', 'Clasificatoria')}</h2><ol class="placar">${Campeonato.porNota(F).map(i => { const n = F.notas[i], ok = Campeonato.passou(F, i); return `<li class="${ok ? 'passou' : ''}"><span>${N(i)}<br><small>${!n ? L('ainda não cantou', 'has not sung yet', 'aún no cantó') : (ok ? L('passou', 'qualified', 'pasó') : L('ficou fora', 'out', 'quedó fuera')) + (cel ? ` · ${L('nota do Gogó', 'Gogó\'s score', 'nota de Gogó')} ${V(n.nota)}${n.semVoto ? ' · ' + L('sem votos', 'no votes', 'sin votos') : ''}` : F.juri ? ` · ${contaVotos(n.virou.length, n.de)} · ${L('nota', 'score', 'nota')} ${V(n.nota)}` : '')}</small></span><b class="n">${!n ? '–' : cel ? num(n.media) : F.juri ? n.virou.length + '/' + n.de : V(n.nota)}</b></li>`; }).join('')}</ol>
    <div class="lado"><button class="bt ${F.fase === 'fim' ? '' : 'b3'}" data-a="novoCamp">${L('Novo campeonato', 'New tournament', 'Nuevo campeonato')}</button></div></div></section>`); pintaJurados(); difunde();
}
function subir() {
  const p = Campeonato.proximo(F); if (!p) return camp();
  preparar({ mus: acharMusica(p.mus), quem: p.quem.map(i => F.nomes[i]), camp: p, modo: 'camp' });
}

/* ---------- Tempo da letra ----------
   A letra publicada costuma ser de outra gravação. Ajuste = { a, k, s }: instante no vídeo = a + (1 + k) * instante na letra,
   mais os saltos s = [[x, d], …]: da frase x em diante, soma d segundos (clipe que para a música no meio para uma cena).
   Três origens: a versão com a mesma duração do vídeo, os toques da pessoa e o que a própria voz mostrou. */
const noVideo = (x, j) => (j.s || []).reduce((t, [x0, d]) => x >= x0 - .001 ? t + d : t, j.a + (1 + j.k) * x);
// cada frase vai inteira para o lugar novo: o salto é decidido pelo começo dela, nunca no meio
const ajustada = (ls, j) => ls.map((l, i) => {
  const d = noVideo(l.t, j) - (1 + j.k) * l.t, v = x => d + (1 + j.k) * x, prox = j.s?.length && ls[i + 1] ? noVideo(ls[i + 1].t, j) : 1e9;
  return { ...l, t: v(l.t), f: Math.max(v(l.t) + .2, Math.min(v(l.f), prox)), ...(l.silabas ? { silabas: l.silabas.map(x => ({ ...x, t: v(x.t), f: v(x.f) })) } : {}) };
});
const avisarAcerto = s => { dicaTempo(L('A letra começou. Saiu do tempo? Toque na frase que está começando.', 'The lyrics are running. Out of time? Tap the phrase that is starting.', 'La letra empezó. ¿Se desfasó? Toca la frase que está empezando.')); setTimeout(() => { if (sessao === s) dicaTempo(''); }, 9000); };
/* Letra esperando: a voz entrou? Devolve o instante em que ela começou, se já dura 1,2 s sem parar.
   Voz que vem de antes da hora possível da 1ª frase é conversa ou o som da música, não a entrada. */
function vozEntrou(quadros, corte, primeira) {
  const u = quadros[quadros.length - 1]?.t; if (u == null || u < primeira - 2.5) return null;
  let ini = null, fim = null, n = 0, tot = 0;
  for (let i = quadros.length - 1; i >= 0; i--) { const f = quadros[i], v = f.c > .78 && f.r > corte && f.m > 34 && f.m < 90; if (fim == null) { if (u - f.t > .5) return null; if (v) fim = ini = f.t; else continue; } if (ini - f.t > .45) break; tot++; if (v) { ini = f.t; n++; } }
  return fim != null && fim - ini >= 1.2 && n / tot > .55 && ini >= primeira - 2.5 ? ini : null;
}
/* A pessoa mostrou que a frase i começou no instante t. Um toque só acerta o começo; nos seguintes, a diferença diz
   o que houve: pouca e distante = a gravação anda em outra velocidade; muita = o clipe parou a música no caminho. */
function acertarFrase(j, base, ancoras, i, t) {
  const x = base[i].t, dif = t - noVideo(x, j), p = ancoras[ancoras.length - 1], s = [...(j.s || [])];
  let { a, k } = j; const nk = p && x - p.x > 15 ? k + dif / (x - p.x) : null;
  if (nk != null && Math.abs(dif / (x - p.x)) <= .03 && Math.abs(nk) <= .08) { a -= (nk - k) * p.x; k = nk; }
  else if (p && x > p.x && Math.abs(dif) > 1.5) s.push([x, dif]);
  else { const u = s.findLastIndex(q => q[0] <= x + .001); if (p && u >= 0) s[u] = [s[u][0], s[u][1] + dif]; else a += dif; } // só empurra
  return { j: { a, k, ...(s.length && { s }) }, ancoras: [...ancoras.filter(q => q.x < x), { x, t }] };
}

function ajustarLetra(s, j) { s.aj = j; s.linhas = ajustada(s.base, j); s.mapa = null; s.dur = s.dur0 == null ? s.dur : noVideo(s.dur0, j); s.ultLetra = ''; guardarAjuste(s, j); }
// Guarda por vídeo (ou arquivo): da próxima vez a letra já começa certa
function guardarAjuste(s, j) { if (!s.chave) return; s.m.sinc = { ...s.m.sinc, [s.chave]: { a: +j.a.toFixed(2), k: +j.k.toFixed(4), ...(j.s?.length && { s: j.s.map(([x, d]) => [x, +d.toFixed(2)]) }) } }; guarda.poe('minhas', minhas); }
// Instante da letra que deve aparecer agora (desfaz o encaixe medido pela voz)
const tLetra = (s, t) => s.mapa ? (t - s.mapa.l + s.mapa.k * s.mapa.t0) / (1 + s.mapa.k) : t;
// Só acredita no encaixe quando várias frases concordam e a diferença passa do tempo de reação de quem lê
function encaixeFirme(d, t, min) {
  const e = d.letra, x = d.ritmo; if (!e || !x || x.total < min || x.naHora / x.total < .7) return null;
  return Math.abs(e.l + e.k * (t - e.t0)) > .45 ? e : null;
}
// Entre as letras publicadas, a que tem a mesma duração do vídeo é a que foi cronometrada para ele
const dicaTempo = t => { if ($('dicaT')) { $('dicaT').textContent = t; $('dicaT').hidden = !t; } };
async function letraDoVideo(s, dur) {
  const m = s.m; if (!m.dur || m.mao || !dur || Math.abs(m.dur - dur) <= 2) return;
  try {
    const v = await Repertorio.versaoPara(m, dur); if (!v || Math.abs(v.duration - dur) > 2) { if (Math.abs(m.dur - dur) > 4) s.outra = true; return; }
    // muita gente publica a mesma letra com outra duração: se os tempos são iguais, fica a atual (que pode ter palavra por palavra)
    const p = Repertorio.lerLrc(m.lrc), n = Repertorio.lerLrc(v.syncedLyrics); if (p.length && Math.abs(p[0].t - n[0].t) < .4 && Math.abs(p[p.length - 1].t - n[n.length - 1].t) < .6) { s.outra = Math.abs(m.dur - dur) > 4; return; }
    Object.assign(m, { lrc: v.syncedLyrics, palavras: v.hasWordSync ? v.lyricsfile : undefined, dur: v.duration }); guarda.poe('minhas', minhas);
    s.base = linhasDe(m); s.linhas = s.base; s.dur0 = s.dur = Math.max(m.dur, s.base[s.base.length - 1].f + 3);
  } catch { s.outra = true; }
}

/* ---------- Ações dos botões ---------- */
const ACOES = {
  inicio() { fecharPalco(); inicio(); }, ia: conectarIA, fechar() { $('dlg').close(); },
  modo: b => escolha(b.dataset.m),
  escolher: b => preparar({ mus: acharMusica(b.dataset.id), quem: b.dataset.modo === 'dueto' ? ['', ''] : [''], modo: b.dataset.modo }),
  voltarEscolha() { Som.fecharMic(); escolha(atual.modo); }, denovo() { preparar({ ...atual, quem: [...atual.quem] }); },
  adicionar, buscarQual() { const q = $('qual').value.trim(); if (!q) return $('qual').focus(); adicionar(); $('busca').value = q; buscar(q); }, pegar: b => pegarLetra(achados[b.dataset.i]),
  criarLetra() { editor({ nome: achado?.titulo || (/^https?:/.test($('busca')?.value || '') ? '' : $('busca')?.value) || '', yt: achado?.yt, link: achado?.link }); },
  editarLetra() { const m = atual.mus; editor({ ...m, lrc: m.palavras ? Repertorio.paraLrc(linhasDe(m)) : m.lrc }); },
  salvarLetra, marcar, fimMarcar, transcrever, desmarcar() { ed.marcas.pop(); ed.pinta(); }, voltarEditor() { Som.parar(); $('topo').classList.remove('some'); editor(ed); },
  sairEditor() { operario?.terminate(); operario = null; if (volta) { volta = ''; campSetup(); } else escolha(atual?.modo === 'dueto' ? 'dueto' : 'solo'); },
  async telao() { // letra gigante e tela cheia, para TV ou projetor
    const p = document.querySelector('.palco'); pref.telao = p.classList.toggle('telao'); guarda.poe('pref', pref);
    try { pref.telao ? await document.documentElement.requestFullscreen?.() : document.fullscreenElement && await document.exitFullscreen(); } catch { }
  },
  apagarMusica(b) { minhas = minhas.filter(m => m.id !== b.dataset.id); Repertorio.audios.tira(b.dataset.id); guarda.poe('minhas', minhas); escolha(tela.slice(8)); },
  async colarYt() { let t = ''; try { t = await navigator.clipboard.readText(); } catch { } if (!usarVideo(t)) { $('yt').focus(); falha(new Error('colar')); } },
  testarMic, cantar, terminar, cancelar,
  lrc(b) { const s = sessao; if (!s?.base) return; const d = +b.dataset.d; s.ancoras.forEach(x => { x.t += d; }); ajustarLetra(s, { ...s.aj, a: s.aj.a + d }); },
  // Botão: a 1ª frase começou; depois do primeiro toque, vale a frase mais próxima
  sincro() { const s = sessao; if (!s?.base) return; const tl = tLetra(s, Som.tempo()); ACOES.frase({ dataset: { i: s.espera || !s.ancoras.length ? 0 : s.linhas.reduce((a, x, n) => Math.abs(x.t - tl) < Math.abs(s.linhas[a].t - tl) ? n : a, 0) } }); },
  // Tocar em qualquer frase da letra: "é esta que está começando agora"
  frase(b) {
    const s = sessao; if (!s?.base || !s.gravando || Som.anuncio()) return;
    const r = acertarFrase(s.aj, s.base, s.ancoras, +b.dataset.i, Som.tempo() - .18); // 0,18 s = reação de quem toca
    const esperava = s.espera; s.ancoras = r.ancoras; s.espera = false; s.rolou = null; ajustarLetra(s, r.j);
    esperava ? avisarAcerto(s) : dicaTempo('');
    const bt = document.querySelector('[data-a="sincro"]'); if (bt) bt.textContent = L('Esta frase começou agora', 'This phrase starts now', 'Esta frase empezó ahora');
  },
  treino, limparPlacar() { dialogo(`<h2>${L('Apagar o placar?', 'Clear the leaderboard?', '¿Borrar el marcador?')}</h2><div class="lado"><button class="bt" data-a="limparSim">${L('Apagar', 'Clear', 'Borrar')}</button><button class="bt b3" data-a="fechar">${L('Voltar', 'Back', 'Volver')}</button></div>`); },
  limparSim() { placar = []; guarda.poe('placar', placar); $('dlg').close(); inicio(); },
  aceitar() { Campeonato.registrar(F, atual.pendente.map(r => ({ nota: Motor.desnivelar(r.nota, F.nivel), afinacao: r.partes.afinacao }))); guarda.poe('camp', F); camp(); },
  camp, subir, trocar() { Campeonato.trocarMusica(F); guarda.poe('camp', F); subir(); },
  virar: b => virar(+b.dataset.i), fecharVotos() { sessao?.juri?.fechar?.(); },
  fecharNotas() { if (tela === 'votacao') sala?.v?.fechar(); },
  notaAqui(b) { b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); },
  tirarJurado(b) { sala.jur.delete(b.dataset.id); sala.v?.votos.delete(b.dataset.id); if (!b.dataset.id.startsWith('aqui-')) sala.tirados.add(b.dataset.id); difunde(); pintaJurados(); },
  async convite(b) { const t = b.textContent; try { await navigator.clipboard.writeText(CONVITE()); b.textContent = L('Copiado', 'Copied', 'Copiado'); } catch { b.textContent = CONVITE(); return; } setTimeout(() => { b.textContent = t; }, 1800); },
  darNota: b => Jurado.nota(+b.dataset.k, +b.dataset.n), souEu: b => Jurado.souEu(+b.dataset.i), trocarNome: () => Jurado.trocarNome(),
  verNivel(b) { pref.nivel = b.dataset.n; guarda.poe('pref', pref); const y = scrollY; inicio(); scrollTo(0, y); },
  tirarJur(b) { jurados.splice(b.dataset.i, 1); guarda.poe('jurados', jurados); campSetup(); },
  cantoresVotam() { jurados = nomes.slice(0, 8); guarda.poe('jurados', jurados); campSetup(); },
  tirarNome(b) { nomes.splice(b.dataset.i, 1); guarda.poe('nomes', nomes); campSetup(); },
  iniciarCamp() {
    const pool = [...(cfg.app ? Musicas.LISTA : []), ...(cfg.minhas ? minhas : []), ...(cfg.livre ? [LIVRE] : []), ...(cfg.capela ? [CAPELA] : [])].map(m => m.id);
    const er = nomes.length < 2 ? L('Inclua pelo menos 2 pessoas.', 'Add at least 2 people.', 'Añade al menos 2 personas.') : !pool.length ? L('Marque ao menos uma opção de música.', 'Tick at least one song option.', 'Marca al menos una opción de canciones.')
      : cfg.quem === 'cadeira' && !jurados.length ? L('Inclua pelo menos 1 jurado.', 'Add at least 1 judge.', 'Añade al menos 1 jurado.')
      : cfg.quem === 'cadeira' && nomes.some(n => !Campeonato.cadeiras({ juri: { nomes: jurados }, nomes: [n] }, 0).length) ? L('Quem canta não vota em si. Inclua mais 1 jurado.', 'Nobody votes for themselves. Add 1 more judge.', 'Quien canta no vota por sí mismo. Añade 1 jurado más.') : '';
    if (er) { $('erro').innerHTML = `<p class="aviso">${er}</p>`; return; }
    // 1ª fase com um tipo só de música: cada tipo tem a sua régua, e misturar seria sorte
    const pool1 = (cfg.app ? Musicas.LISTA : cfg.minhas && minhas.length ? minhas : cfg.livre ? [LIVRE] : [CAPELA]).map(m => m.id);
    F = Campeonato.criar([...nomes], pool, { ...cfg, equilibrio: cfg.equilibrio && cfg.quem !== 'celular', pool1, juri: cfg.quem === 'celular' ? { tipo: 'notas', corte: cfg.corteJ, sala: Sala.novaChave() } : cfg.quem === 'cadeira' ? { nomes: [...jurados], regra: cfg.regra } : null }); guarda.poe('camp', F); camp();
  },
  repescagem(b) { Campeonato.repescagem(F, b.dataset.m); guarda.poe('camp', F); camp(); },
  novoCamp() { if (F && F.fase !== 'fim') return dialogo(`<h2>${L('Encerrar este campeonato?', 'End this tournament?', '¿Terminar este campeonato?')}</h2><p>${L('As notas dele serão perdidas.', 'Its scores will be lost.', 'Se perderán sus notas.')}</p><div class="lado"><button class="bt" data-a="novoSim">${L('Encerrar', 'End it', 'Terminar')}</button><button class="bt b3" data-a="fechar">${L('Voltar', 'Back', 'Volver')}</button></div>`); ACOES.novoSim(); },
  novoSim() { desligarSala(); F = null; guarda.poe('camp', null); $('dlg').open && $('dlg').close(); campSetup(); },
  async instalar() { const e = window._instalar; window._instalar = null; await e?.prompt(); inicio(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACOES[b.dataset.a]?.(b); });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'lingua') { lg = +t.value; guarda.poe('lingua', lg); topo(); ({ inicio, camp, campSetup, jurado: () => Jurado.pinta(), preparar: () => preparar(atual) }[tela] || (tela.startsWith('escolha-') ? () => escolha(tela.slice(8)) : () => { }))(); }
  if (t.id === 'yt') usarVideo(t.value); if (t.id === 'fonte') fonteMudou(); if (t.id === 'fone') guiaPode();
  if (t.name === 'quemDecide') { cfg.quem = t.value; guarda.poe('cfg', cfg); campSetup(); $('qd-' + cfg.quem).focus(); }
  if (t.name === 'nivelNota') { pref.nivel = t.value; guarda.poe('pref', pref); $('nivelNotaD').textContent = DICA_NIVEL()[t.value]; }
  if (t.name === 'nivelCamp') { cfg.nivel = t.value; guarda.poe('cfg', cfg); $('nivelCampD').textContent = DICA_NIVEL()[t.value]; atualizaRegras(); }
  if (t.id === 'ondeLetra') { pref.letra = t.value; guarda.poe('pref', pref); $('meio').className = 'meio ' + pref.letra; if (sessao) { sessao.rolou = null; requestAnimationFrame(() => rolarLetra(sessao)); } }
  if (t.id === 'regra') { cfg.regra = t.value; guarda.poe('cfg', cfg); atualizaRegras(); }
  if (t.dataset.cfg) { cfg[t.dataset.cfg] = t.checked; guarda.poe('cfg', cfg); atualizaRegras(); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'corte') { cfg.corte = +e.target.value; $('corteV').textContent = cfg.corte; guarda.poe('cfg', cfg); atualizaRegras(); }
  if (e.target.id === 'corteJ') { cfg.corteJ = +e.target.value; $('corteJV').textContent = num(cfg.corteJ); guarda.poe('cfg', cfg); atualizaRegras(); }
  if (e.target.id === 'tom') $('tomV').textContent = (e.target.value > 0 ? '+' : '') + e.target.value;
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'fBusca') buscar($('busca').value.trim());
  if (e.target.id === 'fJurado') Jurado.entrar($('jNome').value);
  if (e.target.id === 'fAqui' && sala?.v) { // voto no próprio aparelho: mesmas regras do celular
    const v = sala.v, n = $('nomeAqui').value.trim(), j = { nome: n, i: F.nomes.findIndex(x => x.toLowerCase() === n.toLowerCase()), visto: Infinity }, id = 'aqui-' + n.toLowerCase(), notas = v.quem.map((_, k) => +(e.target.querySelector(`[data-k="${k}"][aria-pressed="true"]`)?.dataset.n || 0));
    const er = !n ? L('Escreva o nome do jurado.', 'Enter the judge\'s name.', 'Escribe el nombre del jurado.') : barrado(v, j) ? L('Quem canta e quem disputa o duelo não votam.', 'The singer and their duel rival cannot vote.', 'Quien canta y su rival en el duelo no votan.') : [...sala.jur].some(([k, x]) => v.votos.has(k) && x.nome.toLowerCase() === n.toLowerCase()) ? L('Esse nome já votou. Para refazer, toque no nome dele na lista e vote de novo.', 'That name has voted. To redo it, tap the name in the list and vote again.', 'Ese nombre ya votó. Para rehacerlo, toca su nombre en la lista y vota de nuevo.') : notas.some(x => !x) ? L('Escolha a nota.', 'Pick a score.', 'Elige la nota.') : '';
    const limpa = () => e.target.querySelectorAll('.dez button').forEach(b => b.setAttribute('aria-pressed', 'false'));
    $('erroAqui').textContent = er;
    if (er) { if (n && !notas.some(x => !x)) limpa(); return; } // voto recusado não pode sobrar marcado para o próximo jurado
    sala.jur.set(id, j); v.votos.set(id, { notas, c: 1 }); $('nomeAqui').value = ''; limpa(); pintaJurados(); $('nomeAqui').focus();
  }
  if (e.target.id === 'fJur') { const n = $('novoJur').value.trim(); if (n && jurados.length < 8 && !jurados.some(x => x.toLowerCase() === n.toLowerCase())) { jurados.push(n); guarda.poe('jurados', jurados); campSetup(); } $('novoJur').focus(); }
  if (e.target.id === 'fNome') { const n = $('novoNome').value.trim(); if (n && nomes.length < 32) { nomes.push(nomes.includes(n) ? n + ' ' + (nomes.length + 1) : n); guarda.poe('nomes', nomes); campSetup(); } $('novoNome').focus(); }
});
// No computador, cada jurado tem a tecla com o número da sua cadeira
document.addEventListener('keydown', e => { if (sessao?.juri && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && /^[1-8]$/.test(e.key)) virar(e.key - 1); });
document.addEventListener('paste', e => { if (usarVideo(e.clipboardData?.getData('text') || '')) e.preventDefault(); });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); window._instalar = e; if (tela === 'inicio') inicio(); });

/* Cantor de mentira para testes, só em localhost:  ?simular=0 (perfeito) … ?simular=2 (desafinado em semitons) */
const sim = LOCAL && new URLSearchParams(location.search).get('simular');
if (sim != null && sim !== false) {
  let saida;
  Som.simulado = ctx => { saida = ctx.createMediaStreamDestination(); return saida.stream; };
  Som.simularAgora = (s, t0) => {
    if (sim === 'musica') { // música tocando perto do microfone: acordes, melodia e batida
      const c = Som.contexto(), v = (tp, m, t, d, g) => { const o = c.createOscillator(), a = c.createGain(); o.type = tp; o.frequency.value = 440 * 2 ** ((m - 69) / 12); a.gain.setValueAtTime(g, t); a.gain.linearRampToValueAtTime(g * .4, t + d); o.connect(a).connect(saida); o.start(t); o.stop(t + d); };
      for (let i = 0; i < 160; i++) { const t = t0 + i * .4, r = [0, 5, 7, 0][(i >> 2) % 4]; [48, 52, 55].forEach(n => v('triangle', n + r, t, .4, .06)); v('sawtooth', 60 + r + [0, 4, 7, 4][i % 4], t, .38, .05); v('square', 30, t, .05, .1); }
      return;
    }
    const ctx = Som.contexto(), o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; g.gain.value = 0; o.connect(g).connect(saida); o.start();
    for (let i = 0; i < 4000; i++) o.detune.setValueAtTime((Math.random() - .5) * 14, t0 + i * .03); // oscilação natural da voz
    for (const n of s.notas || Array.from({ length: 80 }, (_, i) => ({ t: i * .5, d: .5, m: 57 + [0, 2, 4, 5, 7, 5, 4, 2][i % 8] }))) {
      const t = t0 + n.t + .05, m = n.m - 12 + (Math.random() * 2 - 1) * sim; o.frequency.setValueAtTime(440 * 2 ** ((m - 69) / 12), t); g.gain.setTargetAtTime(.12, t, .01); g.gain.setTargetAtTime(0, t + n.d * .88, .01);
    }
  };
}
// Celular de jurado: o QR code abre o site com #j=chave
const chaveJ = !NO_CLAUDE && (location.hash.match(/^#j=(.+)$/) || [])[1]; addEventListener('hashchange', () => { if (/^#j=/.test(location.hash)) location.reload(); });
topo(); if (chaveJ && Sala.valida(chaveJ)) { $('btIA').hidden = true; Jurado.abrir(chaveJ, { L, esc, num, guarda, mostra }); } else inicio();
// "Compartilhar → Gogó" no celular, ou link pronto ?musica=…: já abre procurando a música
{ const q = new URLSearchParams(location.search), x = [q.get('titulo'), q.get('texto'), q.get('url'), q.get('musica')].filter(Boolean).join(' ').trim(); if (x && !NO_CLAUDE) { history.replaceState(null, '', location.pathname); escolha('solo'); $('busca').value = x; buscar(x); } }
// Reconecta sozinho quem já autorizou a IA antes
if (NO_CLAUDE && guarda.le('ia', false)) pegarIA().then(s => { if (s) { sample = s; topo(); } });
// Uso sem internet (não existe dentro do Claude)
if (!NO_CLAUDE && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
// Lembra se a pessoa fechou a explicação do campeonato (a tela é refeita a cada nome incluído)
document.addEventListener('toggle', e => { if (e.target.matches?.('.como') && tela === 'campSetup') regrasAbertas = e.target.open; }, true);
}
