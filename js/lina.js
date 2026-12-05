// Módulo da assistente Lina usando os PNGs oficiais do kit Hacklab Glina.
// Suporta múltiplas poses, animação sutil por quadros e leitura em áudio (Web Speech API).

const BASE_LINA = './Lina_kit_Hacklab_Glina/Lina';

export const POSES_LINA = {
  ola: `${BASE_LINA}/lina-ola.png`,
  explicando: `${BASE_LINA}/lina-explicando.png`,
  pensando: `${BASE_LINA}/lina-pensando.png`,
  alerta: `${BASE_LINA}/lina-alerta.png`,
  comparando: `${BASE_LINA}/lina-comparando.png`,
  cofrinho: `${BASE_LINA}/lina-cofrinho.png`,
  comemorando: `${BASE_LINA}/lina-comemorando.png`,
  prancheta: `${BASE_LINA}/lina-prancheta.png`,
  rosto: `${BASE_LINA}/lina-rosto.png`,
  recusa: `${BASE_LINA}/lina-bracos-cruzados.png`
};

let botaoAtivo = null;
let timerAnimacaoGlobal = null;

export function renderizarAvatarLina({
  pose = 'rosto',
  tamanho = 36,
  classe = '',
  alt = 'Lina',
  frames = null
} = {}) {
  const src = POSES_LINA[pose] || POSES_LINA.rosto;
  const framesAttr = Array.isArray(frames) && frames.length > 1
    ? `data-lina-frames="${frames.join(',')}"`
    : '';
  return `
    <span class="lina-avatar ${classe}" style="width:${tamanho}px;height:${tamanho}px">
      <img class="lina-img" src="${src}" alt="${alt}" loading="lazy" decoding="async" ${framesAttr}>
    </span>`;
}

export function iniciarAnimacaoQuadros() {
  if (timerAnimacaoGlobal) return;
  const reduzido = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduzido) return;

  let tick = 0;
  timerAnimacaoGlobal = setInterval(() => {
    tick++;
    document.querySelectorAll('img[data-lina-frames]').forEach((img) => {
      // Só anima se estiver visível na tela ou dentro de um popover/chat aberto
      const wrap = img.closest('.lina-bubble-wrap');
      if (wrap && !wrap.classList.contains('is-open')) return;
      const lista = (img.dataset.linaFrames || '').split(',').filter(Boolean);
      if (lista.length < 2) return;
      const pose = lista[tick % lista.length];
      const novoSrc = POSES_LINA[pose];
      if (novoSrc && !img.src.endsWith(novoSrc.replace('./', '/'))) {
        img.src = novoSrc;
      }
    });
  }, 1600);
}

export function audioSuportado() {
  return typeof window !== 'undefined'
    && 'speechSynthesis' in window
    && typeof window.SpeechSynthesisUtterance !== 'undefined';
}

export function pararAudio() {
  if (audioSuportado()) {
    window.speechSynthesis.cancel();
  }
  if (botaoAtivo) {
    botaoAtivo.classList.remove('is-speaking');
    botaoAtivo.setAttribute('aria-pressed', 'false');
    botaoAtivo.setAttribute('aria-label', botaoAtivo.dataset.labelPlay || 'Ouvir explicação da Lina');
    const icone = botaoAtivo.querySelector('.lina-audio-icon');
    if (icone) icone.textContent = '🔊';
    botaoAtivo.closest('.lina-bubble-popover, .receipt-explanation')?.classList.remove('is-lina-speaking');
    botaoAtivo = null;
  }
}

export function alternarAudio(texto, botao, lang = 'pt-BR') {
  if (!audioSuportado()) return false;

  const estavaFalandoEste = botaoAtivo === botao;
  pararAudio();

  if (estavaFalandoEste) {
    return false;
  }

  const fala = new window.SpeechSynthesisUtterance(texto);
  fala.lang = lang;
  fala.rate = 1;

  botaoAtivo = botao;
  botao.classList.add('is-speaking');
  botao.setAttribute('aria-pressed', 'true');
  botao.setAttribute('aria-label', 'Parar leitura da Lina');
  const icone = botao.querySelector('.lina-audio-icon');
  if (icone) icone.textContent = '⏹';
  botao.closest('.lina-bubble-popover, .receipt-explanation')?.classList.add('is-lina-speaking');

  const limpar = () => {
    if (botaoAtivo === botao) {
      pararAudio();
    }
  };
  fala.onend = limpar;
  fala.onerror = limpar;

  window.speechSynthesis.speak(fala);
  return true;
}

export function fecharBaloesLina(excetoWrap = null) {
  document.querySelectorAll('.lina-bubble-wrap.is-open').forEach((wrap) => {
    if (excetoWrap && wrap === excetoWrap) return;
    wrap.classList.remove('is-open');
    const btn = wrap.querySelector('.lina-bubble-trigger');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  });
}

export function configurarEventosLina(obterLang = () => 'pt-BR') {
  iniciarAnimacaoQuadros();

  document.addEventListener('click', (e) => {
    const audioBtn = e.target.closest('.lina-audio-btn');
    if (audioBtn) {
      e.stopPropagation();
      const texto = audioBtn.dataset.speech || '';
      alternarAudio(texto, audioBtn, obterLang());
      return;
    }

    const trigger = e.target.closest('.lina-bubble-trigger');
    if (trigger) {
      e.stopPropagation();
      const wrap = trigger.closest('.lina-bubble-wrap');
      const abrir = !wrap.classList.contains('is-open');
      fecharBaloesLina(abrir ? wrap : null);
      wrap.classList.toggle('is-open', abrir);
      trigger.setAttribute('aria-expanded', String(abrir));
      return;
    }

    if (!e.target.closest('.lina-bubble-popover')) {
      fecharBaloesLina();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      fecharBaloesLina();
      pararAudio();
    }
  });
}
