import {
  lerDecimalFlexivel,
  calcularPersonalizado,
  calcularCustosEmBRL,
  formatarBRL,
  formatarUSD,
  formatarCotacao,
  formatarPercentual,
  formatarQuantidade,
  residualLegivel
} from './calculadora.js';
import { criarGraficoSimulador } from './graficos.js';
import { TEXTOS } from './i18n.js';

const ESCALA_PCT = 100n;

function unidadesParaInput(unidades, divisor = 1n) {
  const valor = Number(unidades) / (1e12 * Number(divisor));
  return valor.toFixed(2).replace('.', ',');
}

function formatarDiferencaCotas(customCotas, baseCotas) {
  const dif = customCotas - baseCotas;
  if (dif === 0n) return 'Mesma quantidade de cotas do cenário original';
  const sinal = dif > 0n ? '+' : '−';
  const abs = dif > 0n ? dif : -dif;
  return `${sinal}${formatarQuantidade(abs)} cota${abs === 1n ? '' : 's'} em relação ao cenário original`;
}

function formatarDiferencaMonetaria(atual, base, formatador) {
  const dif = atual - base;
  if (dif === 0n) return 'Sem diferença';
  const sinal = dif > 0n ? '+' : '−';
  const abs = dif > 0n ? dif : -dif;
  return `${sinal}${formatador(abs)}`;
}

