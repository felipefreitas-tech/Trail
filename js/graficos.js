import { formatarCotacao, formatarQuantidade, formatarUSD } from './calculadora.js';
import { TEXTOS } from './i18n.js';

/** Gráfico interativo comparando os cenários A, B e C. */
export function renderizarGraficoCenarios(container, resultados, cenarioAtivo, aoSelecionar, lang = 'pt') {
  if (!container) return;
  if (!resultados || !resultados.length) {
    container.innerHTML = '';
    return;
  }
  const t = TEXTOS[lang]?.compare || TEXTOS.pt.compare;
  const maxCotas = Math.max(...resultados.map((r) => Number(r.quantidadeCotas)), 1);

  container.innerHTML = `
    <div class="chart-card">
      <div class="chart-head">
        <strong>${t.chartTitle}</strong>
        <span>${t.chartHint}</span>
      </div>
      <div class="scenario-bars" role="list">
        ${resultados.map((r) => {
          const pct = Math.max(12, Math.round((Number(r.quantidadeCotas) / maxCotas) * 100));
          const ativo = r.id === cenarioAtivo;
          return `
            <button type="button" class="scenario-bar-btn ${ativo ? 'is-active' : ''}" data-chart-cen="${r.id}" aria-pressed="${ativo}">
              <span class="sb-meta">
                <strong>${r.id} · ${formatarCotacao(r.cotacao)}</strong>
                <small>${t.effective}: ${formatarCotacao(r.cambioEfetivo)} · ${formatarUSD(r.convertidoUSD)}</small>
              </span>
              <span class="sb-track">
                <span class="sb-fill" style="width:${pct}%"></span>
              </span>
              <span class="sb-val">${formatarQuantidade(r.quantidadeCotas)} <small>${t.sharesUnit}</small></span>
            </button>`;
        }).join('')}
      </div>
    </div>`;

  container.querySelectorAll('[data-chart-cen]').forEach((btn) => {
    btn.addEventListener('click', () => aoSelecionar(btn.dataset.chartCen));
  });
}

/** Gráfico interativo sincronizado com o simulador personalizado (arraste ou clique). */
export function criarGraficoSimulador(container, aoAlterar) {
  if (!container) return { atualizar() {} };

  let estadoAtual = { cotacao: 5, spreadPct: 2, cotasCustom: 0, cotasBase: 0, lang: 'pt' };
  let montado = false;
  const minCot = 3.5, maxCot = 7.5, minSpr = 0, maxSpr = 8;

  function montar() {
    const t = TEXTOS[estadoAtual.lang]?.explorer || TEXTOS.pt.explorer;
    container.innerHTML = `
      <div class="sim-chart-box">
        <div class="chart-head"><strong>${t.chartTitle}</strong><span>${t.chartSub}</span></div>
        <div class="sim-sliders">
          <div class="sim-slider-row">
            <div class="sim-slider-label"><span>${t.cotacao}</span><b data-value="cotacao"></b></div>
            <input class="sim-range" type="range" min="${minCot}" max="${maxCot}" step="0.01" aria-label="${t.cotacao}" data-sim-axis="cotacao">
          </div>
          <div class="sim-slider-row">
            <div class="sim-slider-label"><span>${t.spread}</span><b data-value="spread"></b></div>
            <input class="sim-range is-red" type="range" min="${minSpr}" max="${maxSpr}" step="0.01" aria-label="${t.spread}" data-sim-axis="spread">
          </div>
        </div>
        <div class="sim-compare-bars">
          <div class="sim-cbar"><span>Base</span><div class="sim-cbar-track"><i data-bar="base"></i></div><b data-count="base"></b></div>
          <div class="sim-cbar is-custom"><span>Custom</span><div class="sim-cbar-track"><i data-bar="custom"></i></div><b data-count="custom"></b></div>
        </div>
      </div>`;
    container.querySelectorAll('.sim-range').forEach((input) => {
      input.addEventListener('input', () => aoAlterar(input.dataset.simAxis, Number(input.value)));
    });
    montado = true;
  }

  function render() {
    if (!montado) montar();
    const { cotacao, spreadPct, cotasCustom, cotasBase } = estadoAtual;
    const maxCotas = Math.max(cotasCustom, cotasBase, 1);
    const pc = (v, max, min = 0) => Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));
    const cot = container.querySelector('[data-sim-axis="cotacao"]');
    const spr = container.querySelector('[data-sim-axis="spread"]');
    cot.value = cotacao; spr.value = spreadPct;
    cot.style.setProperty('--range-progress', `${pc(cotacao,maxCot,minCot)}%`);
    spr.style.setProperty('--range-progress', `${pc(spreadPct,maxSpr)}%`);
    container.querySelector('[data-value="cotacao"]').textContent = `R$ ${cotacao.toFixed(2).replace('.', ',')}`;
    container.querySelector('[data-value="spread"]').textContent = `${spreadPct.toFixed(2).replace('.', ',')}%`;
    container.querySelector('[data-bar="base"]').style.width = `${pc(cotasBase,maxCotas)}%`;
    container.querySelector('[data-bar="custom"]').style.width = `${pc(cotasCustom,maxCotas)}%`;
    container.querySelector('[data-count="base"]').textContent = cotasBase;
    container.querySelector('[data-count="custom"]').textContent = cotasCustom;
  }

  return {
    atualizar(novoEstado) {
      estadoAtual = { ...estadoAtual, ...novoEstado };
      render();
    }
  };
}
