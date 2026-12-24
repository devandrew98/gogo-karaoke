/* =====================================================================
   CAMPEONATO.JS — regras do modo em grupo (sem tela, testável no Node)
   1ª fase: todos cantam sozinhos; quem faz a nota de corte (60) passa.
   As músicas da 1ª fase usam todas a mesma régua (pool1): ninguém cai fora por ter
   sorteado um tipo de música que dá nota mais baixa.
   Mata-mata: sorteio entre dois potes (metade de cima × metade de baixo da 1ª fase).
   O sistema decide solo ou dueto.
   Desempate: duelo solo muito parelho ou de alto nível vai para um dueto.
   O estado F é JSON puro: dá para salvar e continuar depois.
   ===================================================================== */
(function (raiz) {
  'use strict';
  const sorteia = a => a[Math.floor(Math.random() * a.length)];
  const embaralha = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Sorteia evitando repetir músicas até o repertório acabar
  function musica(F, fora) {
    const pool = F.fase === 'class' && F.pool1?.length ? F.pool1 : F.pool;
    let livres = pool.filter(m => !F.usadas.includes(m) && m !== fora);
    if (!livres.length) { F.usadas = F.usadas.filter(m => !pool.includes(m)); livres = pool.filter(m => m !== fora); }
    const m = sorteia(livres.length ? livres : pool);
    F.usadas.push(m);
    return m;
  }

  function criar(nomes, pool, { corte = 60, duetos = true, equilibrio = false, pool1 = null } = {}) {
    const F = { nomes, pool, pool1, corte, duetos, equilibrio, melhor: {}, usadas: [], fase: 'class', ordem: embaralha(nomes.map((_, i) => i)), notas: {}, sorteio: {}, rodadas: [], campeao: null };
    F.ordem.forEach(i => { F.sorteio[i] = musica(F); });
    return F;
  }
  // Mais bem classificados primeiro
  const porNota = F => [...F.ordem].sort((a, b) => (F.notas[b]?.nota ?? -1) - (F.notas[a]?.nota ?? -1));
  const aprovados = F => porNota(F).filter(i => F.notas[i] && F.notas[i].nota >= F.corte);

  function novaRodada(F, vivos) {
    if (vivos.length === 1) { F.campeao = vivos[0]; F.fase = 'fim'; return; }
    const r = [], fila = porNota(F).filter(i => vivos.includes(i));
    // Número ímpar: o melhor classificado que ainda não folgou passa direto
    if (fila.length % 2) {
      const jaFolgou = F.rodadas.flat().filter(d => d.folga).map(d => d.a);
      const f = fila.find(i => !jaFolgou.includes(i)) ?? fila[0];
      fila.splice(fila.indexOf(f), 1);
      r.push({ a: f, folga: true, v: f });
    }
    /* Dois potes: quem foi melhor na 1ª fase enfrenta alguém da metade de baixo, por sorteio.
       Assim os dois melhores não se eliminam logo de cara e cantar bem na 1ª fase vale a pena. */
    F.fase = 'mata'; // antes do sorteio: daqui em diante valem todas as músicas
    const meio = fila.length / 2, cima = embaralha(fila.slice(0, meio)), baixo = embaralha(fila.slice(meio));
    // Dentro do par, quem começa também é sorteado
    for (const [a, b] of cima.map((x, i) => embaralha([x, baixo[i]]))) r.push({ a, b, tipo: F.duetos && Math.random() < 0.3 ? 'dueto' : 'solo', mus: musica(F), res: [null, null], v: null });
    F.rodadas.push(embaralha(r));
  }

  // Quem canta agora?  { tipo:'class'|'solo'|'dueto', quem:[ids], mus, desempate? }
  function proximo(F) {
    if (F.fase === 'class') {
      const i = F.ordem.find(x => !F.notas[x]);
      return i == null ? null : { tipo: 'class', quem: [i], mus: F.sorteio[i] };
    }
    if (F.fase !== 'mata') return null;
    const d = F.rodadas[F.rodadas.length - 1].find(x => x.v == null);
    if (!d) return null;
    if (d.tipo === 'dueto') return { tipo: 'dueto', quem: [d.a, d.b], mus: d.mus, desempate: !!d.motivo, motivo: d.motivo };
    return { tipo: 'solo', quem: [d.res[0] ? d.b : d.a], contra: d.res[0] ? d.a : d.b, mus: d.mus };
  }

  // Compara dois resultados; empatou em tudo, vale a melhor classificação
  function vencedor(F, d, x, y) {
    if (x.nota !== y.nota) return x.nota > y.nota ? d.a : d.b;
    if (x.afinacao !== y.afinacao) return x.afinacao > y.afinacao ? d.a : d.b;
    return (F.notas[d.a]?.nota ?? 0) >= (F.notas[d.b]?.nota ?? 0) ? d.a : d.b;
  }

  /* Equilíbrio: no mata-mata, quem supera a própria melhor nota ganha metade da diferença (até 8 pontos).
     Assim quem canta menos também pode vencer, evoluindo; quem já é ótimo precisa continuar ótimo.
     O extra vale inteiro até a nota 70 e some aos 90: sem isso, um cantor ótimo poderia cantar mal
     de propósito na 1ª fase só para ganhar pontos depois. */
  function bonus(F, i, x) {
    F.melhor ??= {};
    const folga = Math.max(0, Math.min(1, (90 - x.nota) / 20));
    const antes = F.melhor[i] ?? F.notas[i]?.nota ?? x.nota, b = F.equilibrio ? Math.round(Math.max(0, Math.min(8, (x.nota - antes) / 2)) * folga * 10) / 10 : 0;
    F.melhor[i] = Math.max(antes, x.nota);
    return { ...x, pura: x.nota, bonus: b, nota: Math.round((x.nota + b) * 10) / 10 };
  }
  // res = [{ nota, afinacao }] na mesma ordem de proximo().quem
  function registrar(F, res) {
    const p = proximo(F);
    if (!p) return;
    if (p.tipo === 'class') {
      F.notas[p.quem[0]] = res[0];
      if (!proximo(F)) { const a = aprovados(F); a.length >= 2 ? novaRodada(F, a) : F.fase = 'repescagem'; }
      return;
    }
    const rod = F.rodadas[F.rodadas.length - 1], d = rod.find(x => x.v == null);
    res = res.map((x, k) => bonus(F, p.quem[k], x));
    if (p.tipo === 'solo') {
      d.res[d.res[0] ? 1 : 0] = res[0];
      if (!d.res[1]) return;
      const [x, y] = d.res, dif = Math.abs(x.nota - y.nota);
      const motivo = dif < 1.5 ? 'empate' : x.nota >= 80 && y.nota >= 80 && dif < 6 ? 'alto-nivel' : null;
      if (motivo && F.duetos) { d.tipo = 'dueto'; d.motivo = motivo; d.mus = musica(F, d.mus); return; }
      d.v = vencedor(F, d, x, y);
    } else { d.dueto = res; d.v = vencedor(F, d, res[0], res[1]); }
    if (rod.every(x => x.v != null)) novaRodada(F, rod.map(x => x.v));
  }

  // Ninguém (ou só um) passou: 'melhores' leva os 2 primeiros; 'refazer' repete quem ficou abaixo do corte
  function repescagem(F, modo) {
    if (F.fase !== 'repescagem') return;
    if (modo === 'melhores') return novaRodada(F, porNota(F).slice(0, 2));
    F.fase = 'class';
    F.ordem.forEach(i => { if (F.notas[i].nota < F.corte) { delete F.notas[i]; F.sorteio[i] = musica(F); } });
  }
  function trocarMusica(F) {
    const p = proximo(F); if (!p) return;
    if (p.tipo === 'class') F.sorteio[p.quem[0]] = musica(F, p.mus);
    else { const d = F.rodadas[F.rodadas.length - 1].find(x => x.v == null); if (d.tipo === 'solo' && d.res[0]) return; d.mus = musica(F, p.mus); }
  }
  // No segundo cantor de um duelo solo a música é a mesma: não dá para trocar
  const podeTrocar = F => { const p = proximo(F); if (!p || (p.tipo === 'class' && F.pool1?.length ? F.pool1 : F.pool).length < 2) return false; if (p.tipo !== 'solo') return true; return !F.rodadas[F.rodadas.length - 1].find(x => x.v == null).res[0]; };

  raiz.Campeonato = { criar, proximo, registrar, repescagem, trocarMusica, podeTrocar, porNota, aprovados };
})(typeof globalThis !== 'undefined' ? globalThis : window);
