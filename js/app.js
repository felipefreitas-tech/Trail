import {
  decimalParaUnidades, lerAporte, calcularTodosCenarios, conferirExemplos, distribuirAporte,
  formatarBRL, formatarUSD, formatarCotacao, formatarPercentual, formatarQuantidade, residualLegivel
} from './calculadora.js';
import { renderizarRecibo, renderizarReciboResgate } from './recibo.js';
import { configurarEventosLina } from './lina.js';
import { criarSimuladorEAlerta } from './simulador.js';
import { criarJornadaResgate } from './resgate.js';
import { criarChatBox } from './chatbox.js';
import { compartilharSimulacao, exportarReciboPNG, compartilharResgate, exportarReciboPNGResgate, lerSimulacaoDaURL } from './compartilhar.js';
import { renderizarGraficoCenarios } from './graficos.js';
import { TEXTOS, obterIdiomaAtual, definirIdiomaAtual } from './i18n.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const E = { p: null, cen: 'A', res: [], r: null, lang: obterIdiomaAtual(), temaEscuro: true, modo: 'invest', reciboModo: 'invest' };
let contadorTooltips = 0;
let tres = null, emTela = true;
let simulador = null, resgate = null, chatbox = null;

function escaparHTML(valor) {
  return String(valor).replace(/[&<>"']/g, (caractere) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[caractere]);
}

function termo(titulo, explicacao) {
  const id = `trail-tip-${++contadorTooltips}`;
  return `<span class="term-wrap">
    <button type="button" class="help-tip" aria-label="${escaparHTML(titulo)}" aria-expanded="false" aria-describedby="${id}">?</button>
    <span class="tooltip-bubble" role="tooltip" id="${id}">${escaparHTML(explicacao)}</span>
  </span>`;
}

function aplicarTema(escuro) {
  E.temaEscuro = escuro;
  document.documentElement.dataset.theme = escuro ? 'dark' : 'light';
  localStorage.setItem('trail-theme', escuro ? 'dark' : 'light');
  const btn = $('#theme-toggle');
  const t = TEXTOS[E.lang] || TEXTOS.pt;
  if (btn) {
    btn.textContent = escuro ? '☀️' : '🌙';
    btn.setAttribute('aria-label', escuro ? t.themeLabelDark : t.themeLabelLight);
  }
  tres?.setTema(escuro);
  resgate?.setTema(escuro);
  if (K && E.r) {
    hudIdx = -1;
    desenhar(atual);
  }
}

function definirModoHistoria(modo, rolar = false) {
  E.modo = modo === 'redeem' ? 'redeem' : 'invest';
  const exp = $('#story-experience');
  if (exp) exp.dataset.mode = E.modo;
  $('#mode-invest-btn')?.classList.toggle('is-active', E.modo === 'invest');
  $('#mode-invest-btn')?.setAttribute('aria-selected', String(E.modo === 'invest'));
  $('#mode-redeem-btn')?.classList.toggle('is-active', E.modo === 'redeem');
  $('#mode-redeem-btn')?.setAttribute('aria-selected', String(E.modo === 'redeem'));
  if (E.modo === 'redeem') {
    resgate?.sincronizar(false);
  } else {
    setTimeout(() => { medir(); window.ScrollTrigger?.refresh(); }, 350);
  }
  if (rolar) {
    irPara('#story-experience', 'start');
  }
}

function aplicarIdiomaInterface(lang) {
  E.lang = definirIdiomaAtual(lang);
  const t = TEXTOS[E.lang] || TEXTOS.pt;

  $$('.lang-btn').forEach((b) => {
    const on = b.dataset.lang === E.lang;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', String(on));
  });

  $('#brand-tag').textContent = t.brandTag;
  $('#demo-pill').textContent = t.demoPill;
  $$('[data-i18n]').forEach((el) => {
    const [, key] = el.dataset.i18n.split('.');
    if (t.nav[key]) el.textContent = t.nav[key];
  });

  $('#mode-invest-btn').textContent = t.modeInvest;
  $('#mode-redeem-btn').textContent = t.modeRedeem;
  $('#hero-kicker').textContent = t.hero.kicker;
  $('#hero-title').textContent = t.hero.title;
  $('#hero-subtitle').textContent = t.hero.subtitle;
  $('#hero-label').textContent = t.hero.label;
  $('#hero-hint').textContent = t.hero.hint;

  $('#redemption-eyebrow').textContent = t.redemption.eyebrow;
  $('#redemption-title').textContent = t.redemption.title;
  $('#redemption-subtitle').textContent = t.redemption.subtitle;
  $('#back-to-invest').textContent = t.redemption.backBtn;
  $('#redemption-rate-label').textContent = t.redemption.rateLabel;
  $('#redemption-disclaimer').textContent = t.redemption.disclaimer;

  $('#compare-kicker').textContent = t.compare.kicker;
  $('#compare-title').textContent = t.compare.title;
  $('#compare-analogy').textContent = t.compare.analogy;

  $('#receipt-eyebrow').textContent = t.receipt.eyebrow;
  $('#receipt-heading').textContent = t.receipt.heading;
  $('#hide-receipt').textContent = t.receipt.close;
  $('#receipt-subbrand').textContent = t.receipt.subBrand;
  $('#receipt-stamp').textContent = t.receipt.stamp;
  $('#receipt-summary-eyebrow').textContent = t.receipt.summaryEyebrow;
  $('#receipt-calc-qty').textContent = t.receipt.calcQty;
  $('#receipt-footer-left').textContent = t.receipt.footerLeft;
  $('#print-receipt').innerHTML = `${t.receipt.print} <span aria-hidden="true">↗</span>`;
  $('#share-receipt').textContent = t.receipt.share;
  $('#export-receipt-png').textContent = t.receipt.exportPng;
  $('#receipt-print-hint').textContent = t.receipt.printHint;

  $('#explorer-eyebrow').textContent = t.explorer.eyebrow;
  $('#explorer-title').textContent = t.explorer.title;
  $('#explorer-subtitle').textContent = t.explorer.subtitle;
  $('#explorer-sim-title').textContent = t.explorer.simTitle;
  $('#lbl-custom-cotacao').textContent = t.explorer.cotacao;
  $('#lbl-custom-spread').textContent = t.explorer.spread;
  $('#lbl-custom-tarifa').textContent = t.explorer.tarifa;
  $('#lbl-custom-cota').textContent = t.explorer.cota;
  $('#custom-reset').textContent = t.explorer.reset;
  $('#alert-title').textContent = t.explorer.alertTitle;
  $('#alert-sub').textContent = t.explorer.alertSub;
  $('#lbl-cost-limit').textContent = t.explorer.limitLabel;
  $('#alert-note').textContent = t.explorer.alertNote;

  $('#kyc-eyebrow').textContent = t.kyc.eyebrow;
  $('#kyc-title').textContent = t.kyc.title;
  $('#kyc-subtitle').textContent = t.kyc.subtitle;
  $('#kyc-center-title').textContent = t.kyc.centerTitle;
  $('#kyc-center-desc').textContent = t.kyc.centerDesc;
  $('#kyc-checklist-eyebrow').textContent = t.kyc.checklistEyebrow;
  $('#kyc-checklist-title').textContent = t.kyc.checklistTitle;

  $('#rules-eyebrow').textContent = t.rules.eyebrow;
  $('#rules-title').textContent = t.rules.title;
  $('#rules-subtitle').textContent = t.rules.subtitle;
  $('#rules-summary').textContent = t.rules.summary;
  $('#rules-params-title').textContent = t.rules.paramsTitle;
  $('#rules-order-title').textContent = t.rules.orderTitle;
  $('#rules-refs-title').textContent = t.rules.refsTitle;

  $('#footer-top').textContent = t.footer.top;

  aplicarTema(E.temaEscuro);
  renderizarKYC($('#kyc-case').value);
  chatbox?.aplicarIdioma(E.lang);
  if (E.r) {
    const cotacaoResgateAtual = E.reciboModo === 'redeem' ? $('#redemption-cotacao')?.value : '';
    render();
    if (E.reciboModo === 'redeem') {
      if (cotacaoResgateAtual) $('#redemption-cotacao').value = cotacaoResgateAtual;
      resgate?.sincronizar(false);
      if (!$('#recibo').hidden && E.p) {
        const resultadoResgate = resgate?.obterResultado();
        if (resultadoResgate) renderizarReciboResgate(resultadoResgate, E.p, E.lang);
      }
    }
  } else if (E.p) {
    limparSimulacaoInvalida();
  }
}

function renderizarParametros(parametros) {
  const linhasCenarios = parametros.cenarios.map((c) => [
    `Cotação cenário ${c.id}`,
    `${formatarCotacao(decimalParaUnidades(c.cotacao_brl_por_usd))} / US$ 1,00`
  ]);
  const res = parametros.resgate;
  const linhas = [
    ['Aviso', parametros.aviso],
    ['Tributo simulado', `${formatarPercentual(decimalParaUnidades(parametros.tributo_simulado_fracao))}`],
    ['Base do tributo', parametros.base_tributo],
    ['Spread (entrada)', `${formatarPercentual(decimalParaUnidades(parametros.spread_fracao))}`],
    ['Tarifa fixa (entrada)', `${formatarUSD(decimalParaUnidades(parametros.tarifa_usd))}`],
    ['Preço da cota', formatarUSD(decimalParaUnidades(parametros.preco_cota_usd))],
    ...linhasCenarios,
    ...(res ? [
      ['Tarifa de resgate', `${formatarUSD(decimalParaUnidades(res.tarifa_resgate_usd))}`],
      ['Spread de resgate', `${formatarPercentual(decimalParaUnidades(res.spread_resgate_fracao))}`],
      ['Tributo de resgate', `${formatarPercentual(decimalParaUnidades(res.tributo_resgate_fracao))}`]
    ] : []),
    ['Precisão', parametros.precisao],
    ['Regra de cotas', parametros.cotas]
  ];
  $('#parameters-table').innerHTML = linhas.map(([chave, valor]) => `<tr><td>${escaparHTML(chave)}</td><td>${escaparHTML(valor)}</td></tr>`).join('');
}

function renderizarValidacao(parametros) {
  const resultados = conferirExemplos(parametros);
  const aprovados = resultados.filter((resultado) => resultado.ok).length;
  const total = resultados.length;
  const detalhes = resultados.map((resultado) => resultado.ok
    ? `Cenário ${resultado.id}: OK`
    : `Cenário ${resultado.id}: falha em ${resultado.falhas.join(', ')}`
  ).join(' · ');
  const caixa = $('#example-validation');
  caixa.innerHTML = `<span class="validation-mark">${aprovados === total ? '✓' : '!'}</span><span><strong>${aprovados}/${total} cenários conferidos.</strong> ${escaparHTML(detalhes)}</span>`;
}

const casosKYC = {
  K01: {
    itens: [
      { nome: 'Ficha cadastral', detalhe: 'Pessoa Alfa · TESTE-001', estado: 'present', rotulo: 'Presente', icone: '✓' },
      { nome: 'Comprovante de endereço', detalhe: 'Pessoa Alfa · Cidade de Teste', estado: 'present', rotulo: 'Presente', icone: '✓' },
      { nome: 'Declaração de origem', detalhe: 'Pessoa Alfa · Declaração fictícia', estado: 'present', rotulo: 'Presente', icone: '✓' }
    ],
    downloads: [
      { href: './documentos/ficha-cadastral.md', titulo: 'Ficha cadastral (Pessoa Alfa)' },
      { href: './documentos/comprovante-endereco.md', titulo: 'Comprovante de endereço (Pessoa Alfa)' },
      { href: './documentos/origem-recursos.md', titulo: 'Origem dos recursos (Pessoa Alfa)' }
    ],
    orientacao: ''
  },
  K02: {
    itens: [
      { nome: 'Ficha cadastral', detalhe: 'Pessoa Alfa · TESTE-001', estado: 'present', rotulo: 'Presente', icone: '✓' },
      { nome: 'Comprovante de endereço', detalhe: 'Documento não apresentado neste caso', estado: 'pending', rotulo: 'Pendente', icone: '!' },
      { nome: 'Declaração de origem', detalhe: 'Pessoa Alfa · Declaração fictícia', estado: 'present', rotulo: 'Presente', icone: '✓' }
    ],
    downloads: [
      { href: './documentos/ficha-cadastral.md', titulo: 'Ficha cadastral (Pessoa Alfa)' },
      { href: './documentos/origem-recursos.md', titulo: 'Origem dos recursos (Pessoa Alfa)' },
      { href: null, titulo: 'Comprovante de endereço (ausente neste caso)' }
    ],
    orientacao: 'Falta o comprovante de endereço. A pendência é apenas documental e não altera o cálculo.'
  },
  K03: {
    itens: [
      { nome: 'Ficha cadastral', detalhe: 'Pessoa Alfa · TESTE-001', estado: 'present', rotulo: 'Presente', icone: '✓' },
      { nome: 'Comprovante de endereço', detalhe: 'Emitido para Pessoa Beta · TESTE-002 (divergente)', estado: 'review', rotulo: 'Revisar', icone: '!' },
      { nome: 'Declaração de origem', detalhe: 'Pessoa Alfa · Declaração fictícia', estado: 'present', rotulo: 'Presente', icone: '✓' }
    ],
    downloads: [
      { href: './documentos/ficha-cadastral.md', titulo: 'Ficha cadastral (Pessoa Alfa)' },
      { href: './documentos/comprovante-endereco-beta.md', titulo: 'Comprovante de endereço (Pessoa Beta · divergente)' },
      { href: './documentos/origem-recursos.md', titulo: 'Origem dos recursos (Pessoa Alfa)' }
    ],
    orientacao: 'O comprovante está no nome de Pessoa Beta, diferente da ficha cadastral de Pessoa Alfa. Caso sinalizado para revisão.'
  }
};

function renderizarKYC(id) {
  const caso = casosKYC[id] ?? casosKYC.K01;
  const t = TEXTOS[E.lang]?.kyc || TEXTOS.pt.kyc;
  $('#kyc-checklist').innerHTML = caso.itens.map((item) => `
    <div class="kyc-item is-${item.estado}">
      <span class="kyc-item-icon">${item.icone}</span>
      <span class="kyc-item-copy"><strong>${escaparHTML(item.nome)}</strong><small>${escaparHTML(item.detalhe)}</small></span>
      <span class="kyc-status is-${item.estado}">${escaparHTML(item.rotulo)}</span>
    </div>`).join('');
  $('#kyc-downloads').innerHTML = caso.downloads.map((doc) => (
    doc.href
      ? `<div class="kyc-doc-row">
          <span class="kyc-doc-name">${escaparHTML(doc.titulo)}</span>
          <div class="kyc-doc-actions">
            <button type="button" class="kyc-preview-btn" data-doc-preview="${doc.href}" data-doc-title="${escaparHTML(doc.titulo)}">${t.previewBtn}</button>
            <a href="${doc.href}" download>${t.downloadBtn} ↓</a>
          </div>
        </div>`
      : `<div class="kyc-download-missing"><span>!</span> ${escaparHTML(doc.titulo)} <small>AUSENTE</small></div>`
  )).join('');
  $('#kyc-guidance').textContent = caso.orientacao;
  $('#kyc-guidance').hidden = !caso.orientacao;
}

/* ---------- Texto da história (só apresentação; todos os valores vêm do motor) ---------- */
const pct = (x) => `${(x * 100).toFixed(2).replace('.', ',')}%`;
const conta = (s, lbl) => `<details><summary>${lbl}</summary><code>${s}</code></details>`;

function passos(r, d) {
  const t = TEXTOS[E.lang]?.steps || TEXTOS.pt.steps;
  const pI = formatarPercentual(r.fracaoTributo), pS = formatarPercentual(r.fracaoSpread);
  const q = formatarQuantidade(r.quantidadeCotas);
  const custoTotal = d.iof.valor + d.spread.valor + d.tarifa.valor;
  const linhas = [
    ['ok', t.s7shares, d.cotas],
    ['', t.s7iof, d.iof],
    ['', t.s7spread, d.spread],
    ['', t.s7fee, d.tarifa],
    ...(d.sobra.valor > 0n ? [['ok', t.s7rem, d.sobra]] : [])
  ].map(([c, nome, x]) => `<div class="row ${c}"><span>${nome}</span><b>${formatarBRL(x.valor)}</b><span class="bar"><i style="width:${Math.max(x.fracao * 100, 0.6)}%"></i></span></div>`).join('');

  return [
    {
      k: t.s1k, h: t.s1h,
      c: `<p><b>${t.s1t}</b>${termo(t.s1t, t.s1td)}: ${pI} = <b>${formatarBRL(r.tributo)}</b>. ${formatarBRL(r.saldoReais)}.</p>${conta(`${formatarBRL(r.aporte)} − ${formatarBRL(r.tributo)} = ${formatarBRL(r.saldoReais)}`, t.seeMath)}`
    },
    {
      k: t.s2k, h: t.s2h,
      c: `<p><b>${formatarCotacao(r.cotacao)}</b> = US$ 1,00 (${t.s2t}${termo(t.s2t, t.s2td)}).</p><p>${t.s2q}</p><div class="seg" role="group" aria-label="Cenários">${E.res.map((x) => `<button type="button" data-cen="${x.id}" aria-pressed="${x.id === r.id}">${x.id}: ${formatarCotacao(x.cotacao)}</button>`).join('')}</div>`
    },
    {
      k: t.s3k, h: t.s3h,
      c: `<p><b>${t.s3t}</b>${termo(t.s3t, t.s3td)}: +${pS} → <b>${formatarCotacao(r.cambioEfetivo)}</b> (${formatarBRL(r.impactoSpreadBRL)}).</p>${conta(`${formatarCotacao(r.cotacao)} + ${formatarCotacao(r.diferencaCotacao)} = ${formatarCotacao(r.cambioEfetivo)}`, t.seeMath)}`
    },
    {
      k: t.s4k, h: t.s4h,
      c: `<p>${formatarBRL(r.saldoReais)} ÷ ${formatarCotacao(r.cambioEfetivo)} = <b>${formatarUSD(r.convertidoUSD)}</b> (${formatarUSD(r.impactoSpreadUSD)} spread).</p>${conta(`${formatarBRL(r.saldoReais)} ÷ ${formatarCotacao(r.cambioEfetivo)} = ${formatarUSD(r.convertidoUSD)}`, t.seeMath)}`
    },
    {
      k: t.s5k, h: t.s5h,
      c: `<p>${t.s5t}${termo(t.s5t, t.s5td)}: <b>${formatarUSD(r.tarifa)}</b> → <b>${formatarUSD(r.liquidoUSD)}</b>.</p>${conta(`${formatarUSD(r.convertidoUSD)} − ${formatarUSD(r.tarifa)} = ${formatarUSD(r.liquidoUSD)}`, t.seeMath)}`
    },
    {
      k: t.s6k, h: t.s6h(q),
      c: `<p><b>${t.s6t}</b>${termo(t.s6t, t.s6td)}: ${formatarUSD(r.precoCota)} → <b>${q}</b> (${residualLegivel(r.residualUSD)}).</p>${conta(`${formatarUSD(r.liquidoUSD)} ÷ ${formatarUSD(r.precoCota)} = ${q}`, t.seeMath)}`
    },
    {
      k: t.s7k, h: t.s7h(formatarBRL(r.aporte)),
      c: `<div class="map">${linhas}</div><p><b>${formatarBRL(custoTotal)}</b> (${pct(d.iof.fracao + d.spread.fracao + d.tarifa.fracao)})${termo(t.s7t, t.s7td)}</p><div class="step-final-actions"><button type="button" class="btn" data-act="recibo">${t.btnReceipt}</button><button type="button" class="btn btn-accent" data-story-mode="redeem">${t.btnRedeem}</button></div>`
    }
  ];
}

/* ---------- Cena 3D CSS fallback ---------- */
const mk = (c, cls = '') => Object.assign(document.createElement('div'), { className: c + ' ' + cls });
const caixa = (cls) => { const e = mk('box', cls); e.innerHTML = '<i class="f"></i><i class="b"></i><i class="r"></i><i class="l"></i><i class="t"></i>'; return e; };
const cena = { ghost: caixa('ghost'), flip: mk('flip'), brl: caixa('brl'), usd: caixa('usd'), plates: [0, 1, 2].map(() => caixa('plate')), coins: mk('coins') };
cena.flip.append(cena.brl, cena.usd);
$('#scene').append(cena.ghost, cena.flip, ...cena.plates, cena.coins);
let K = null, altura = 300;
const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

function montarCena(r, d) {
  const h = TEXTOS[E.lang]?.hud || TEXTOS.pt.hud;
  const shareUnit = TEXTOS[E.lang]?.compare?.sharesUnit || 'cotas';
  const hI = 1 - d.iof.fracao, hC = hI - d.spread.fracao, hF = hC - d.tarifa.fracao;
  const cum = (...n) => formatarBRL(n.reduce((a, b) => a + b, 0n));
  const q = Number(r.quantidadeCotas);
  let u = 1; while (Math.ceil(q / u) > 240) u *= String(u)[0] === '2' ? 2.5 : 2;
  const n = Math.ceil(q / u);
  cena.coins.innerHTML = '<i></i>'.repeat(n);
  cena.coins.style.height = `${Math.ceil(n / 16) * 21}px`;
  cena.coins.style.top = `${-Math.ceil(n / 16) * 10.5}px`;
  cena.coinEls = [...cena.coins.children]; cena.n = n;
  const iof = d.iof.valor, sp = d.spread.valor, ta = d.tarifa.valor;
  K = {
    hf: [1, hI, hI, hI, hC, hF, hF, hF], hR: d.sobra.fracao,
    iof: [0, 1, 1, 1, 1, 1, 1, 1], spr: [0, 0, 0, 0, 1, 1, 1, 1], fee: [0, 0, 0, 0, 0, 1, 1, 1],
    th: [0, 0, 0, 0, 180, 180, 180, 180], cf: [0, 0, 0, 0, 0, 0, 1, 1], ry: [-34, -28, -22, -22, -34, -34, -18, -18],
    esp: [d.iof.fracao, d.spread.fracao, d.tarifa.fracao],
    hud: [
      [h.yourMoney, formatarBRL(r.aporte)],
      [h.afterTax, formatarBRL(r.saldoReais)],
      [h.usdPrice, formatarCotacao(r.cotacao)],
      [h.effectiveRate, formatarCotacao(r.cambioEfetivo)],
      [h.inUsd, formatarUSD(r.convertidoUSD)],
      [h.afterFee, formatarUSD(r.liquidoUSD)],
      [h.youGet, `${formatarQuantidade(r.quantidadeCotas)} ${shareUnit}`],
      [h.youGet, `${formatarQuantidade(r.quantidadeCotas)} ${shareUnit}`]
    ],
    custo: ['', cum(iof), cum(iof), cum(iof), cum(iof, sp), cum(iof, sp, ta), cum(iof, sp, ta), cum(iof, sp, ta)],
    n,
    legenda: u > 1 ? `${h.oneCoin} = ${formatarQuantidade(BigInt(Math.round(u)))} ${shareUnit}` : ''
  };
}

let hudIdx = -1;
function desenhar(t) {
  if (!K) return;
  const N = 7; t = Math.min(Math.max(t, 0), N);
  const i = Math.min(Math.floor(t), N - 1), f = t - i;
  const g = (a) => a[i] + (a[i + 1] - a[i]) * f;
  if (tres) tres.desenhar(i, f, K); else {
    const mobile = innerWidth <= 800, H = altura, cf = g(K.cf), th = g(K.th);
    const hp = (g(K.hf) * (1 - cf) + K.hR * cf) * H;
    const px = (v) => `${Math.max(v, 0)}px`;
    $('#scene').style.transform = `scale(${mobile ? .62 : 1}) rotateX(-24deg) rotateY(${g(K.ry)}deg)`;
    cena.ghost.style.setProperty('--h', px(H));
    for (const b of [cena.brl, cena.usd]) b.style.setProperty('--h', px(hp));
    cena.brl.style.display = th < 90 ? '' : 'none'; cena.usd.style.display = th < 90 ? 'none' : '';
    const esconderPilha = hp < 0.5 || (cf > 0.9 && K.hR <= 0.004);
    cena.brl.style.opacity = cena.usd.style.opacity = esconderPilha ? 0 : 1;
    cena.flip.style.transform = `translateY(${-Math.sin(th / 180 * Math.PI) * 50}px) rotateY(${th}deg)`;
    let base = 0;
    [K.iof, K.spr, K.fee].forEach((a, k) => {
      const e = g(a), esp = Math.max(K.esp[k] * H, 2), p = cena.plates[k];
      p.style.setProperty('--h', px(esp)); p.style.opacity = e > 0 ? 1 : 0;
      const y = -(hp * (1 - e) + base * e) - Math.sin(Math.PI * e) * 80;
      p.style.transform = `translate3d(${e * (mobile ? 250 : 270)}px, ${y}px, 0)`;
      base += esp;
    });
    const v = cf * cena.n;
    cena.coinEls.forEach((c, k) => { const p = Math.min(1, Math.max(0, v - k)); c.style.opacity = p; c.style.transform = `translateZ(${(1 - p) * 90}px)`; });
  }
  const hIdx = Math.round(t);
  if (hIdx !== hudIdx) {
    hudIdx = hIdx;
    const hudT = TEXTOS[E.lang]?.hud || TEXTOS.pt.hud;
    $('#hud-l').textContent = K.hud[hIdx][0]; $('#hud-v').textContent = K.hud[hIdx][1];
    $('#hud-c').textContent = K.custo[hIdx] ? `${hudT.costsSoFar}: ${K.custo[hIdx]} (${hudT.inBrl})` : '';
    if (hIdx >= 6 && K.legenda) $('#hud-c').textContent += ` · ${K.legenda}`;
    $$('.step').forEach((s, k) => s.classList.toggle('on', k === hIdx));
  }
}

/* ---------- Rolagem → progresso ---------- */
let anc = [], alvo = 0, atual = 0;
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const foco = () => innerHeight * (innerWidth <= 800 ? .72 : .5);
function medir() {
  altura = Math.min(innerHeight * (innerWidth <= 800 ? .3 : .4), 340);
  anc = $$('.step').map((s) => { const b = s.getBoundingClientRect(); return b.top + scrollY + b.height / 2; });
  ler();
}
function ler() {
  if (anc.length < 2) return;
  const y = scrollY + foco();
  let i = 0; while (i < anc.length - 2 && y > anc[i + 1]) i++;
  alvo = i + suave(((y - anc[i]) / (anc[i + 1] - anc[i]) - .2) / .6);
  alvo = Math.min(Math.max(alvo, 0), anc.length - 1);
  $('#scroll-bar').style.width = `${(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * 100}%`;
}
function quadro() {
  atual = reduzido ? alvo : atual + (alvo - atual) * .14;
  if (Math.abs(alvo - atual) < .001) atual = alvo;
  if (emTela && E.modo === 'invest') desenhar(atual);
  if (!window.gsap) requestAnimationFrame(quadro);
}

/* ---------- Estado e telas ---------- */
function renderComparacao() {
  const t = TEXTOS[E.lang]?.compare || TEXTOS.pt.compare;
  renderizarGraficoCenarios($('#comparison-chart'), E.res, E.cen, (id) => {
    E.cen = id;
    render();
  }, E.lang);

  $('#comparison-cards').innerHTML = E.res.map((x) => `
    <div class="col${x.id === E.cen ? ' is-on' : ''}">
      <p class="kicker">${x.id} · ${formatarCotacao(x.cotacao)}</p>
      <strong>${formatarQuantidade(x.quantidadeCotas)}<small> ${t.sharesUnit}</small></strong>
      <p>${t.effective} ${formatarCotacao(x.cambioEfetivo)} · ${t.converted} ${formatarUSD(x.convertidoUSD)} · ${t.fee} ${formatarUSD(x.tarifa)} · ${t.rem} ${residualLegivel(x.residualUSD)}</p>
      <button type="button" class="btn" data-cen="${x.id}" data-volta>${x.id === E.cen ? t.following : t.follow}</button>
    </div>`).join('');

  if (E.res.length >= 2) {
    const ord = [...E.res].sort((a, b) => (b.quantidadeCotas > a.quantidadeCotas ? 1 : b.quantidadeCotas < a.quantidadeCotas ? -1 : 0));
    const maior = ord[0], menor = ord[ord.length - 1];
    const dif = maior.quantidadeCotas - menor.quantidadeCotas;
    $('#comparison-insight').textContent = dif > 0n
      ? (E.lang === 'en'
        ? `Same deposit, same fees: Scenario ${maior.id} (${formatarCotacao(maior.cotacao)}) yields ${formatarQuantidade(dif)} more units than Scenario ${menor.id} (${formatarCotacao(menor.cotacao)}).`
        : E.lang === 'es'
          ? `Mismo aporte, mismos costos: el Escenario ${maior.id} (${formatarCotacao(maior.cotacao)}) rinde ${formatarQuantidade(dif)} cuotas más que el ${menor.id} (${formatarCotacao(menor.cotacao)}).`
          : `Mesmo aporte, mesmos custos: o Cenário ${maior.id} (${formatarCotacao(maior.cotacao)}) rende ${formatarQuantidade(dif)} cotas a mais que o Cenário ${menor.id} (${formatarCotacao(menor.cotacao)}).`)
      : '';
  }
}

function limparSimulacaoInvalida() {
  const t = TEXTOS[E.lang] || TEXTOS.pt;
  E.res = []; E.r = null; K = null; hudIdx = -1;
  $('#recibo').hidden = true;
  $('#receipt-lines').innerHTML = '';
  $('#comparison-chart').innerHTML = '';
  $('#comparison-cards').innerHTML = `<p class="empty-state-msg">${t.compare.empty}</p>`;
  $('#comparison-insight').textContent = '';
  $('#dynamic-steps').innerHTML = `
    <section class="step on" data-i="1">
      <p class="kicker">${t.invalidState.kicker}</p>
      <h2>${t.invalidState.title}</h2>
      <p>${t.invalidState.body}</p>
    </section>`;
  $('#hud-l').textContent = t.invalidState.hud;
  $('#hud-v').textContent = '—';
  $('#hud-c').textContent = '';
  tres?.limpar();
  cena.brl.style.opacity = cena.usd.style.opacity = 0;
  cena.plates.forEach((p) => { p.style.opacity = 0; });
  cena.coins.innerHTML = '';
  medir();
  window.ScrollTrigger?.refresh();
  simulador?.limpar();
  resgate?.limpar();
}

function render() {
  const r = E.res.find((x) => x.id === E.cen) ?? E.res[0];
  E.r = r; E.cen = r.id;
  const d = distribuirAporte(r);
  $('#dynamic-steps').innerHTML = passos(r, d).map((p, k) => `<section class="step" data-i="${k + 1}"><p class="kicker">${p.k}</p><h2>${p.h}</h2>${p.c}</section>`).join('');
  montarCena(r, d);
  tres?.montar(K, K.n);
  if (E.reciboModo !== 'redeem') renderizarRecibo(r, E.p, E.lang);
  renderComparacao();
  hudIdx = -1; medir(); atual = alvo; desenhar(atual);
  window.ScrollTrigger?.refresh();
  simulador?.sincronizar(r, E.p);
  resgate?.sincronizar(true);
}

function atualizar() {
  try {
    const aporte = lerAporte($('#aporte').value);
    E.res = calcularTodosCenarios(aporte, E.p);
    $('#aporte-error').hidden = true;
    render();
  } catch (erro) {
    $('#aporte-error').textContent = erro.message;
    $('#aporte-error').hidden = false;
    limparSimulacaoInvalida();
  }
}

function irPara(sel, bloco = 'center') { document.querySelector(sel)?.scrollIntoView({ behavior: reduzido ? 'auto' : 'smooth', block: bloco }); }
function fecharTermos() { $$('.term-wrap.is-open').forEach((x) => { x.classList.remove('is-open'); x.querySelector('.help-tip')?.setAttribute('aria-expanded', 'false'); }); }

function configurarEventos() {
  let espera;
  $('#aporte').addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(atualizar, 280); });
  $('#investment-form').addEventListener('submit', (e) => { e.preventDefault(); atualizar(); irPara('[data-i="1"]'); });
  addEventListener('scroll', ler, { passive: true });
  addEventListener('resize', medir);

  document.addEventListener('click', async (e) => {
    const ajuda = e.target.closest('.help-tip');
    $$('.term-wrap.is-open').forEach((x) => { if (!ajuda || !x.contains(ajuda)) { x.classList.remove('is-open'); x.querySelector('.help-tip')?.setAttribute('aria-expanded', 'false'); } });
    if (ajuda) { const w = ajuda.closest('.term-wrap'); ajuda.setAttribute('aria-expanded', String(w.classList.toggle('is-open'))); }

    const cen = e.target.closest('[data-cen]');
    if (cen) { E.cen = cen.dataset.cen; render(); if (cen.hasAttribute('data-volta')) irPara('[data-i="2"]'); }

    if (e.target.closest('[data-act="recibo"]')) {
      E.reciboModo = 'invest';
      renderizarRecibo(E.r, E.p, E.lang);
      $('#recibo').hidden = false;
      irPara('#recibo', 'start');
    }

    if (e.target.closest('[data-act="redemption-receipt"]')) {
      const resultadoResgate = resgate?.obterResultado();
      if (resultadoResgate && E.p) {
        E.reciboModo = 'redeem';
        renderizarReciboResgate(resultadoResgate, E.p, E.lang);
        $('#recibo').hidden = false;
        irPara('#recibo', 'start');
      }
    }

    const modeBtn = e.target.closest('[data-story-mode]');
    if (modeBtn) {
      definirModoHistoria(modeBtn.dataset.storyMode, true);
    }

    const langBtn = e.target.closest('[data-lang]');
    if (langBtn) {
      aplicarIdiomaInterface(langBtn.dataset.lang);
    }

    const previewBtn = e.target.closest('[data-doc-preview]');
    if (previewBtn) {
      const box = $('#kyc-preview-box');
      $('#kyc-preview-title').textContent = previewBtn.dataset.docTitle;
      try {
        const resp = await fetch(previewBtn.dataset.docPreview);
        $('#kyc-preview-content').textContent = resp.ok ? await resp.text() : 'Erro ao carregar documento.';
      } catch {
        $('#kyc-preview-content').textContent = 'Erro ao carregar documento.';
      }
      box.hidden = false;
    }
  });

  $('#nav-resgate')?.addEventListener('click', (e) => {
    e.preventDefault();
    definirModoHistoria('redeem', true);
  });
  $('#theme-toggle')?.addEventListener('click', () => aplicarTema(!E.temaEscuro));
  $('#kyc-preview-close')?.addEventListener('click', () => { $('#kyc-preview-box').hidden = true; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharTermos(); });
  $('#hide-receipt').addEventListener('click', () => {
    $('#recibo').hidden = true;
    if (E.reciboModo === 'redeem') irPara('#redemption-steps [data-redemption-step]:last-child', 'center');
    else irPara('[data-i="7"]', 'center');
  });
  $('#print-receipt').addEventListener('click', () => window.print());
  $('#share-receipt')?.addEventListener('click', () => {
    if (E.reciboModo === 'redeem') compartilharResgate(resgate?.obterResultado(), E.r, E.p, $('#share-feedback'), E.lang);
    else compartilharSimulacao(E.r, E.p, $('#share-feedback'), E.lang);
  });
  $('#export-receipt-png')?.addEventListener('click', () => {
    if (E.reciboModo === 'redeem') exportarReciboPNGResgate(resgate?.obterResultado(), E.p, $('#share-feedback'), E.lang);
    else exportarReciboPNG(E.r, E.p, $('#share-feedback'), E.lang);
  });
  $('#kyc-case').addEventListener('change', (e) => { $('#kyc-preview-box').hidden = true; renderizarKYC(e.target.value); });
}

