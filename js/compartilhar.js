import {
  lerAporte,
  formatarBRL,
  formatarUSD,
  formatarCotacao,
  formatarPercentual,
  formatarQuantidade,
  residualLegivel
} from './calculadora.js';
import { TEXTOS } from './i18n.js';

function unidadesParaQuery(u) {
  const abs = u < 0n ? -u : u;
  const int = abs / 1000000000000n;
  const cent = (abs / 10000000000n) % 100n;
  return `${int}.${cent.toString().padStart(2, '0')}`;
}

/** Gera link estático com aporte, cenário, versão e recibo=1 (sem dados pessoais ou KYC). */
export function gerarLinkSimulacao(resultado, parametros, lang = 'pt') {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('aporte', unidadesParaQuery(resultado.aporte));
  url.searchParams.set('cenario', resultado.id);
  url.searchParams.set('v', String(parametros.versao || '1.1'));
  url.searchParams.set('recibo', '1');
  if (lang && lang !== 'pt') url.searchParams.set('lang', lang);
  return url.toString();
}

/** Valida parâmetros recebidos via URL antes de calcular. */
export function lerSimulacaoDaURL(parametros) {
  const params = new URLSearchParams(window.location.search);
  const aporteRaw = params.get('aporte');
  const cenarioRaw = params.get('cenario');
  const abrirRecibo = params.get('recibo') === '1';
  const abrirReciboResgate = params.get('resgate') === '1';
  const cotacaoResgateTexto = params.get('cotacaoResgate');
  const langRaw = params.get('lang');
  if (!aporteRaw && !cenarioRaw && !abrirRecibo && !abrirReciboResgate) return null;

  const resultado = {
    aporteTexto: null,
    cenarioId: null,
    abrirRecibo,
    abrirReciboResgate,
    cotacaoResgateTexto: cotacaoResgateTexto || null,
    lang: ['pt', 'en', 'es'].includes(langRaw) ? langRaw : null,
    aviso: null
  };

  if (aporteRaw) {
    try {
      const aporteU = lerAporte(aporteRaw);
      const c = aporteU / 10000000000n;
      resultado.aporteTexto = `${(c / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${(c % 100n).toString().padStart(2, '0')}`;
    } catch {
      resultado.aviso = 'O link compartilhado continha um valor de aporte inválido; usando o padrão.';
    }
  }
  if (cenarioRaw) {
    const existe = parametros.cenarios.some((c) => c.id === cenarioRaw);
    if (existe) resultado.cenarioId = cenarioRaw;
  }
  return resultado;
}

function mostrarConfirmacao(feedbackEl, msg) {
  if (!feedbackEl) return;
  feedbackEl.textContent = msg;
  feedbackEl.hidden = false;
  clearTimeout(feedbackEl._timer);
  feedbackEl._timer = setTimeout(() => { feedbackEl.hidden = true; }, 5000);
}

