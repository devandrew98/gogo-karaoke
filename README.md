# Gogó karaokê

Karaokê que ouve o microfone e dá nota de 0 a 100 em tempo real. Solo, dueto e campeonato
(fase classificatória + mata-mata). Português, inglês e espanhol. Sem servidor, sem cadastro.

## Rodar no computador

    python -m http.server 5195

Abra http://localhost:5195. O microfone só funciona em `localhost` ou em site com `https`
(abrir o `index.html` com dois cliques não basta).

## De onde vem a música

| Fonte | Letra | Como a afinação é medida | Nota máxima |
|---|---|---|---|
| Músicas do Gogó | sílaba por sílaba | contra a melodia exata | 100 |
| Arquivo de áudio da pessoa | LRCLIB ou colada | contra as notas que tocam no arquivo | 100 |
| YouTube / tocando por fora | LRCLIB ou colada | consistência e tom do próprio canto | 100 |
| Música livre | sem letra | consistência, tom e pulso | 100 |

## Como uma música entra

1. **Nome ou link** (Spotify, YouTube, Apple Music): o Gogó descobre qual é e busca a letra na LRCLIB, muitas com tempo por palavra.
2. **Sem letra publicada** (lançamentos): cole a letra e toque na tela no começo de cada frase enquanto a música toca.
3. **Sem letra nenhuma**: com o arquivo de áudio, o aparelho escreve a letra sozinho (modelo aberto Whisper, ~80 MB na primeira vez). Experimental.

O vídeo do YouTube é o padrão de toda música e toca dentro do Gogó, com som. Quando a música entra pelo nome ou pelo Spotify, a tela pede o vídeo: um botão abre a busca pronta e o link entra com Colar ou Ctrl+V. Achar o vídeo sozinho exigiria uma chave da YouTube Data API (100 buscas por dia no plano gratuito).

Com o site instalado no Android, "Compartilhar → Gogó" em outro app já abre a busca. Também funciona o endereço `?musica=nome ou link`.

**Spotify com login:** não foi feito de propósito. A política de desenvolvedores proíbe jogos, letras de outro serviço e sincronização.
Amazon Music e Deezer: o link não revela a música ao navegador; digite o nome.

## Letra no tempo do vídeo

A letra publicada costuma ser de outra gravação: pode começar antes e andar mais rápido. O Gogó acerta em quatro passos:

1. escolhe, entre as letras publicadas, a que tem a mesma duração do vídeo;
2. o botão "A 1ª frase começou agora" acerta o começo; outro toque, 15 s ou mais adiante, acerta a velocidade;
3. enquanto a pessoa canta, a letra acompanha o andamento das entradas;
4. o ajuste fica guardado por vídeo.

Durante anúncios do YouTube o relógio, a letra e a gravação ficam parados: o player informa o tempo do anúncio, não o da música.

Na nota, atraso ou velocidade diferente da letra (até 1,5 s e 5%) não tira pontos: só conta a variação de uma frase para outra.

## Campeonato

As regras aparecem na própria aba, em "Como funciona o campeonato" (texto em `regras()`, no `app.js`; a lógica está em `campeonato.js`).

- **1ª fase:** todos cantam sozinhos, com o mesmo tipo de música. A mesma pessoa tira cerca de 10 pontos a menos numa música que só tem letra, então misturar tipos seria sorte.
- **Duelos:** metade de cima da 1ª fase contra a metade de baixo, por sorteio.
- **Dueto:** a cada volta da música quem começa troca, para os dois cantarem as mesmas partes.
- **Pontos extras:** até 8 para quem supera a própria melhor nota, diminuindo acima de 70 e acabando em 90. Assim não compensa cantar mal de propósito na 1ª fase.

## Voz ou música?

O motor mede que parte da energia do som é uma voz só, próxima do microfone, e o quanto o som cai entre as frases.
Música tocando, instrumento ou gente longe não pontuam. Música alta junto com a voz gera desconto no extrato.
O botão "Testar minha voz" ensina o volume do cantor e deixa o filtro de distância mais rigoroso.

## Arquivos

- `motor.js` – detector de nota (YIN) e cálculo da nota
- `musicas.js` – repertório próprio (melodias em domínio público)
- `campeonato.js` – regras do modo em grupo
- `repertorio.js` – links, busca de letras, formatos e áudios guardados
- `transcrever.js` – letra a partir do áudio
- `som.js` – microfone, gravação, acompanhamento, YouTube
- `app.js` / `estilo.css` – telas
- `sw.js` / `manifest.webmanifest` – instalação e uso sem internet

## Testes

    node teste/testar.mjs        # cantores simulados: do profissional ao desafinado
    node teste/audio.mjs         # voz, banda e gravação sintéticas: música não pode pontuar
    node teste/repertorio.mjs    # links, títulos e letras (--rede consulta os serviços)
    node teste/versao.mjs        # número da versão igual em todos os arquivos
    node teste/anuncio.mjs       # relógio do YouTube antes, durante e depois de um anúncio
    node teste/campeonato.mjs    # 6000 campeonatos simulados
    node teste/justica.mjs       # o campeonato é justo? cantores de 12 níveis, notas do motor de verdade

Em localhost, `?simular=0` coloca um cantor robô no microfone (`?simular=2` = desafinado, `?simular=musica` = música tocando).

## Limites conhecidos

- Com um só microfone, o dueto separa as vozes por turnos; no trecho "juntos" os dois recebem os mesmos pontos.
- Sem fone, a caixa de som pode vazar para o microfone. Vídeos com a voz do cantor original atrapalham a nota.
- Uma gravação só de voz (a cappella), perto do microfone, ainda pode passar por pessoa.
- As letras da LRCLIB são colaborativas; os direitos são dos autores.
