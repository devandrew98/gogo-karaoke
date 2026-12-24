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
| A capela | sem letra e sem música | consistência, tom e pulso (mínimo de 20 s) | 100 |

## Nível da nota

Fácil, Médio (padrão) e Difícil. As medidas são as mesmas; só a régua do fim muda (`nivelar`, em `motor.js`). Difícil é a nota pura.
A curva não troca a ordem dos cantores, zero continua zero, e fala ou uma nota só repetida quase não sobem. Cada nível tem o seu placar.
O campeonato guarda as notas na régua do Difícil: o nível muda a nota mostrada e quem alcança o corte, não quem vence um duelo.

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

1. escolhe, entre as letras publicadas, a que tem a mesma duração do vídeo; se nenhuma tem, a letra espera parada até ouvir a voz ou alguém tocar na 1ª frase;
2. tocar em qualquer frase diz "é esta que está começando": o primeiro toque acerta o começo; os seguintes acertam a velocidade ou uma pausa no meio do clipe;
3. enquanto a pessoa canta, a letra acompanha o andamento das entradas;
4. o ajuste fica guardado por vídeo. Alguns clipes já medidos vêm prontos (`ACERTOS`, em `repertorio.js`).

A letra inteira fica à direita, à esquerda, embaixo ou no centro, à escolha. Com a tela em pé, sempre embaixo do vídeo.

Durante anúncios do YouTube o relógio, a letra e a gravação ficam parados: o player informa o tempo do anúncio, não o da música.

Na nota, atraso ou velocidade diferente da letra (até 1,5 s e 5%) não tira pontos: só conta a variação de uma frase para outra.

## Campeonato

As regras aparecem na própria aba, em "Como funciona o campeonato" (texto em `regras()`, no `app.js`; a lógica está em `campeonato.js`).

- **1ª fase:** todos cantam sozinhos, com o mesmo tipo de música. A mesma pessoa tira cerca de 10 pontos a menos numa música que só tem letra, então misturar tipos seria sorte.
- **Jurados no celular (padrão):** cada um lê o QR code uma vez e dá nota de 1 a 10 depois de cada música. A média decide a 1ª fase e os duelos; a nota do Gogó aparece ao lado e só desempata. Quem canta não vota em si nem no próprio duelo, as notas são secretas até fechar, com 5 votos ou mais a maior e a menor não contam, e a média do primeiro do duelo só aparece depois do segundo. Sem internet, todos votam no mesmo aparelho.
- **Cadeiras (opcional):** em vez da nota de corte, até 8 pessoas votam virando a cadeira, durante a música ou na "última chance". Passa com todas as cadeiras, com mais da metade ou com uma só, conforme a escolha. Cada jurado toca na própria cadeira ou aperta o número dela no teclado, sempre no mesmo aparelho. A nota ao vivo fica escondida e quem canta não vota em si. Do mata-mata em diante vale a nota do Gogó.
- **Duelos:** metade de cima da 1ª fase contra a metade de baixo, por sorteio.
- **Dueto:** a cada volta da música quem começa troca, para os dois cantarem as mesmas partes.
- **Pontos extras:** até 8 para quem supera a própria melhor nota, diminuindo acima de 70 e acabando em 90. Assim não compensa cantar mal de propósito na 1ª fase.

### Como os celulares falam com a tela

Não há servidor próprio. `sala.js` usa dois retransmissores MQTT públicos ao mesmo tempo (EMQX e HiveMQ), feitos para testes. Tudo vai criptografado com uma chave que só existe no QR code. Para uso profissional, troque por um servidor próprio: basta reescrever `Sala.abrir`.

## Voz ou música?

O motor mede que parte da energia do som é uma voz só, próxima do microfone, e o quanto o som cai entre as frases.
Música tocando, instrumento ou gente longe não pontuam. Música alta junto com a voz gera desconto no extrato.
O botão "Testar minha voz" ensina o volume do cantor e deixa o filtro de distância mais rigoroso.

## Arquivos

- `motor.js` – detector de nota (YIN) e cálculo da nota
- `musicas.js` – repertório próprio (melodias em domínio público)
- `campeonato.js` – regras do modo em grupo
- `repertorio.js` – links, busca de letras, formatos e áudios guardados
- `sala.js` – ligação com os celulares dos jurados e QR code
- `jurado.js` – a página que abre no celular do jurado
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
    node teste/letra.mjs         # tempo da letra: toques, cenas no meio do clipe, espera pela voz
    node teste/sala.mjs          # QR code (--rede liga tela e jurados pela internet)
    node teste/campeonato.mjs    # 13000 campeonatos simulados, com e sem jurados
    node teste/justica.mjs       # o campeonato é justo? cantores de 12 níveis, notas do motor de verdade

Em localhost, `?simular=0` coloca um cantor robô no microfone (`?simular=2` = desafinado, `?simular=musica` = música tocando).

## Limites conhecidos

- Com um só microfone, o dueto separa as vozes por turnos; no trecho "juntos" os dois recebem os mesmos pontos.
- Sem fone, a caixa de som pode vazar para o microfone. Vídeos com a voz do cantor original atrapalham a nota.
- Uma gravação só de voz (a cappella), perto do microfone, ainda pode passar por pessoa.
- As letras da LRCLIB são colaborativas; os direitos são dos autores.