export async function compartilharSimulacao(resultado, parametros, feedbackEl, lang = 'pt') {
  if (!resultado || !parametros) return;
  const t = TEXTOS[lang]?.receipt || TEXTOS.pt.receipt;
  const link = gerarLinkSimulacao(resultado, parametros, lang);
  const texto = `Trail (${t.stamp}): ${formatarBRL(resultado.aporte)} · ${resultado.id} → ${formatarQuantidade(resultado.quantidadeCotas)} ${TEXTOS[lang]?.compare?.sharesUnit || 'cotas'}.`;

  if (navigator.share) {
    try {
      await navigator.share({ title: 'Trail', text: texto, url: link });
      mostrarConfirmacao(feedbackEl, t.shared);
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }

  try {
    await navigator.clipboard.writeText(link);
    mostrarConfirmacao(feedbackEl, t.copied);
  } catch {
    mostrarConfirmacao(feedbackEl, link);
  }
}

/** Gera uma imagem PNG nítida do recibo em Canvas para download ou compartilhamento. */
export function exportarReciboPNG(resultado, parametros, feedbackEl, lang = 'pt') {
  if (!resultado || !parametros) return;
  const t = TEXTOS[lang]?.receipt || TEXTOS.pt.receipt;
  const w = 960;
  const h = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Fundo creme
  ctx.fillStyle = '#EEE6D9';
  ctx.fillRect(0, 0, w, h);

  // Cartão papel
  ctx.fillStyle = '#fffdf9';
  ctx.strokeStyle = '#dcd4c7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(48, 48, w - 96, h - 96, 24);
  ctx.fill();
  ctx.stroke();

  // Cabeçalho verde escuro
  ctx.fillStyle = '#10362b';
  ctx.beginPath();
  ctx.roundRect(48, 48, w - 96, 150, [24, 24, 0, 0]);
  ctx.fill();

  ctx.fillStyle = '#EEE6D9';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('Trail', 88, 122);
  ctx.fillStyle = '#7fb592';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('$', 142, 92);

  ctx.fillStyle = 'rgba(238,230,217,0.8)';
  ctx.font = '16px sans-serif';
  ctx.fillText(`${t.subBrand} · ${resultado.id} (${formatarCotacao(resultado.cotacao)}/US$)`, 88, 158);

  // Carimbo FICTÍCIO
  ctx.strokeStyle = '#ff8d80';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(w - 370, 96, 282, 38);
  ctx.fillStyle = '#ff8d80';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(t.stamp, w - 229, 120);
  ctx.textAlign = 'left';

  // Destaque de cotas
  ctx.fillStyle = '#10362b';
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText(`${formatarQuantidade(resultado.quantidadeCotas)} ${TEXTOS[lang]?.compare?.sharesUnit || 'cotas'}`, 88, 268);
  ctx.fillStyle = '#69766f';
  ctx.font = '16px sans-serif';
  ctx.fillText(t.title, 88, 298);

  // Linhas do recibo
  const linhas = [
    ['01 · Aporte / Deposit', formatarBRL(resultado.aporte)],
    ['02 · Tributo simulado / Tax', `− ${formatarBRL(resultado.tributo)}`],
    ['03 · Cotação ref. / Ref. rate', `${formatarCotacao(resultado.cotacao)} / US$ 1,00`],
    [`04 · Spread (${formatarPercentual(resultado.fracaoSpread)})`, `${formatarBRL(resultado.impactoSpreadBRL)} (${formatarUSD(resultado.impactoSpreadUSD)})`],
    ['05 · Câmbio efetivo / Effective rate', `${formatarCotacao(resultado.cambioEfetivo)} / US$ 1,00`],
    ['06 · Conversão / Converted', formatarUSD(resultado.convertidoUSD)],
    ['07 · Tarifa fixa / Fixed fee', `− ${formatarUSD(resultado.tarifa)}`],
    ['08 · Preço por cota / Unit price', formatarUSD(resultado.precoCota)],
    ['09 · Saldo residual / Residual', residualLegivel(resultado.residualUSD)]
  ];

  let y = 360;
  linhas.forEach(([label, val], idx) => {
    ctx.strokeStyle = '#eee9e1';
    ctx.beginPath();
    ctx.moveTo(88, y + 26);
    ctx.lineTo(w - 88, y + 26);
    ctx.stroke();

    ctx.fillStyle = idx === 3 ? '#E53828' : '#526159';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(label, 88, y);

    ctx.fillStyle = '#10362b';
    ctx.textAlign = 'right';
    ctx.fillText(val, w - 88, y);
    ctx.textAlign = 'left';
    y += 64;
  });

  // Nota spread e rodapé
  ctx.fillStyle = '#69766f';
  ctx.font = '14px sans-serif';
  ctx.fillText(`* Spread já incluído no câmbio efetivo (${formatarCotacao(resultado.cambioEfetivo)}). Não cobrado uma segunda vez.`, 88, 960);
  ctx.fillText(`${t.footerLeft} · v${parametros.versao}`, 88, 1020);

  const link = document.createElement('a');
  link.download = `trail-recibo-${resultado.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  mostrarConfirmacao(feedbackEl, t.pngDone);
}

/** Compartilha um recibo de resgate com a cotação de saída exata usada na simulação. */
export async function compartilharResgate(resgate, investimento, parametros, feedbackEl, lang = 'pt') {
  if (!resgate || !investimento || !parametros) return;
  const t = TEXTOS[lang]?.receipt || TEXTOS.pt.receipt;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('aporte', unidadesParaQuery(investimento.aporte));
  url.searchParams.set('cenario', investimento.id);
  url.searchParams.set('v', String(parametros.versao || '1.1'));
  url.searchParams.set('recibo', '1');
  url.searchParams.set('resgate', '1');
  url.searchParams.set('cotacaoResgate', unidadesParaQuery(resgate.cotacao));
  if (lang && lang !== 'pt') url.searchParams.set('lang', lang);
  const link = url.toString();
  const qtd = formatarQuantidade(resgate.quantidadeCotas);
  const liquido = formatarBRL(resgate.liquidoFinalBRL);
  const texto = `Trail · ${lang === 'en' ? 'Redemption receipt' : lang === 'es' ? 'Recibo de rescate' : 'Recibo de resgate'}: ${qtd} ${TEXTOS[lang]?.compare?.sharesUnit || 'cotas'} → ${liquido}.`;

  if (navigator.share) {
    try {
      await navigator.share({ title: 'Trail · Resgate', text: texto, url: link });
      mostrarConfirmacao(feedbackEl, t.shared);
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(link);
    mostrarConfirmacao(feedbackEl, t.copied);
  } catch {
    mostrarConfirmacao(feedbackEl, link);
  }
}

/** Exporta o resumo do resgate sem reutilizar, por engano, os dados da jornada de ida. */
export function exportarReciboPNGResgate(resgate, parametros, feedbackEl, lang = 'pt') {
  if (!resgate || !parametros) return;
  const t = TEXTOS[lang]?.receipt || TEXTOS.pt.receipt;
  const w = 960, h = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#EEE6D9'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fffdf9'; ctx.strokeStyle = '#dcd4c7'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(48, 48, w - 96, h - 96, 24); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#10362b'; ctx.beginPath(); ctx.roundRect(48, 48, w - 96, 150, [24, 24, 0, 0]); ctx.fill();
  ctx.fillStyle = '#EEE6D9'; ctx.font = 'bold 40px Georgia, serif'; ctx.fillText('Trail', 88, 112);
  ctx.fillStyle = '#7fb592'; ctx.font = 'bold 20px sans-serif'; ctx.fillText('$', 165, 84);
  ctx.fillStyle = 'rgba(238,230,217,.8)'; ctx.font = '16px sans-serif';
  ctx.fillText(`${lang === 'en' ? 'Redemption receipt' : lang === 'es' ? 'Recibo de rescate' : 'Recibo de resgate'} · ${formatarQuantidade(resgate.quantidadeCotas)} ${TEXTOS[lang]?.compare?.sharesUnit || 'cotas'}`, 88, 158);
  ctx.strokeStyle = '#ff8d80'; ctx.lineWidth = 1.5; ctx.strokeRect(w - 370, 96, 282, 38);
  ctx.fillStyle = '#ff8d80'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(t.stamp, w - 229, 120); ctx.textAlign = 'left';

  ctx.fillStyle = '#69766f'; ctx.font = '16px sans-serif';
  ctx.fillText(lang === 'en' ? 'Net amount received' : lang === 'es' ? 'Monto neto recibido' : 'Valor líquido recebido', 88, 248);
  ctx.fillStyle = '#10362b'; ctx.font = 'bold 42px sans-serif';
  ctx.fillText(formatarBRL(resgate.liquidoFinalBRL), 88, 300);

  const spreadLabel = lang === 'en' ? 'Exit spread' : lang === 'es' ? 'Spread de salida' : 'Spread de saída';
  const taxLabel = lang === 'en' ? 'Simulated tax' : lang === 'es' ? 'Impuesto simulado' : 'Tributo simulado';
  const feeLabel = lang === 'en' ? 'Redemption fee' : lang === 'es' ? 'Tarifa de rescate' : 'Tarifa de resgate';
  const lines = [
    [lang === 'en' ? 'Redeemed units' : lang === 'es' ? 'Cuotas rescatadas' : 'Cotas resgatadas', `${formatarQuantidade(resgate.quantidadeCotas)} · ${formatarUSD(resgate.precoCota)} / unidade`],
    [lang === 'en' ? 'Gross USD' : lang === 'es' ? 'USD bruto' : 'USD bruto', formatarUSD(resgate.valorBrutoUSD)],
    [feeLabel, `− ${formatarUSD(resgate.tarifaResgateUSD)} (${formatarBRL(resgate.tarifaResgateBRL)})`],
    [spreadLabel, `− ${formatarBRL(resgate.impactoSpreadBRL)} · ${formatarCotacao(resgate.cambioEfetivoResgate)}/US$`],
    [taxLabel, `− ${formatarBRL(resgate.tributoResgateBRL)} (${formatarPercentual(resgate.fracaoTributoResgate)})`],
    [lang === 'en' ? 'Total simulated costs' : lang === 'es' ? 'Costos simulados totales' : 'Custos simulados totais', formatarBRL(resgate.custosTotaisBRL)]
  ];
  let y = 390;
  lines.forEach(([label, value], index) => {
    ctx.strokeStyle = '#eee9e1'; ctx.beginPath(); ctx.moveTo(88, y + 28); ctx.lineTo(w - 88, y + 28); ctx.stroke();
    ctx.fillStyle = index === 3 ? '#E53828' : '#526159'; ctx.font = 'bold 18px sans-serif'; ctx.fillText(label, 88, y);
    ctx.fillStyle = '#10362b'; ctx.textAlign = 'right'; ctx.font = 'bold 18px sans-serif'; ctx.fillText(value, w - 88, y); ctx.textAlign = 'left';
    y += 76;
  });
  ctx.fillStyle = '#69766f'; ctx.font = '14px sans-serif';
  ctx.fillText(`${lang === 'en' ? 'Reference rate' : lang === 'es' ? 'Cotización de referencia' : 'Cotação de referência'}: ${formatarCotacao(resgate.cotacao)} / US$ · ${lang === 'en' ? 'Effective rate' : lang === 'es' ? 'Cambio efectivo' : 'Câmbio efetivo'}: ${formatarCotacao(resgate.cambioEfetivoResgate)} / US$`, 88, 940);
  ctx.fillText(`${t.footerLeft} · v${parametros.versao}`, 88, 1010);

  const link = document.createElement('a');
  link.download = 'trail-recibo-resgate.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
  mostrarConfirmacao(feedbackEl, t.pngDone);
}
