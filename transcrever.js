/* TRANSCREVER.JS — escreve a letra a partir do áudio, no próprio aparelho (modelo aberto Whisper).
   Roda em segundo plano (Web Worker). O modelo (~80 MB) é baixado uma vez e fica guardado no navegador. */
import { pipeline } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.1';
self.onmessage = async e => {
  try {
    const { audio, idioma } = e.data, baixou = {};
    const p = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', { dtype: 'q8', device: 'wasm',
      progress_callback: x => { if (x.status === 'progress' && x.total) { baixou[x.file] = [x.loaded, x.total]; const v = Object.values(baixou); self.postMessage({ fase: 'baixar', mb: v.reduce((s, a) => s + a[0], 0) / 1e6 }); } } });
    // Um pedaço de 28 s por vez: dá para mostrar o progresso e um trecho ruim não estraga o resto
    const SR = 16000, N = 28 * SR, saida = [];
    for (let i = 0; i < audio.length; i += N) {
      self.postMessage({ fase: 'ouvir', pct: Math.round(i / audio.length * 100) });
      const peda = audio.slice(i, i + N); if (peda.length < SR || !peda.some(v => Math.abs(v) > .01)) continue;
      const r = await p(peda, { language: idioma, task: 'transcribe', return_timestamps: true });
      for (const c of r.chunks || []) { const t = c.text.trim(); if (t && !/^[\[(♪*].*[\])♪*]$/.test(t)) saida.push({ t: i / SR + (c.timestamp[0] ?? 0), f: i / SR + Math.min(28, c.timestamp[1] ?? 28), txt: t }); }
    }
    self.postMessage({ fase: 'fim', saida });
  } catch (x) { self.postMessage({ fase: 'erro', msg: String(x?.message || x) }); }
};
