/* =====================================================================
   JURADO.JS — o que aparece no celular de quem lê o QR code
   O jurado entra com o nome uma vez. Depois a página acompanha o campeonato
   sozinha: quem canta agora, quando a votação abre, a nota dada e o resultado.
   O voto é reenviado até a tela principal confirmar que recebeu.
   ===================================================================== */
(function (raiz) {
  'use strict';
  let H, L, esc, sala, eu, est = null, visto = 0, ini = 0, gaveta = '', ult = '', tempo = 0;
  const guardar = () => H.guarda.poe(gaveta, eu), agora = () => performance.now();

  function abrir(chave, ajuda) {
    H = ajuda; L = H.L; esc = H.esc; gaveta = 'jurado_' + chave.slice(0, 8); ini = agora();
    eu = H.guarda.le(gaveta, null) || { id: Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6), nome: '', i: null, c: 0, voto: null };
    sala = raiz.Sala.abrir(chave, 'jurado', recebe, () => { bate(); pinta(); });
    clearInterval(tempo); tempo = setInterval(() => { bate(); pinta(); }, 4000); pinta();
  }
  function recebe(m) {
    if (m.t !== 'e') return; const nova = !est || est.n !== m.n; est = m; visto = agora();
    if (nova && m.f === 'vota') navigator.vibrate?.(120); // votação aberta: chama a atenção de quem guardou o celular
    if (eu.nome && !m.k?.[eu.id] && !m.r?.includes(eu.id)) bate(); // a tela ainda não me conhece (acabou de abrir)
    pinta();
  }
  const confirmado = () => est?.k?.[eu.id]?.[1] === eu.voto?.c;
  function bate() { // "estou aqui", mais o voto enquanto ele não for confirmado
    if (!sala) return; if (!eu.nome) { if (!est) sala.envia({ t: 'ola' }); return; } const v = eu.voto;
    sala.envia({ t: 'oi', id: eu.id, nome: eu.nome, i: eu.i });
    if (v && est && v.n === est.n && v.notas.every(Boolean) && !confirmado()) sala.envia({ t: 'v', id: eu.id, nome: eu.nome, i: eu.i, ...v });
  }
  function entrar(nome, i = null) {
    nome = nome.trim().slice(0, 24); if (!nome) return document.getElementById('jNome')?.focus();
    eu.nome = nome; eu.i = i; guardar(); ult = ''; bate(); pinta(); navigator.wakeLock?.request('screen').catch(() => { });
  }
  function nota(k, n) {
    if (est?.f !== 'vota') return; const v = eu.voto?.n === est.n ? eu.voto : { n: est.n, notas: est.q.map(() => 0) };
    v.notas[k] = n; v.c = ++eu.c; eu.voto = v; guardar(); bate(); pinta();
  }
  // Quem não vota: quem canta e, nos duelos, o adversário (o nome igual também conta)
  const barrado = () => est.x.some(j => j === eu.i || est.nomes[j]?.toLowerCase() === eu.nome.toLowerCase());

  function pinta() {
    const longe = !est || agora() - visto > 15000, cartao = (t, x, extra = '') => `<h1>${t}</h1>${x ? `<p>${x}</p>` : ''}${extra}`; let h;
    if (est?.r?.includes(eu.id)) h = cartao(L('Você saiu da votação', 'You left the voting', 'Saliste de la votación'), L('Quem conduz o campeonato tirou este celular da lista.', 'The host removed this phone from the list.', 'Quien dirige el campeonato quitó este celular de la lista.'));
    else if (!eu.nome) h = cartao(L('Você é jurado!', 'You are a judge!', '¡Eres jurado!'), L('Dê sua nota de 1 a 10 quando cada música acabar.', 'Give a score from 1 to 10 when each song ends.', 'Da tu nota de 1 a 10 cuando termine cada canción.'),
      `<form id="fJurado" class="campo"><label for="jNome">${L('Seu nome', 'Your name', 'Tu nombre')}</label><input id="jNome" maxlength="24" autocomplete="given-name"><button class="bt">${L('Entrar', 'Join', 'Entrar')}</button></form>
      ${est?.nomes?.length ? `<div class="campo"><h3>${L('Vai cantar também?', 'Singing too?', '¿También vas a cantar?')}</h3><p>${L('Toque no seu nome. Você vota nos outros.', 'Tap your name. You vote for the others.', 'Toca tu nombre. Votas por los demás.')}</p><div class="nomes">${est.nomes.map((n, i) => `<button data-a="souEu" data-i="${i}">${esc(n)}</button>`).join('')}</div></div>` : ''}`);
    else if (!est) h = cartao(L(`Oi, ${esc(eu.nome)}!`, `Hi, ${esc(eu.nome)}!`, `¡Hola, ${esc(eu.nome)}!`), agora() - ini < 9000 ? L('Ligando na tela do campeonato…', 'Connecting to the tournament screen…', 'Conectando con la pantalla del campeonato…') : sala.ligada ? L('A tela do campeonato não respondeu. Ela precisa estar aberta. Continuo tentando.', 'The tournament screen has not answered. It must be open. Still trying.', 'La pantalla del campeonato no respondió. Debe estar abierta. Sigo intentando.') : L('Sem conexão. Confira a internet deste celular. Continuo tentando.', 'No connection. Check this phone\'s internet. Still trying.', 'Sin conexión. Revisa el internet de este celular. Sigo intentando.'));
    else {
      const q = est.q.map(esc).join(' × '), meu = eu.voto?.n === est.n && eu.voto.notas.every(Boolean) ? eu.voto : null;
      if (est.f === 'fim') h = cartao(L(`${q} venceu a noite!`, `${q} wins the night!`, `¡${q} ganó la noche!`), L('Obrigado por votar.', 'Thanks for voting.', 'Gracias por votar.'));
      else if (est.f === 'vota' && barrado()) h = cartao(L('Nesta você não vota', 'You sit this one out', 'En esta no votas'), L('Quem canta e quem disputa o duelo não dão nota.', 'The singer and their duel rival do not score.', 'Quien canta y su rival en el duelo no dan nota.'));
      else if (est.f === 'vota') h = `${est.q.map((n, k) => { const v = eu.voto?.n === est.n ? eu.voto.notas[k] : 0; return `<div class="campo"><h1>${esc(n)}</h1><div class="dez" role="group" aria-label="${L('Nota para', 'Score for', 'Nota para')} ${esc(n)}">${Array.from({ length: 10 }, (_, j) => `<button data-a="darNota" data-k="${k}" data-n="${j + 1}" aria-pressed="${v === j + 1}">${j + 1}</button>`).join('')}</div></div>`; }).join('')}
        <p>${L('1 = muito fraco, 10 = perfeito', '1 = very weak, 10 = perfect', '1 = muy flojo, 10 = perfecto')}</p><p class="recibo ${meu && confirmado() ? 'sim' : ''}" role="status">${!meu ? (est.q.length > 1 ? L('Dê uma nota para cada um.', 'Score both singers.', 'Da una nota a cada uno.') : L('Toque na sua nota.', 'Tap your score.', 'Toca tu nota.')) : confirmado() ? L('Nota recebida ✓ Dá para mudar até a votação fechar.', 'Score received ✓ You can change it until voting closes.', 'Nota recibida ✓ Puedes cambiarla hasta que cierre la votación.') : L('Enviando…', 'Sending…', 'Enviando…')}</p>`;
      else if (est.f === 'calc') h = cartao(L('Votação fechada', 'Voting closed', 'Votación cerrada'), L('Calculando a média…', 'Working out the average…', 'Calculando el promedio…'));
      else if (est.f === 'canta') h = cartao(L(`${q} no palco`, `${q} on stage`, `${q} en el escenario`), L('Preste atenção: a votação abre aqui quando a música acabar.', 'Listen closely: voting opens here when the song ends.', 'Presta atención: la votación se abre aquí cuando termine la canción.'));
      else h = cartao(est.u ? est.u.map(u => u.m == null ? L(`${esc(u.q)}: notas guardadas`, `${esc(u.q)}: scores saved`, `${esc(u.q)}: notas guardadas`) : `${esc(u.q)}: ${H.num(u.m)}`).join('<br>') : L(`Tudo certo, ${esc(eu.nome)}!`, `All set, ${esc(eu.nome)}!`, `¡Todo listo, ${esc(eu.nome)}!`), est.u?.some(u => u.m == null) ? L('A média aparece depois que o adversário cantar.', 'The average appears after the rival sings.', 'El promedio aparece después de que cante el rival.') : est.u ? L('Média dos jurados.', 'Judges\' average.', 'Promedio de los jurados.') : L('Deixe esta página aberta. A votação aparece aqui sozinha.', 'Keep this page open. Voting shows up here by itself.', 'Deja esta página abierta. La votación aparece aquí sola.'), est.q.length ? `<p>${L('A seguir', 'Up next', 'A continuación')}: <b>${q}</b></p>` : '');
      if (longe) h += `<p class="aviso">${L('Perdi a ligação com a tela. Reconectando…', 'Lost the link to the screen. Reconnecting…', 'Perdí la conexión con la pantalla. Reconectando…')}</p>`;
    }
    if (h === ult) return; // não refaz a tela à toa: atrapalharia quem está digitando ou tocando
    const campo = document.getElementById('jNome'), txt = campo?.value, foco = campo && document.activeElement === campo; ult = h;
    H.mostra('jurado', `<section class="faixa"><div class="miolo jurado">${h}${eu.nome ? `<small>${L('Jurado', 'Judge', 'Jurado')}: ${esc(eu.nome)} · <button class="link" data-a="trocarNome">${L('trocar', 'change', 'cambiar')}</button></small>` : ''}</div></section>`);
    const c = document.getElementById('jNome'); if (c && txt) c.value = txt; if (c && foco) c.focus();
  }
  raiz.Jurado = { abrir, pinta() { ult = ''; pinta(); }, entrar, nota, souEu: i => entrar(est.nomes[i], i), trocarNome() { eu.nome = ''; eu.i = null; guardar(); pinta(); } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
