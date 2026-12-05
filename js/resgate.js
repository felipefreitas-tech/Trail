import {
  calcularResgate,
  lerDecimalFlexivel,
  formatarBRL,
  formatarUSD,
  formatarCotacao,
  formatarPercentual,
  formatarQuantidade
} from './calculadora.js';
import { criar as criarCena3D } from './cena3d.js';
import { TEXTOS } from './i18n.js';

export function criarJornadaResgate(obterEstado, obterIdioma = () => 'pt') {
  const stageHost = document.querySelector('#redemption-stage');
  const hudLabel = document.querySelector('#redemption-hud-l');
  const hudVal = document.querySelector('#redemption-hud-v');
  const hudCost = document.querySelector('#redemption-hud-c');
  const stepsContainer = document.querySelector('#redemption-steps');
  const navContainer = document.querySelector('#redemption-nav');
  const cotacaoInput = document.querySelector('#redemption-cotacao');
  const erroEl = document.querySelector('#redemption-error');

  let cena3d = null;
  let etapasDados = [];
  let KResgate = null;
  let quadroPendente = false;
  let etapaHud = -1;
  let resultadoAtual = null;

  try {
    if (stageHost) cena3d = criarCena3D(stageHost);
  } catch {
    cena3d = null;
  }

  function montarKResgate(res) {
    const bruto = Number(res.brutoSemSpreadBRL + res.tarifaResgateBRL);
    const frac = (v) => (bruto > 0 ? Number(v) / bruto : 0);
    const fTar = frac(res.tarifaResgateBRL);
    const fSpr = frac(res.impactoSpreadBRL);
    const fTrib = frac(res.tributoResgateBRL);
    const h0 = 1;
    const h1 = Math.max(0.05, h0 - fTar);
    const h2 = Math.max(0.05, h1 - fSpr);
    const h3 = Math.max(0.05, h2 - fTrib);

    const q = Number(res.quantidadeCotas);
    let u = 1;
    while (Math.ceil(q / u) > 240) u *= String(u)[0] === '2' ? 2.5 : 2;
    const n = Math.min(240, Math.max(1, Math.ceil(q / u)));

    return {
      // O resgate começa somente com as cotas. Elas se desfazem enquanto
      // o bloco em USD surge; depois as deduções e a conversão para BRL entram
      // na mesma cena, sem reiniciar ou trocar de slide.
      hf: [0, h0, h1, h2, h3],
      hR: 0,
      iof: [0, 0, 0, 0, 1],
      spr: [0, 0, 0, 1, 1],
      fee: [0, 0, 1, 1, 1],
      th: [180, 180, 180, 0, 0],
      cf: [1, 0, 0, 0, 0],
      esp: [fTrib, fSpr, fTar],
      n
    };
  }

  function termoAjuda(rotulo, explicacao, id) {
    const escapar = (valor) => String(valor).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
    return `<span class="term-wrap redemption-term"><button type="button" class="help-tip" aria-label="${escapar(rotulo)}" aria-expanded="false" aria-describedby="${id}">?</button><span class="tooltip-bubble" role="tooltip" id="${id}">${escapar(explicacao)}</span></span>`;
  }

  function enriquecerTermos(etapas, res, lang) {
    const q = formatarQuantidade(res.quantidadeCotas);
    const unit = formatarUSD(res.precoCota);
    const bruto = formatarUSD(res.valorBrutoUSD);
    const tarifa = formatarUSD(res.tarifaResgateUSD);
    const liqUSD = formatarUSD(res.liquidoUSD);
    const cotRef = formatarCotacao(res.cotacao);
    const pctSpread = formatarPercentual(res.fracaoSpreadResgate);
    const cambio = formatarCotacao(res.cambioEfetivoResgate);
    const pctTributo = formatarPercentual(res.fracaoTributoResgate);
    const tributo = formatarBRL(res.tributoResgateBRL);
    const brutoBRL = formatarBRL(res.brutoBRL);
    const liquido = formatarBRL(res.liquidoFinalBRL);
    const tr = (rotulo, explicacao, n) => termoAjuda(rotulo, explicacao, `redemption-tip-${lang}-${n}`);

    const textos = {
      en: [
        `Think of each investment unit ${tr('unit', 'Each unit is one part of the investment. This simulation uses whole units only, so any leftover amount remains identified as a residual balance.', 'units')} as a small piece of your investment. You have ${q} units, each worth ${unit}. Multiplying the quantity by the unit price gives ${bruto} before any costs.`,
        `Before turning the dollars into reais, the simulation deducts a fixed redemption fee ${tr('fixed redemption fee', 'A fixed, unchanging amount charged for a service. Whether you move R$10 or R$10,000, the fee stays the same.', 'fee')} of ${tarifa}. Because it is fixed, it does not depend on how much you redeem. After this deduction, ${liqUSD} remain.`,
        `Now the remaining ${liqUSD} are exchanged for reais. The exchange rate ${tr('exchange rate', 'The price of one currency in terms of another: how many reais buy 1 US dollar.', 'rate')} tells us how many reais one dollar is worth. The reference rate is ${cotRef}, but the exit spread ${tr('exit spread', 'The difference between the reference rate and the rate actually used when selling dollars for reais. In a redemption, it makes each dollar convert into slightly fewer reais. It is already built into the exchange rate, not charged separately.', 'spread')} (${pctSpread}) lowers the effective rate to ${cambio}. That is why the converted amount is ${brutoBRL}; the spread is already included in the rate, not deducted again.`,
        `Once the dollars have become reais, the simulation applies a fictional redemption tax ${tr('redemption tax', 'A fictional percentage applied to the amount in reais after currency conversion. It is only a teaching example and does not represent an official tax rate.', 'tax')} of ${pctTributo} to ${brutoBRL}. This represents ${tributo} taken from the converted amount.`,
        `This is the amount left at the end. Starting with ${q} units, we first calculate their value in dollars (${bruto}), deduct the redemption fee (${tarifa}), exchange the remaining dollars at ${cambio} per USD, and apply the simulated tax (${tributo}). The final amount in this simulation is ${liquido}.`
      ],
      es: [
        `Piensa en cada cuota ${tr('cuota', 'Cada cuota es una unidad de la inversión. Esta simulación solo utiliza cuotas enteras, por eso cualquier sobrante queda identificado como saldo residual.', 'units')} como una pequeña parte de tu inversión. Tienes ${q} cuotas y cada una vale ${unit}. Al multiplicar la cantidad por el precio unitario, obtenemos ${bruto} antes de los costos.`,
        `Antes de convertir los dólares a reales, la simulación descuenta una tarifa fija de rescate ${tr('tarifa fija de rescate', 'Es un importe único y fijo cobrado por un servicio. Muevas R$ 10 o R$ 10.000, la tarifa sigue siendo la misma.', 'fee')} de ${tarifa}. Como es fija, no depende de cuánto rescates. Después del descuento, quedan ${liqUSD}.`,
        `Ahora cambiamos los ${liqUSD} restantes por reales. La cotización ${tr('cotización', 'Es el precio de una moneda frente a otra: cuántos reales compran 1 dólar.', 'rate')} indica cuánto vale un dólar en reales. La cotización de referencia es ${cotRef}, pero el spread de salida ${tr('spread de salida', 'Es la diferencia entre la cotización de referencia y la que se aplica al vender dólares por reales. En el rescate, hace que cada dólar se convierta en un poco menos de reales. Ya está incluido en el cambio y no se cobra por separado.', 'spread')} (${pctSpread}) reduce el cambio efectivo a ${cambio}. Por eso, la conversión resulta en ${brutoBRL}; el spread ya está incluido en el cambio y no se descuenta otra vez.`,
        `Después de convertir los dólares a reales, la simulación aplica un impuesto simulado de rescate ${tr('impuesto simulado de rescate', 'Porcentaje ficticio aplicado al monto en reales después de la conversión. Es solo un ejemplo y no representa una tasa oficial.', 'tax')} de ${pctTributo} sobre ${brutoBRL}. Esto equivale a ${tributo} descontados del monto convertido.`,
        `Este es el valor que queda al final. Empezamos con ${q} cuotas, calculamos su valor en dólares (${bruto}), descontamos la tarifa (${tarifa}), cambiamos los dólares restantes a ${cambio} por dólar y aplicamos el impuesto simulado (${tributo}). El resultado final de la simulación es ${liquido}.`
      ],
      pt: [
        `Pense em cada cota ${tr('cota', 'Cada unidade do investimento. Como aqui só existem cotas inteiras, o troco que sobra continua identificado.', 'cotas')} como uma pequena parte do seu investimento. Você tem ${q} cotas, e cada uma vale ${unit}. Multiplicando a quantidade pelo preço de cada cota, chegamos a ${bruto} antes dos custos.`,
        `Antes de trocar os dólares por reais, a simulação desconta uma tarifa fixa de resgate ${tr('tarifa fixa de resgate', 'Tarifa fixa é uma taxa de valor único e invariável cobrada por um serviço. Não importa se você movimentou R$ 10 ou R$ 10.000: o valor da tarifa continua o mesmo.', 'tarifa')} de ${tarifa}. Como ela é fixa, não muda conforme a quantidade resgatada. Depois desse desconto, restam ${liqUSD}.`,
        `Agora, os ${liqUSD} restantes são trocados por reais. A cotação ${tr('cotação', 'É o preço de uma moeda em relação à outra: quantos reais compram 1 dólar.', 'cotacao')} mostra quanto vale 1 dólar em reais. A cotação de referência é ${cotRef}, mas o spread de saída ${tr('spread de saída', 'É a diferença entre a cotação de referência e a cotação realmente usada na venda dos dólares por reais. No resgate, essa diferença faz cada dólar render um pouco menos em reais. Ela já está embutida no câmbio e não é cobrada por fora.', 'spread')} (${pctSpread}) reduz um pouco o valor efetivo para ${cambio}. Por isso, a conversão resulta em ${brutoBRL}. O spread já está no câmbio, não é descontado novamente.`,
        `Depois que os dólares viram reais, a simulação aplica um tributo simulado de resgate ${tr('tributo simulado de resgate', 'Percentual fictício aplicado ao valor em reais depois da conversão. É apenas um exemplo e não representa uma alíquota oficial.', 'tributo')} de ${pctTributo} sobre ${brutoBRL}. Isso representa um desconto de ${tributo} sobre o valor convertido.`,
        `Este é o valor que sobra no final. Começamos com ${q} cotas, calculamos quanto elas valem em dólares (${bruto}), descontamos a tarifa de resgate (${tarifa}), trocamos os dólares restantes pela cotação efetiva de ${cambio} e aplicamos o tributo simulado (${tributo}). O resultado final desta simulação é ${liquido}.`
      ]
    };

    etapas.forEach((etapa, indice) => { etapa.explicacao = textos[lang]?.[indice] || textos.pt[indice]; });
    return etapas;
  }

  function construirEtapas(res, lang = 'pt') {
    const cotasFmt = formatarQuantidade(res.quantidadeCotas);
    const unitPrice = formatarUSD(res.precoCota);
    const brutoUSD = formatarUSD(res.valorBrutoUSD);
    const tarifaUSD = formatarUSD(res.tarifaResgateUSD);
    const liqUSD = formatarUSD(res.liquidoUSD);
    const cambioEf = formatarCotacao(res.cambioEfetivoResgate);
    const cotRef = formatarCotacao(res.cotacao);
    const sprPct = formatarPercentual(res.fracaoSpreadResgate);
    const sprBRL = formatarBRL(res.impactoSpreadBRL);
    const brutoBRL = formatarBRL(res.brutoBRL);
    const tribPct = formatarPercentual(res.fracaoTributoResgate);
    const tribBRL = formatarBRL(res.tributoResgateBRL);
    const liqBRL = formatarBRL(res.liquidoFinalBRL);
    const totBRL = formatarBRL(res.custosTotaisBRL);

    if (lang === 'en') {
      return [
        {
          titulo: '1 · Units → Gross USD',
          explicacao: 'First, your whole units are multiplied by the unit price to find their gross dollar value.',
          inicial: `${cotasFmt} units`,
          operacao: `${cotasFmt} × ${unitPrice} per unit`,
          custo: 'US$ 0.00',
          restante: brutoUSD,
          hud: ['Units to redeem', `${cotasFmt} units`, `Gross value: ${brutoUSD}`]
        },
        {
          titulo: '2 · Redemption Fee (USD)',
          explicacao: 'A fictional redemption fee is subtracted in USD before converting back to BRL.',
          inicial: brutoUSD,
          operacao: 'Redemption-specific flat fee',
          custo: `− ${tarifaUSD}`,
          restante: liqUSD,
          hud: ['After redemption fee', liqUSD, `Fictional redemption fee: ${tarifaUSD}`]
        },
        {
          titulo: '3 · Exchange Rate & Exit Spread',
          explicacao: 'When selling USD for BRL, the spread lowers the effective rate you receive.',
          inicial: liqUSD,
          operacao: `Converted at ${cambioEf}/USD (${cotRef} − ${sprPct} spread)`,
          custo: `− ${sprBRL} (built into rate)`,
          restante: brutoBRL,
          hud: ['Converted to BRL', brutoBRL, `Exit spread (${sprPct}): −${sprBRL}`]
        },
        {
          titulo: '4 · Simulated Exit Tax',
          explicacao: 'A fictional redemption tax is applied to the converted BRL amount.',
          inicial: brutoBRL,
          operacao: `Fictional exit tax (${tribPct})`,
          custo: `− ${tribBRL}`,
          restante: liqBRL,
          hud: ['Exit tax', `− ${tribBRL}`, `Fictional rate: ${tribPct}`]
        },
        {
          titulo: '5 · Net BRL in Your Account',
          explicacao: 'This is the simulated final amount in reais returning to your account.',
          inicial: brutoBRL,
          operacao: 'Final balance after all fictional exit costs',
          custo: `Total exit costs: ${totBRL}`,
          restante: liqBRL,
          hud: ['Estimated net BRL', liqBRL, `Total exit costs: ${totBRL}`]
        }
      ];
    }

    if (lang === 'es') {
      return [
        {
          titulo: '1 · Cuotas → Dólares brutos',
          explicacao: 'Primero multiplicamos tus cuotas por el precio unitario para saber su valor bruto en dólares.',
          inicial: `${cotasFmt} cuotas`,
          operacao: `${cotasFmt} × ${unitPrice} por cuota`,
          custo: 'US$ 0,00',
          restante: brutoUSD,
          hud: ['Cuotas a rescatar', `${cotasFmt} cuotas`, `Valor bruto: ${brutoUSD}`]
        },
        {
          titulo: '2 · Tarifa de rescate (USD)',
          explicacao: 'Se descuenta una tarifa ficticia de rescate en dólares antes de volver a reales.',
          inicial: brutoUSD,
          operacao: 'Tarifa fija específica de rescate',
          custo: `− ${tarifaUSD}`,
          restante: liqUSD,
          hud: ['Tras tarifa de rescate', liqUSD, `Tarifa ficticia: ${tarifaUSD}`]
        },
        {
          titulo: '3 · Cambio y spread de rescate',
          explicacao: 'Al vender dólares por reales, el spread reduce la cotización efectiva que recibes.',
          inicial: liqUSD,
          operacao: `Cambio a ${cambioEf}/USD (${cotRef} − spread ${sprPct})`,
          custo: `− ${sprBRL} (incluido en el cambio)`,
          restante: brutoBRL,
          hud: ['Convertido a reales', brutoBRL, `Spread de rescate (${sprPct}): −${sprBRL}`]
        },
        {
          titulo: '4 · Impuesto simulado de rescate',
          explicacao: 'Se aplica un impuesto ficticio de salida sobre el monto convertido en reales.',
          inicial: brutoBRL,
          operacao: `Impuesto ficticio (${tribPct})`,
          custo: `− ${tribBRL}`,
          restante: liqBRL,
          hud: ['Impuesto de rescate', `− ${tribBRL}`, `Alícuota ficticia: ${tribPct}`]
        },
        {
          titulo: '5 · Reales netos en tu cuenta',
          explicacao: 'Este es el monto final simulado en reales que regresa a tu cuenta.',
          inicial: brutoBRL,
          operacao: 'Saldo final tras los costos ficticios de salida',
          custo: `Costos totales: ${totBRL}`,
          restante: liqBRL,
          hud: ['Recibirías (ficticio)', liqBRL, `Costos de rescate: ${totBRL}`]
        }
      ];
    }

    return [
      {
        titulo: '1 · Cotas → Dólares brutos',
        explicacao: 'Primeiro, multiplicamos suas cotas pelo preço unitário para saber quanto valem em dólar.',
        inicial: `${cotasFmt} cotas`,
        operacao: `${cotasFmt} × ${unitPrice} por cota`,
        custo: 'US$ 0,00',
        restante: brutoUSD,
        hud: ['Cotas no resgate', `${cotasFmt} cotas`, `Equivalente bruto: ${brutoUSD}`]
      },
      {
        titulo: '2 · Tarifa de resgate (USD)',
        explicacao: 'Uma tarifa fixa fictícia de resgate é descontada em dólar antes de converter para reais.',
        inicial: brutoUSD,
        operacao: 'Tarifa específica de resgate',
        custo: `− ${tarifaUSD}`,
        restante: liqUSD,
        hud: ['Após tarifa de resgate', liqUSD, `Tarifa fictícia de resgate: ${tarifaUSD}`]
      },
      {
        titulo: '3 · Câmbio e spread de resgate',
        explicacao: 'Na venda de dólares para reais, o spread reduz a cotação efetiva recebida.',
        inicial: liqUSD,
        operacao: `Conversão a ${cambioEf}/US$ (${cotRef} − spread ${sprPct})`,
        custo: `− ${sprBRL} (embutido no câmbio)`,
        restante: brutoBRL,
        hud: ['Convertido para reais', brutoBRL, `Spread de resgate (${sprPct}): −${sprBRL}`]
      },
      {
        titulo: '4 · Tributo simulado de resgate',
        explicacao: 'Um tributo fictício de saída incide sobre o valor bruto convertido em reais.',
        inicial: brutoBRL,
        operacao: `Alíquota fictícia de resgate (${tribPct})`,
        custo: `− ${tribBRL}`,
        restante: liqBRL,
        hud: ['Tributo de resgate', `− ${tribBRL}`, `Alíquota fictícia de ${tribPct}`]
      },
      {
        titulo: '5 · Reais na sua conta',
        explicacao: 'Este é o valor líquido simulado em reais que chegaria de volta à sua conta.',
        inicial: brutoBRL,
        operacao: 'Saldo final após todos os custos fictícios de resgate',
        custo: `Total de custos: ${totBRL}`,
        restante: liqBRL,
        hud: ['Você receberia (fictício)', liqBRL, `Custos totais no resgate: ${totBRL}`]
      }
    ];
  }

  function atualizarHud(indice) {
    if (!etapasDados.length) return;
    const e = etapasDados[Math.max(0, Math.min(etapasDados.length - 1, indice))];
    if (hudLabel) hudLabel.textContent = e.hud[0];
    if (hudVal) hudVal.textContent = e.hud[1];
    if (hudCost) hudCost.textContent = e.hud[2];
  }

  function renderizarEtapas() {
    if (!etapasDados.length) return;
    const lang = obterIdioma();
    const t = TEXTOS[lang]?.redemption || TEXTOS.pt.redemption;

    stepsContainer.innerHTML = etapasDados.map((e, idx) => `
      <section class="redemption-step" data-redemption-step="${idx}" aria-label="${e.titulo}">
        <div class="redemption-stage-card">
          <p class="kicker">${e.titulo}</p>
          <p class="redemption-explain">${e.explicacao}</p>
          <dl class="redemption-dl">
            <div><dt>${t.initial}</dt><dd>${e.inicial}</dd></div>
            <div><dt>${t.operation}</dt><dd>${e.operacao}</dd></div>
            <div class="is-cost"><dt>${t.cost}</dt><dd>${e.custo}</dd></div>
            <div class="is-result"><dt>${t.remaining}</dt><dd>${e.restante}</dd></div>
          </dl>
          ${idx === etapasDados.length - 1 ? `<div class="redemption-step-actions"><button type="button" class="btn" data-act="redemption-receipt">${lang === 'en' ? 'View redemption receipt' : lang === 'es' ? 'Ver recibo del rescate' : 'Ver recibo do resgate'} <span aria-hidden="true">↗</span></button></div>` : ''}
        </div>
      </section>`).join('');

    // A cena e o conteúdo usam a mesma linha do tempo, dirigida pela rolagem.
    // Não há paginação, dots, botões de próximo/anterior ou troca de slides.
    if (navContainer) {
      navContainer.innerHTML = '';
      navContainer.hidden = true;
    }
    etapaHud = -1;
    sincronizarRolagem(true);
  }

  function sincronizarRolagem(imediato = false) {
    if (!etapasDados.length || !stageHost?.isConnected) return;
    if (quadroPendente && !imediato) return;
    quadroPendente = true;

    const executar = () => {
      quadroPendente = false;
      const blocos = [...stepsContainer.querySelectorAll('[data-redemption-step]')];
      if (!blocos.length) return;

      const centros = blocos.map((el) => {
        const r = el.getBoundingClientRect();
        return r.top + window.scrollY + r.height * 0.5;
      });
      const foco = window.scrollY + window.innerHeight * (window.innerWidth <= 800 ? 0.62 : 0.5);
      let progresso = 0;

      if (centros.length > 1) {
        let i = 0;
        while (i < centros.length - 2 && foco > centros[i + 1]) i++;
        const distancia = Math.max(1, centros[i + 1] - centros[i]);
        progresso = i + Math.max(0, Math.min(1, (foco - centros[i]) / distancia));
      }

      progresso = Math.max(0, Math.min(etapasDados.length - 1, progresso));
      const base = Math.min(etapasDados.length - 2, Math.floor(progresso));
      const fracao = progresso >= etapasDados.length - 1 ? 1 : progresso - base;
      cena3d?.desenhar(base, fracao, KResgate);

      const ativo = Math.max(0, Math.min(etapasDados.length - 1, Math.round(progresso)));
      if (ativo !== etapaHud) {
        etapaHud = ativo;
        atualizarHud(ativo);
        blocos.forEach((el, idx) => {
          el.classList.toggle('is-active', idx === ativo);
          if (idx === ativo) el.setAttribute('aria-current', 'step');
          else el.removeAttribute('aria-current');
        });
      }
    };

    if (imediato) executar();
    else requestAnimationFrame(executar);
  }

  function atualizar(forcarCotacao = false) {
    const { r, p } = obterEstado();
    const lang = obterIdioma();
    const t = TEXTOS[lang]?.redemption || TEXTOS.pt.redemption;

    if (!r || !p) {
      resultadoAtual = null;
      erroEl.hidden = true;
      stepsContainer.innerHTML = `<p class="empty-state-msg">${t.empty}</p>`;
      if (navContainer) { navContainer.innerHTML = ''; navContainer.hidden = true; }
      if (hudLabel) hudLabel.textContent = t.hudWait;
      if (hudVal) hudVal.textContent = '—';
      if (hudCost) hudCost.textContent = '';
      etapaHud = -1;
      cena3d?.limpar();
      return;
    }

    if (forcarCotacao || !cotacaoInput.value.trim()) {
      cotacaoInput.value = (Number(r.cotacao) / 1e12).toFixed(2).replace('.', ',');
    }

    try {
      const cotacaoU = lerDecimalFlexivel(cotacaoInput.value, t.rateLabel);
      const cotacaoTexto = (Number(cotacaoU) / 1e12).toFixed(4);
      const res = calcularResgate(r.quantidadeCotas, p, cotacaoTexto);
      resultadoAtual = res;
      erroEl.hidden = true;
      etapasDados = enriquecerTermos(construirEtapas(res, lang), res, lang);
      KResgate = montarKResgate(res);
      cena3d?.montar(KResgate, KResgate.n);
      renderizarEtapas();
    } catch (erro) {
      resultadoAtual = null;
      erroEl.textContent = erro.message;
      erroEl.hidden = false;
      stepsContainer.innerHTML = '';
      if (navContainer) { navContainer.innerHTML = ''; navContainer.hidden = true; }
      cena3d?.limpar();
    }
  }

  window.addEventListener('scroll', () => sincronizarRolagem(), { passive: true });
  window.addEventListener('resize', () => sincronizarRolagem(), { passive: true });
  cotacaoInput?.addEventListener('input', () => atualizar(false));

  return {
    setTema(escuro) {
      cena3d?.setTema(escuro);
      if (KResgate) sincronizarRolagem(true);
    },
    sincronizar(novoCenario = true) {
      atualizar(novoCenario);
      requestAnimationFrame(() => sincronizarRolagem(true));
    },
    limpar() {
      etapasDados = [];
      resultadoAtual = null;
      atualizar(false);
    },
    obterResultado() { return resultadoAtual; },
    obterCotacaoTexto() { return cotacaoInput?.value || ''; }
  };
}