async function iniciar() {
  const temaSalvo = localStorage.getItem('trail-theme');
  E.temaEscuro = temaSalvo !== 'light';

  configurarEventos();
  configurarEventosLina(() => (TEXTOS[E.lang]?.speechLang || 'pt-BR'));
  simulador = criarSimuladorEAlerta(() => E, () => E.lang);
  resgate = criarJornadaResgate(() => E, () => E.lang);
  chatbox = criarChatBox(() => E, () => E.lang);

  new IntersectionObserver(([e]) => { emTela = e.isIntersecting; }).observe($('#story-experience'));
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger); gsap.ticker.add(quadro);
    ScrollTrigger.create({ trigger: '#story', start: 'top top', end: 'bottom bottom', onUpdate: ler, onRefresh: medir });
  } else requestAnimationFrame(quadro);

  try { tres = (await import('./cena3d.js')).criar($('.stage')); if (tres) document.body.classList.add('tres'); } catch { tres = null; }

  aplicarIdiomaInterface(E.lang);
  aplicarTema(E.temaEscuro);

  try {
    const resposta = await fetch('./data/parametros.json', { cache: 'no-store' });
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    E.p = await resposta.json();
    const compartilhado = lerSimulacaoDaURL(E.p);
    if (compartilhado?.lang) aplicarIdiomaInterface(compartilhado.lang);
    $('#aporte').value = compartilhado?.aporteTexto ?? formatarInput(decimalParaUnidades(E.p.aporte_brl));
    if (compartilhado?.cenarioId) E.cen = compartilhado.cenarioId;
    renderizarParametros(E.p); renderizarValidacao(E.p); atualizar();

    if (compartilhado?.abrirReciboResgate && E.r) {
      if (compartilhado.cotacaoResgateTexto) $('#redemption-cotacao').value = compartilhado.cotacaoResgateTexto.replace('.', ',');
      resgate?.sincronizar(false);
      definirModoHistoria('redeem', false);
      const resultadoResgate = resgate?.obterResultado();
      if (resultadoResgate) {
        E.reciboModo = 'redeem';
        renderizarReciboResgate(resultadoResgate, E.p, E.lang);
        $('#recibo').hidden = false;
        setTimeout(() => irPara('#recibo', 'start'), 150);
      }
    } else if (compartilhado?.abrirRecibo && E.r) {
      E.reciboModo = 'invest';
      renderizarRecibo(E.r, E.p, E.lang);
      $('#recibo').hidden = false;
      setTimeout(() => irPara('#recibo', 'start'), 150);
    }
    if (compartilhado?.aviso) {
      $('#aporte-error').textContent = compartilhado.aviso;
      $('#aporte-error').hidden = false;
    }
  } catch (erro) {
    $('#aporte-error').textContent = `${erro.message} Abra o projeto por um servidor local.`;
    $('#aporte-error').hidden = false;
  }
}

function formatarInput(u) {
  const c = u / (10n ** 10n);
  return `${(c / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${(c % 100n).toString().padStart(2, '0')}`;
}
iniciar();
