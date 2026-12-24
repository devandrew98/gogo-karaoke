/* =====================================================================
   CAMPEONATO.JS — regras do modo em grupo (sem tela, testável no Node)
   1ª fase: todos cantam sozinhos. Quem decide quem passa (F.juri):
     null                                    a nota do Gogó, com nota de corte (60)
     { tipo: 'notas', corte: 6, sala }       jurados dão nota de 1 a 10 no celular; vale a média.
                                             Eles decidem também os duelos: a nota do Gogó só desempata
     { nomes, regra: 'todos|maioria|um' }    cadeiras que viram, no mesmo aparelho (só na 1ª fase)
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

  function criar(nomes, pool, { corte = 60, duetos = true, equilibrio = false, pool1 = null, juri = null, nivel = 'dificil' } = {}) {
    const F = { nivel, nomes, pool, pool1, juri, corte, duetos, equilibrio, melhor: {}, usadas: [], fase: 'class', ordem: embaralha(nomes.map((_, i) => i)), notas: {}, sorteio: {}, rodadas: [], campeao: null };
    F.ordem.forEach(i => { F.sorteio[i] = musica(F); });
    return F;
  }
  /* Jurados (só na 1ª fase). Quem é jurado e também canta não vota em si mesmo,
     por isso o número de cadeiras pode mudar de uma pessoa para outra. */
  const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const porNotas = F => F.juri?.tipo === 'notas';
  const cadeiras = (F, i) => F.juri?.nomes ? F.juri.nomes.filter(n => !igual(n, F.nomes[i])) : [];
  const precisa = (F, de) => F.juri.regra === 'um' ? 1 : F.juri.regra === 'maioria' ? Math.floor(de / 2) + 1 : de;
  /* Média dos jurados. Com 5 votos ou mais, a maior e a menor nota não contam: assim um voto
     de amizade ou de birra não decide sozinho (é o que se faz na ginástica olímpica). */
  function mediaJurados(votos) {
    const o = [...votos].sort((a, b) => b - a); if (!o.length) return null;
    const vale = o.length >= 5 ? o.slice(1, -1) : o;
    return { media: Math.round(vale.reduce((s, x) => s + x, 0) / vale.length * 10) / 10, vale, fora: o.length >= 5 ? [o[0], o[o.length - 1]] : [] };
  }
  /* Nível da nota (Fácil, Médio, Difícil): as notas são guardadas na régua do Difícil, e empate, pontos extras e
     sorteio são calculados nela. Assim o nível muda a nota mostrada e quem alcança o corte, mas não quem vence um duelo. */
  const mostra = (F, n) => raiz.Motor && F.nivel ? Math.round(raiz.Motor.nivelar(n, F.nivel) * 10) / 10 : n;
  // O número que decide: média dos jurados (0 a 10) ou nota do Gogó (0 a 100)
  const valor = (F, x) => porNotas(F) ? x.media : x.nota;
  // Quem não pode votar: quem está cantando e, nos duelos, também o adversário
  const impedidos = (F, p) => p.contra == null ? p.quem : [...p.quem, p.contra];
  const passou = (F, i) => { const n = F.notas[i]; return !!n && (porNotas(F) ? n.media >= F.juri.corte : F.juri ? n.de > 0 && n.virou.length >= precisa(F, n.de) : mostra(F, n.nota) >= F.corte); };
  // Mais bem classificados primeiro. Com jurados: quem passou, depois a parte das cadeiras que virou, depois a nota
  const porNota = F => { const p = i => { const n = F.notas[i]; return !n ? [-1, -1, -1] : porNotas(F) ? [+passou(F, i), n.media, n.nota] : F.juri ? [+passou(F, i), n.virou.length / (n.de || 1), n.nota] : [0, 0, n.nota]; };
    return [...F.ordem].sort((a, b) => { const x = p(a), y = p(b); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]; }); };
  const aprovados = F => porNota(F).filter(i => passou(F, i));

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
    if (valor(F, x) !== valor(F, y)) return valor(F, x) > valor(F, y) ? d.a : d.b;
    if (x.nota !== y.nota) return x.nota > y.nota ? d.a : d.b; // só chega aqui quando os jurados empataram
    if (x.afinacao !== y.afinacao) return x.afinacao > y.afinacao ? d.a : d.b;
    const c = porNota(F); return c.indexOf(d.a) < c.indexOf(d.b) ? d.a : d.b;
  }

  /* Equilíbrio: no mata-mata, quem supera a própria melhor nota ganha metade da diferença (até 8 pontos).
     Assim quem canta menos também pode vencer, evoluindo; quem já é ótimo precisa continuar ótimo.
     O extra vale inteiro até a nota 70 e some aos 90: sem isso, um cantor ótimo poderia cantar mal
     de propósito na 1ª fase só para ganhar pontos depois. */
  function bonus(F, i, x) {
    F.melhor ??= {};
    const folga = Math.max(0, Math.min(1, (90 - x.nota) / 20));
    const antes = F.melhor[i] ?? (F.notas[i]?.nota || x.nota), // sem nota na 1ª fase (jurados aprovaram): não há o que comparar
       b = F.equilibrio ? Math.round(Math.max(0, Math.min(8, (x.nota - antes) / 2)) * folga * 10) / 10 : 0;
    F.melhor[i] = Math.max(antes, x.nota);
    return { ...x, pura: x.nota, bonus: b, nota: Math.round((x.nota + b) * 10) / 10 };
  }
  // res = [{ nota, afinacao }] na mesma ordem de proximo().quem
  function registrar(F, res) {
    const p = proximo(F);
    if (!p) return;
    if (p.tipo === 'class') {
      F.notas[p.quem[0]] = F.juri?.nomes ? { ...res[0], virou: res[0].virou || [], de: res[0].de || 0 } : res[0];
      if (!proximo(F)) { const a = aprovados(F); a.length >= 2 ? novaRodada(F, a) : F.fase = 'repescagem'; }
      return;
    }
    const rod = F.rodadas[F.rodadas.length - 1], d = rod.find(x => x.v == null);
    if (!porNotas(F)) res = res.map((x, k) => bonus(F, p.quem[k], x));
    if (p.tipo === 'solo') {
      d.res[d.res[0] ? 1 : 0] = res[0];
      if (!d.res[1]) return;
      const [x, y] = d.res, a = valor(F, x), b = valor(F, y), dif = Math.round(Math.abs(a - b) * 10) / 10;
      const [emp, alto, perto] = porNotas(F) ? [.2, 9, .5] : [1.5, 80, 6];
      const motivo = dif < emp ? 'empate' : a >= alto && b >= alto && dif < perto ? 'alto-nivel' : null;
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
    F.ordem.forEach(i => { if (!passou(F, i)) { delete F.notas[i]; F.sorteio[i] = musica(F); } });
  }
  function trocarMusica(F) {
    const p = proximo(F); if (!p) return;
    if (p.tipo === 'class') F.sorteio[p.quem[0]] = musica(F, p.mus);
    else { const d = F.rodadas[F.rodadas.length - 1].find(x => x.v == null); if (d.tipo === 'solo' && d.res[0]) return; d.mus = musica(F, p.mus); }
  }
  // No segundo cantor de um duelo solo a música é a mesma: não dá para trocar
  const podeTrocar = F => { const p = proximo(F); if (!p || (p.tipo === 'class' && F.pool1?.length ? F.pool1 : F.pool).length < 2) return false; if (p.tipo !== 'solo') return true; return !F.rodadas[F.rodadas.length - 1].find(x => x.v == null).res[0]; };

  raiz.Campeonato = { criar, proximo, registrar, repescagem, trocarMusica, podeTrocar, porNota, aprovados, passou, cadeiras, precisa, porNotas, mediaJurados, impedidos, mostra,
    duelo: F => F.fase === 'mata' ? F.rodadas[F.rodadas.length - 1].find(x => x.v == null) : null };
})(typeof globalThis !== 'undefined' ? globalThis : window);