export function criarSimuladorEAlerta(obterEstado, obterIdioma = () => 'pt') {
  const formCustom = document.querySelector('#custom-simulator-form');
  const inCotacao = document.querySelector('#custom-cotacao');
  const inSpread = document.querySelector('#custom-spread');
  const inTarifa = document.querySelector('#custom-tarifa');
  const inCota = document.querySelector('#custom-cota');
  const erroCustom = document.querySelector('#custom-error');
  const resultadoCustomEl = document.querySelector('#custom-results');
  const graficoEl = document.querySelector('#custom-interactive-chart');
  const btnReset = document.querySelector('#custom-reset');

  const inLimite = document.querySelector('#cost-limit-input');
  const erroLimite = document.querySelector('#cost-limit-error');
  const resultadoAlertaEl = document.querySelector('#cost-alert-result');

  const grafico = criarGraficoSimulador(graficoEl, (eixo, valor) => {
    if (eixo === 'cotacao') inCotacao.value = valor.toFixed(2).replace('.', ',');
    if (eixo === 'spread') inSpread.value = valor.toFixed(2).replace('.', ',');
    atualizarSimulador();
  });

  function preencherComCenario(r, p) {
    if (!r || !p) return;
    inCotacao.value = unidadesParaInput(r.cotacao);
    inSpread.value = (Number(r.fracaoSpread) / 1e10).toFixed(2).replace('.', ',');
    inTarifa.value = unidadesParaInput(r.tarifa);
    inCota.value = unidadesParaInput(r.precoCota);
  }

  function atualizarSimulador() {
    const { r, p } = obterEstado();
    if (!r || !p) {
      erroCustom.hidden = true;
      resultadoCustomEl.innerHTML = '<p class="empty-state-msg">Informe um aporte válido no início para explorar cenários personalizados.</p>';
      return;
    }

    try {
      const cotacaoU = lerDecimalFlexivel(inCotacao.value, 'Cotação do dólar');
      const spreadPctU = lerDecimalFlexivel(inSpread.value, 'Spread (%)', { permitirZero: true });
      const tarifaU = lerDecimalFlexivel(inTarifa.value, 'Tarifa fixa', { permitirZero: true });
      const cotaU = lerDecimalFlexivel(inCota.value, 'Preço por cota');

      // Converte unidades BigInt de volta para strings decimais exatas sem mutar parametros.json
      const paraTexto = (u) => {
        const sinal = u < 0n ? '-' : '';
        const abs = u < 0n ? -u : u;
        const int = abs / 1000000000000n;
        const frac = (abs % 1000000000000n).toString().padStart(12, '0');
        return `${sinal}${int}.${frac}`;
      };

      const spreadFracaoU = spreadPctU / ESCALA_PCT;
      const custom = {
        cotacao_brl_por_usd: paraTexto(cotacaoU),
        spread_fracao: paraTexto(spreadFracaoU),
        tarifa_usd: paraTexto(tarifaU),
        preco_cota_usd: paraTexto(cotaU)
      };

      const resCustom = calcularPersonalizado(r.aporte, p, custom);
      const custosCustom = calcularCustosEmBRL(resCustom);
      const custosBase = calcularCustosEmBRL(r);
      const lang = obterIdioma();

      grafico.atualizar({
        cotacao: Number(cotacaoU) / 1e12,
        spreadPct: Number(spreadPctU) / 1e12,
        cotasCustom: Number(resCustom.quantidadeCotas),
        cotasBase: Number(r.quantidadeCotas),
        lang
      });

      const labels = {
        pt: {
          cotas: 'Cotas simuladas',
          conv: `Convertido (câmbio efetivo ${formatarCotacao(resCustom.cambioEfetivo)})`,
          custos: 'Custos totais estimados',
          res: 'Saldo residual',
          vs: `vs. Cenário ${r.id}`,
        },
        en: {
          cotas: 'Simulated units',
          conv: `Converted (effective rate ${formatarCotacao(resCustom.cambioEfetivo)})`,
          custos: 'Estimated total costs',
          res: 'Residual balance',
          vs: `vs. Scenario ${r.id}`,
        },
        es: {
          cotas: 'Cuotas simuladas',
          conv: `Convertido (cambio efectivo ${formatarCotacao(resCustom.cambioEfetivo)})`,
          custos: 'Costos totales estimados',
          res: 'Saldo residual',
          vs: `vs. Escenario ${r.id}`,
        }
      }[lang] || {};

      erroCustom.hidden = true;
      resultadoCustomEl.innerHTML = `
        <div class="custom-kpis">
          <div class="custom-kpi">
            <small>${labels.cotas}</small>
            <strong>${formatarQuantidade(resCustom.quantidadeCotas)}</strong>
            <span>${formatarDiferencaCotas(resCustom.quantidadeCotas, r.quantidadeCotas)}</span>
          </div>
          <div class="custom-kpi">
            <small>${labels.conv}</small>
            <strong>${formatarUSD(resCustom.convertidoUSD)}</strong>
            <span>${formatarDiferencaMonetaria(resCustom.convertidoUSD, r.convertidoUSD, formatarUSD)} ${labels.vs}</span>
          </div>
          <div class="custom-kpi">
            <small>${labels.custos}</small>
            <strong>${formatarBRL(custosCustom.total)}</strong>
            <span>${formatarDiferencaMonetaria(custosCustom.total, custosBase.total, formatarBRL)} ${labels.vs}</span>
          </div>
          <div class="custom-kpi">
            <small>${labels.res}</small>
            <strong>${residualLegivel(resCustom.residualUSD)}</strong>
            <span>${TEXTOS[lang]?.compare?.fee || 'Tarifa'} ${formatarUSD(resCustom.tarifa)} · Spread ${formatarPercentual(resCustom.fracaoSpread)} (${formatarBRL(resCustom.impactoSpreadBRL)})</span>
          </div>
        </div>
`;
    } catch (erro) {
      erroCustom.textContent = erro.message;
      erroCustom.hidden = false;
      resultadoCustomEl.innerHTML = '<p class="empty-state-msg">Ajuste os campos acima para visualizar a comparação personalizada.</p>';
    }
  }

  function atualizarAlertaCusto() {
    const { r } = obterEstado();
    if (!r) {
      erroLimite.hidden = true;
      resultadoAlertaEl.innerHTML = '<p class="empty-state-msg">Informe um aporte válido no início para comparar os custos com seu limite.</p>';
      return;
    }

    try {
      const limiteU = lerDecimalFlexivel(inLimite.value, 'Limite máximo de custo', { permitirZero: true, maximoCasas: 2 });
      const custos = calcularCustosEmBRL(r);
      const excedeu = custos.total > limiteU;
      const diferenca = excedeu ? custos.total - limiteU : limiteU - custos.total;

      erroLimite.hidden = true;
      resultadoAlertaEl.innerHTML = `
        <div class="alert-status ${excedeu ? 'is-exceeded' : 'is-ok'}" role="status" aria-live="polite">
          <div class="alert-status-head">
            <strong>${excedeu
              ? `Limite excedido em ${formatarBRL(diferenca)}`
              : `Dentro do limite (folga de ${formatarBRL(diferenca)})`}</strong>
            <span class="alert-badge">${excedeu ? 'Acima do limite' : 'Dentro do limite'}</span>
          </div>
          <div class="alert-metrics">
            <div><small>Limite definido</small><b>${formatarBRL(limiteU)}</b></div>
            <div><small>Custo total estimado (Cenário ${r.id})</small><b>${formatarBRL(custos.total)}</b></div>
            <div><small>Diferença</small><b>${excedeu ? `+ ${formatarBRL(diferenca)}` : `− ${formatarBRL(diferenca)}`}</b></div>
          </div>
          <div class="alert-contributors">
            <small>Principais componentes do custo (em reais de referência):</small>
            <ul>
              ${custos.itens.map((item) => `<li><span>${item.nome}</span><b>${formatarBRL(item.valor)}</b></li>`).join('')}
            </ul>
          </div>
        </div>`;
    } catch (erro) {
      erroLimite.textContent = erro.message;
      erroLimite.hidden = false;
      resultadoAlertaEl.innerHTML = '';
    }
  }

  if (formCustom) {
    [inCotacao, inSpread, inTarifa, inCota].forEach((input) => {
      input.addEventListener('input', atualizarSimulador);
    });
    btnReset?.addEventListener('click', () => {
      const { r, p } = obterEstado();
      preencherComCenario(r, p);
      atualizarSimulador();
    });
  }

  if (inLimite) {
    inLimite.addEventListener('input', atualizarAlertaCusto);
  }

  return {
    sincronizar(r, p) {
      preencherComCenario(r, p);
      atualizarSimulador();
      atualizarAlertaCusto();
    },
    limpar() {
      atualizarSimulador();
      atualizarAlertaCusto();
    }
  };
}
