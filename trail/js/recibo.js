import {
  formatarBRL,
  formatarUSD,
  formatarCotacao,
  formatarPercentual,
  formatarQuantidade,
  residualLegivel
} from './calculadora.js';
import { renderizarAvatarLina, audioSuportado, pararAudio } from './lina.js';
import { TEXTOS } from './i18n.js';

function escaparHTML(valor) {
  return String(valor).replace(/[&<>"']/g, (caractere) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[caractere]);
}

function criarControleAudio(textoFala, rotulo, lang = 'pt') {
  if (!audioSuportado()) {
    const fb = {
      pt: 'Áudio indisponível neste navegador',
      en: 'Audio unavailable in this browser',
      es: 'Audio no disponible en este navegador'
    }[lang] || 'Áudio indisponível neste navegador';
    return `<span class="lina-audio-fallback">${fb}</span>`;
  }
  const btnText = { pt: 'Ouvir', en: 'Listen', es: 'Escuchar' }[lang] || 'Ouvir';
  const label = `Lina · ${rotulo}`;
  return `
    <button type="button" class="lina-audio-btn" aria-pressed="false" aria-label="${escaparHTML(label)}" data-label-play="${escaparHTML(label)}" data-speech="${escaparHTML(textoFala)}">
      <span class="lina-audio-icon" aria-hidden="true">🔊</span>
      <span class="lina-audio-text">${btnText}</span>
    </button>`;
}

function criarBalaoLina(id, titulo, falaLina, pose = 'explicando', lang = 'pt') {
  const frames = pose === 'comemorando' ? ['comemorando', 'ola'] : ['explicando', 'pensando'];
  return `
    <span class="lina-bubble-wrap">
      <button type="button" class="lina-bubble-trigger" aria-expanded="false" aria-controls="${id}" aria-label="Lina: ${escaparHTML(titulo)}" title="Lina">
        ${renderizarAvatarLina({ pose: 'rosto', tamanho: 22, classe: 'is-mini' })}
        <span class="lina-trigger-label">Lina</span>
      </button>
      <span class="lina-bubble-popover" id="${id}" role="region" aria-label="Lina: ${escaparHTML(titulo)}">
        <span class="lina-popover-head">
          ${renderizarAvatarLina({ pose, tamanho: 42, frames })}
          <strong>Lina · ${escaparHTML(titulo)}</strong>
        </span>
        <span class="lina-popover-body">${escaparHTML(falaLina)}</span>
        <span class="lina-popover-foot">${criarControleAudio(falaLina, titulo, lang)}</span>
      </span>
    </span>`;
}

function criarLinha(numero, titulo, valor, explicacao, falaLina, { total = false, destaqueSpread = false, pose = 'explicando', lang = 'pt' } = {}) {
  const id = `lina-tip-${numero.replace(/[^a-zA-Z0-9]/g, 'x')}`;
  return `
    <div class="receipt-line${total ? ' is-total' : ''}${destaqueSpread ? ' is-spread' : ''}">
      <div class="receipt-line-main">
        <span class="receipt-step">${numero}</span>
        <span>${titulo}</span>
        ${criarBalaoLina(id, titulo, falaLina, pose, lang)}
      </div>
      <div class="receipt-line-value">${valor}</div>
      <div class="receipt-line-explanation">${explicacao}</div>
    </div>`;
}

export function renderizarRecibo(resultado, parametros, lang = 'pt') {
  pararAudio();

  const t = TEXTOS[lang]?.receipt || TEXTOS.pt.receipt;
  const shareUnit = TEXTOS[lang]?.compare?.sharesUnit || 'cotas';

  const tituloCenario = lang === 'en' ? `Scenario ${resultado.id}` : lang === 'es' ? `Escenario ${resultado.id}` : `Cenário ${resultado.id}`;
  const aporteFmt = formatarBRL(resultado.aporte);
  const tributoFmt = formatarBRL(resultado.tributo);
  const saldoReaisFmt = formatarBRL(resultado.saldoReais);
  const cotacaoFmt = formatarCotacao(resultado.cotacao);
  const pctSpreadFmt = formatarPercentual(resultado.fracaoSpread);
  const difCotacaoFmt = formatarCotacao(resultado.diferencaCotacao);
  const cambioEfetivoFmt = formatarCotacao(resultado.cambioEfetivo);
  const impactoSpreadBRLFmt = formatarBRL(resultado.impactoSpreadBRL);
  const impactoSpreadUSDFmt = formatarUSD(resultado.impactoSpreadUSD);
  const convertidoUSDFmt = formatarUSD(resultado.convertidoUSD);
  const semSpreadUSDFmt = formatarUSD(resultado.convertidoSemSpreadUSD);
  const tarifaFmt = formatarUSD(resultado.tarifa);
  const liquidoUSDFmt = formatarUSD(resultado.liquidoUSD);
  const precoCotaFmt = formatarUSD(resultado.precoCota);
  const cotasFmt = formatarQuantidade(resultado.quantidadeCotas);
  const residualFmt = residualLegivel(resultado.residualUSD);
  const pctTribFmt = formatarPercentual(resultado.fracaoTributo);

  const copy = {
    pt: [
      ['01', 'Aporte inicial', aporteFmt, 'Valor em reais informado para começar.', `Você começou com ${aporteFmt}. É daqui que saem os custos simulados.`, 'cofrinho'],
      ['02', 'Tributo simulado', `− ${tributoFmt}`, `Hipótese de ${pctTribFmt} sobre o aporte. Sobram ${saldoReaisFmt}.`, `Antes de trocar para dólar, saiu ${tributoFmt} de tributo fictício (${pctTribFmt}). Sobraram ${saldoReaisFmt}.`, 'pensando'],
      ['03', 'Cotação de referência', `${cotacaoFmt} / US$ 1,00`, `Preço base fictício do dólar no ${tituloCenario}, antes do spread.`, `A cotação de referência do ${tituloCenario} é ${cotacaoFmt} por dólar.`, 'comparando'],
      ['04', 'Spread cambial', `${pctSpreadFmt} (+ ${difCotacaoFmt}/US$) · ${impactoSpreadBRLFmt}`, `Acréscimo de ${difCotacaoFmt}/US$, equivalente a ${impactoSpreadBRLFmt} (${impactoSpreadUSDFmt} a menos). <strong>Já está no câmbio efetivo; não é cobrado novamente.</strong>`, `O spread de ${pctSpreadFmt} somou ${difCotacaoFmt} por dólar, equivalente a ${impactoSpreadBRLFmt} (${impactoSpreadUSDFmt}). Ele já está dentro do câmbio efetivo e não é descontado de novo.`, 'alerta', true],
      ['05', 'Câmbio efetivo', `${cambioEfetivoFmt} / US$ 1,00`, `Cotação final usada na troca (${cotacaoFmt} + ${difCotacaoFmt}).`, `Somando ${cotacaoFmt} com ${difCotacaoFmt} de spread, chegamos ao câmbio efetivo de ${cambioEfetivoFmt} por dólar.`, 'explicando'],
      ['06', 'Conversão para dólar', convertidoUSDFmt, `${saldoReaisFmt} ÷ ${cambioEfetivoFmt}. Sem spread seriam ${semSpreadUSDFmt}.`, `Dividindo ${saldoReaisFmt} por ${cambioEfetivoFmt}, você recebeu ${convertidoUSDFmt}. Sem spread seriam ${semSpreadUSDFmt}.`, 'explicando'],
      ['07', 'Tarifa fixa', `− ${tarifaFmt}`, `Descontada em dólar após a conversão. Restam ${liquidoUSDFmt}.`, `Depois da conversão, descontamos a tarifa fixa de ${tarifaFmt}. Ficaram ${liquidoUSDFmt} livres.`, 'alerta'],
      ['08', 'Preço por cota', precoCotaFmt, 'Valor unitário fictício de cada cota.', `Cada cota custa ${precoCotaFmt}. Dividimos os ${liquidoUSDFmt} por esse valor.`, 'pensando'],
      ['09', 'Saldo residual', residualFmt, 'Troco em dólar que não completou mais 1 cota inteira.', `O que sobrou sem completar uma cota nova foi ${residualFmt}. Esse saldo continua seu.`, 'cofrinho'],
      ['✓', 'Quantidade de cotas', `${cotasFmt} ${shareUnit}`, `Com ${liquidoUSDFmt} a ${precoCotaFmt}/cota, o resultado arredondado para baixo é ${cotasFmt} cotas inteiras.`, `No fim, seu aporte de ${aporteFmt} virou ${cotasFmt} cotas inteiras, com saldo residual de ${residualFmt}.`, 'comemorando', false, true]
    ],
    en: [
      ['01', 'Initial deposit', aporteFmt, 'BRL amount entered to start the simulation.', `You started with ${aporteFmt}. All simulated steps flow from this amount.`, 'cofrinho'],
      ['02', 'Simulated tax', `− ${tributoFmt}`, `Fictional ${pctTribFmt} rate on deposit. ${saldoReaisFmt} remains.`, `Before currency exchange, ${tributoFmt} (${pctTribFmt}) was deducted as simulated tax. ${saldoReaisFmt} remains.`, 'pensando'],
      ['03', 'Reference rate', `${cotacaoFmt} / US$ 1.00`, `Base fictional USD price in ${tituloCenario}, before spread.`, `The reference rate in ${tituloCenario} is ${cotacaoFmt} per dollar.`, 'comparando'],
      ['04', 'Exchange spread', `${pctSpreadFmt} (+ ${difCotacaoFmt}/USD) · ${impactoSpreadBRLFmt}`, `Adds ${difCotacaoFmt}/USD, equal to ${impactoSpreadBRLFmt} (${impactoSpreadUSDFmt} fewer). <strong>Built into the effective rate; never deducted twice.</strong>`, `The ${pctSpreadFmt} spread added ${difCotacaoFmt} per dollar, equal to ${impactoSpreadBRLFmt} (${impactoSpreadUSDFmt}). It is already inside the effective rate and not charged again.`, 'alerta', true],
      ['05', 'Effective exchange rate', `${cambioEfetivoFmt} / US$ 1.00`, `Final exchange rate used (${cotacaoFmt} + ${difCotacaoFmt}).`, `Adding ${cotacaoFmt} and ${difCotacaoFmt} spread gives an effective rate of ${cambioEfetivoFmt} per dollar.`, 'explicando'],
      ['06', 'USD conversion', convertidoUSDFmt, `${saldoReaisFmt} ÷ ${cambioEfetivoFmt}. Without spread: ${semSpreadUSDFmt}.`, `Dividing ${saldoReaisFmt} by ${cambioEfetivoFmt} gives ${convertidoUSDFmt}. Without spread it would be ${semSpreadUSDFmt}.`, 'explicando'],
      ['07', 'Fixed fee', `− ${tarifaFmt}`, `Deducted in USD after conversion. ${liquidoUSDFmt} remains.`, `After conversion, a flat ${tarifaFmt} fee is deducted, leaving ${liquidoUSDFmt} available.`, 'alerta'],
      ['08', 'Unit price', precoCotaFmt, 'Fictional price per investment unit.', `Each unit costs ${precoCotaFmt}. We divide ${liquidoUSDFmt} by this price.`, 'pensando'],
      ['09', 'Residual balance', residualFmt, 'Leftover USD below 1 full unit, still yours.', `The leftover that didn't complete another unit is ${residualFmt}.`, 'cofrinho'],
      ['✓', 'Number of units', `${cotasFmt} ${shareUnit}`, `With ${liquidoUSDFmt} at ${precoCotaFmt}/unit, rounded down to ${cotasFmt} whole units.`, `Your ${aporteFmt} deposit became ${cotasFmt} whole units, with ${residualFmt} residual balance.`, 'comemorando', false, true]
    ],
    es: [
      ['01', 'Aporte inicial', aporteFmt, 'Monto en reales ingresado para iniciar.', `Empezaste con ${aporteFmt}. De aquí salen los costos simulados.`, 'cofrinho'],
      ['02', 'Impuesto simulado', `− ${tributoFmt}`, `Hipótesis de ${pctTribFmt} sobre el aporte. Quedan ${saldoReaisFmt}.`, `Antes del cambio, se descontó ${tributoFmt} (${pctTribFmt}). Quedaron ${saldoReaisFmt}.`, 'pensando'],
      ['03', 'Cotización de referencia', `${cotacaoFmt} / US$ 1,00`, `Precio base ficticio del dólar en ${tituloCenario}, antes del spread.`, `La cotización de referencia del ${tituloCenario} es ${cotacaoFmt} por dólar.`, 'comparando'],
      ['04', 'Spread cambiario', `${pctSpreadFmt} (+ ${difCotacaoFmt}/USD) · ${impactoSpreadBRLFmt}`, `Suma ${difCotacaoFmt}/USD, equivalente a ${impactoSpreadBRLFmt} (${impactoSpreadUSDFmt} menos). <strong>Ya incluido en el cambio efectivo; no se cobra dos veces.</strong>`, `El spread de ${pctSpreadFmt} sumó ${difCotacaoFmt} por dólar (${impactoSpreadBRLFmt} o ${impactoSpreadUSDFmt}). Ya está en el cambio efectivo.`, 'alerta', true],
      ['05', 'Cambio efectivo', `${cambioEfetivoFmt} / US$ 1,00`, `Cotización final aplicada (${cotacaoFmt} + ${difCotacaoFmt}).`, `Sumando ${cotacaoFmt} y ${difCotacaoFmt}, llegamos a ${cambioEfetivoFmt} por dólar.`, 'explicando'],
      ['06', 'Conversión a dólar', convertidoUSDFmt, `${saldoReaisFmt} ÷ ${cambioEfetivoFmt}. Sin spread serían ${semSpreadUSDFmt}.`, `Dividiendo ${saldoReaisFmt} entre ${cambioEfetivoFmt}, recibes ${convertidoUSDFmt}.`, 'explicando'],
      ['07', 'Tarifa fija', `− ${tarifaFmt}`, `Descontada en dólares tras el cambio. Quedan ${liquidoUSDFmt}.`, `Tras el cambio, descontamos la tarifa fija de ${tarifaFmt}. Quedan ${liquidoUSDFmt}.`, 'alerta'],
      ['08', 'Precio por cuota', precoCotaFmt, 'Valor unitario ficticio de cada cuota.', `Cada cuota cuesta ${precoCotaFmt}. Dividimos ${liquidoUSDFmt} entre ese precio.`, 'pensando'],
      ['09', 'Saldo residual', residualFmt, 'Sobrante en dólares que no completó 1 cuota entera.', `Lo que sobró sin completar otra cuota es ${residualFmt}.`, 'cofrinho'],
      ['✓', 'Cantidad de cuotas', `${cotasFmt} ${shareUnit}`, `Con ${liquidoUSDFmt} a ${precoCotaFmt}/cuota, resultan ${cotasFmt} cuotas enteras.`, `Tu aporte de ${aporteFmt} se convirtió en ${cotasFmt} cuotas enteras y ${residualFmt} de saldo residual.`, 'comemorando', false, true]
    ]
  }[lang] || [];

  const linhas = copy.map(([num, tit, val, exp, fala, pose, spr, tot]) =>
    criarLinha(num, tit, val, exp, fala, { pose, destaqueSpread: !!spr, total: !!tot, lang })
  );

  const resumoLina = {
    pt: `Seu aporte de ${aporteFmt} no ${tituloCenario} resultou em ${cotasFmt} cotas inteiras (com spread de ${impactoSpreadBRLFmt} já incluído no câmbio efetivo). Clique nos balões da Lina para ler ou ouvir cada linha.`,
    en: `Your ${aporteFmt} deposit in ${tituloCenario} resulted in ${cotasFmt} whole units (with ${impactoSpreadBRLFmt} spread already built into the effective rate). Click Lina's bubbles on any row to read or listen.`,
    es: `Tu aporte de ${aporteFmt} en ${tituloCenario} resultó en ${cotasFmt} cuotas enteras (con spread de ${impactoSpreadBRLFmt} ya incluido en el cambio efectivo). Toca los globos de Lina en cualquier fila.`
  }[lang];

  const card = document.querySelector('#receipt-card');
  if (card) card.dataset.mode = 'invest';
  document.querySelector('#receipt-subbrand').textContent = t.subBrand;
  document.querySelector('#receipt-calc-qty').textContent = t.calcQty;
  document.querySelector('#receipt-title').textContent = t.title;
  document.querySelector('#receipt-subtitle').textContent = `${tituloCenario} · ${cotacaoFmt}/US$`;
  document.querySelector('#receipt-shares').textContent = `${cotasFmt} ${shareUnit}`;
  document.querySelector('#receipt-lines').innerHTML = linhas.join('');

  const avatarEl = document.querySelector('#receipt-lina-avatar');
  if (avatarEl) {
    avatarEl.innerHTML = renderizarAvatarLina({ pose: 'ola', tamanho: 48, frames: ['ola', 'explicando'] });
  }
  document.querySelector('#receipt-message').textContent = resumoLina;
  const audioResumoEl = document.querySelector('#receipt-audio-resumo');
  if (audioResumoEl) {
    audioResumoEl.innerHTML = criarControleAudio(resumoLina, t.title, lang);
  }
  document.querySelector('#receipt-version').textContent = `v${escaparHTML(parametros.versao)}`;
}

function criarTermoRecibo(rotulo, explicacao, id) {
  return `<span class="term-wrap receipt-term"><button type="button" class="help-tip" aria-label="${escaparHTML(rotulo)}" aria-expanded="false" aria-describedby="${id}">?</button><span class="tooltip-bubble" role="tooltip" id="${id}">${escaparHTML(explicacao)}</span></span>`;
}

/** Renderiza o comprovante educativo do resgate usando, sem recalcular, o resultado do motor financeiro. */
export function renderizarReciboResgate(resultado, parametros, lang = 'pt') {
  pararAudio();
  const t = TEXTOS[lang]?.receipt || TEXTOS.pt.receipt;
  const q = formatarQuantidade(resultado.quantidadeCotas);
  const unit = formatarUSD(resultado.precoCota);
  const brutoUSD = formatarUSD(resultado.valorBrutoUSD);
  const tarifaUSD = formatarUSD(resultado.tarifaResgateUSD);
  const tarifaBRL = formatarBRL(resultado.tarifaResgateBRL);
  const liqUSD = formatarUSD(resultado.liquidoUSD);
  const cotacao = formatarCotacao(resultado.cotacao);
  const cambio = formatarCotacao(resultado.cambioEfetivoResgate);
  const pctSpread = formatarPercentual(resultado.fracaoSpreadResgate);
  const spreadBRL = formatarBRL(resultado.impactoSpreadBRL);
  const brutoBRL = formatarBRL(resultado.brutoBRL);
  const pctTributo = formatarPercentual(resultado.fracaoTributoResgate);
  const tributoBRL = formatarBRL(resultado.tributoResgateBRL);
  const liquidoBRL = formatarBRL(resultado.liquidoFinalBRL);
  const custos = formatarBRL(resultado.custosTotaisBRL);
  const langCopy = {
    pt: {
      sub: 'recibo de resgate', eyebrow: 'RESUMO DO RESGATE', title: 'Seu resgate, explicado linha por linha', qty: 'Valor líquido recebido',
      lines: [
        ['01', 'Cotas resgatadas', `${q} cotas`, `A quantidade resgatada multiplicada pelo preço unitário de ${unit}.`, `Você está resgatando ${q} cotas. Cada cota vale ${unit}.`],
        ['02', 'Valor bruto em dólares', brutoUSD, `Antes dos custos de saída, suas cotas representam ${brutoUSD}.`, `As cotas somam ${brutoUSD} antes de descontar a tarifa.`],
        ['03', 'Tarifa de resgate', `− ${tarifaUSD} · ${tarifaBRL}`, `A tarifa de resgate ${criarTermoRecibo('tarifa de resgate', 'Tarifa fixa é uma taxa de valor único e invariável cobrada por um serviço. Não importa se você movimentou R$ 10 ou R$ 10.000: o valor da tarifa continua o mesmo. Aqui, ela é descontada em dólar.', 'receipt-redemption-fee')} é descontada do valor em USD. Restam ${liqUSD}.`, `A tarifa fictícia de ${tarifaUSD} foi descontada antes da conversão. Restam ${liqUSD}.`],
        ['04', 'Spread de saída', `− ${spreadBRL}`, `O spread de saída ${criarTermoRecibo('spread de saída', 'É a diferença entre a cotação de referência e a cotação realmente usada na venda dos dólares por reais. No resgate, faz cada dólar render um pouco menos em reais. Já está embutida no câmbio, não é cobrada por fora.', 'receipt-redemption-spread')} de ${pctSpread} reduz a cotação de ${cotacao} para ${cambio}. Valor convertido: ${brutoBRL}.`, `O spread de ${pctSpread} reduziu a cotação efetiva para ${cambio}. O impacto estimado foi de ${spreadBRL}.`],
        ['05', 'Tributo simulado', `− ${tributoBRL}`, `O tributo de resgate ${criarTermoRecibo('tributo de resgate', 'Percentual fictício aplicado ao valor em reais depois da conversão. É apenas um exemplo e não representa uma alíquota oficial.', 'receipt-redemption-tax')} de ${pctTributo} é aplicado sobre ${brutoBRL}.`, `Depois da conversão, foi aplicado o tributo fictício de ${pctTributo}, equivalente a ${tributoBRL}.`],
        ['✓', 'Total líquido recebido', liquidoBRL, `Este é o valor líquido ${criarTermoRecibo('valor líquido', 'É o valor que sobra depois de descontar a tarifa de resgate, considerar o spread no câmbio e aplicar o tributo simulado.', 'receipt-redemption-net')}: os custos simulados somam ${custos}.`, `Ao final dos custos simulados, o valor líquido que retornaria à sua conta seria ${liquidoBRL}.`]
      ],
      summary: `O resgate de ${q} cotas resultou em ${liquidoBRL}, após ${custos} em custos simulados. Todos os parâmetros são fictícios.`,
      voice: 'Resumo do resgate'
    },
    en: {
      sub: 'redemption receipt', eyebrow: 'REDEMPTION SUMMARY', title: 'Your redemption, explained step by step', qty: 'Net amount received',
      lines: [
        ['01', 'Redeemed units', `${q} units`, `The redeemed quantity multiplied by the unit price of ${unit}.`, `You are redeeming ${q} units. Each unit is worth ${unit}.`],
        ['02', 'Gross amount in USD', brutoUSD, `Before exit costs, your units represent ${brutoUSD}.`, `Your units total ${brutoUSD} before the fee.`],
        ['03', 'Redemption fee', `− ${tarifaUSD} · ${tarifaBRL}`, `The redemption fee ${criarTermoRecibo('redemption fee', 'A fixed, unchanging amount charged for a service. Whether you move R$10 or R$10,000, the fee stays the same. Here, it is deducted in USD.', 'receipt-redemption-fee')} is deducted from USD. ${liqUSD} remains.`, `The fictional ${tarifaUSD} fee is deducted before conversion. ${liqUSD} remains.`],
        ['04', 'Exit spread', `− ${spreadBRL}`, `The exit spread ${criarTermoRecibo('exit spread', 'The difference between the reference rate and the rate actually used when selling dollars for reais. During redemption, it makes each dollar convert into slightly fewer reais. It is already built into the exchange rate, not charged separately.', 'receipt-redemption-spread')} of ${pctSpread} lowers the rate from ${cotacao} to ${cambio}. Converted amount: ${brutoBRL}.`, `The ${pctSpread} spread lowers the effective rate to ${cambio}. Estimated impact: ${spreadBRL}.`],
        ['05', 'Simulated tax', `− ${tributoBRL}`, `A fictional redemption tax ${criarTermoRecibo('redemption tax', 'A fictional percentage applied to the BRL amount after conversion. It is only an example and does not represent an official tax rate.', 'receipt-redemption-tax')} of ${pctTributo} is applied to ${brutoBRL}.`, `After conversion, the fictional ${pctTributo} tax equals ${tributoBRL}.`],
        ['✓', 'Net amount received', liquidoBRL, `This is the net amount ${criarTermoRecibo('net amount', 'The amount left after the redemption fee, the spread built into the exchange rate, and the simulated tax.', 'receipt-redemption-net')}; simulated costs total ${custos}.`, `After all simulated costs, ${liquidoBRL} would return to your account.`]
      ],
      summary: `Redeeming ${q} units results in ${liquidoBRL}, after ${custos} in simulated costs. All parameters are fictional.`,
      voice: 'Redemption summary'
    },
    es: {
      sub: 'recibo de rescate', eyebrow: 'RESUMEN DEL RESCATE', title: 'Tu rescate, explicado paso a paso', qty: 'Monto neto recibido',
      lines: [
        ['01', 'Cuotas rescatadas', `${q} cuotas`, `La cantidad rescatada multiplicada por el precio unitario de ${unit}.`, `Estás rescatando ${q} cuotas. Cada una vale ${unit}.`],
        ['02', 'Valor bruto en dólares', brutoUSD, `Antes de los costos de salida, tus cuotas representan ${brutoUSD}.`, `Tus cuotas suman ${brutoUSD} antes de descontar la tarifa.`],
        ['03', 'Tarifa de rescate', `− ${tarifaUSD} · ${tarifaBRL}`, `La tarifa de rescate ${criarTermoRecibo('tarifa de rescate', 'Es una tarifa de valor único y fijo por un servicio. Muevas R$ 10 o R$ 10.000, la tarifa sigue siendo la misma. Aquí se descuenta en dólares.', 'receipt-redemption-fee')} se descuenta del valor en USD. Quedan ${liqUSD}.`, `La tarifa ficticia de ${tarifaUSD} se descuenta antes de la conversión. Quedan ${liqUSD}.`],
        ['04', 'Spread de salida', `− ${spreadBRL}`, `El spread de salida ${criarTermoRecibo('spread de salida', 'Es la diferencia entre la cotización de referencia y la que se aplica al vender dólares por reales. En el rescate, hace que cada dólar se convierta en un poco menos de reales. Ya está incluida en el cambio y no se cobra por separado.', 'receipt-redemption-spread')} de ${pctSpread} reduce la cotización de ${cotacao} a ${cambio}. Valor convertido: ${brutoBRL}.`, `El spread de ${pctSpread} redujo el cambio efectivo a ${cambio}. Impacto estimado: ${spreadBRL}.`],
        ['05', 'Impuesto simulado', `− ${tributoBRL}`, `El impuesto de rescate ${criarTermoRecibo('impuesto de rescate', 'Porcentaje ficticio aplicado al monto en reales después de la conversión. Es solo un ejemplo y no representa una tasa oficial.', 'receipt-redemption-tax')} de ${pctTributo} se aplica sobre ${brutoBRL}.`, `Después de la conversión, el impuesto ficticio de ${pctTributo} equivale a ${tributoBRL}.`],
        ['✓', 'Monto neto recibido', liquidoBRL, `Este es el monto neto ${criarTermoRecibo('monto neto', 'Es el valor que queda después de descontar la tarifa de rescate, considerar el spread incluido en el cambio y aplicar el impuesto simulado.', 'receipt-redemption-net')}: los costos simulados suman ${custos}.`, `Después de todos los costos simulados, ${liquidoBRL} volvería a tu cuenta.`]
      ],
      summary: `El rescate de ${q} cuotas resulta en ${liquidoBRL}, después de ${custos} en costos simulados. Todos los parámetros son ficticios.`,
      voice: 'Resumen del rescate'
    }
  }[lang] || null;
  const c = langCopy || {
    sub: 'recibo de resgate', eyebrow: 'RESUMO DO RESGATE', title: 'Seu resgate, explicado linha por linha', qty: 'Valor líquido recebido', lines: [], summary: '', voice: ''
  };

  const linhas = c.lines.map(([num, tit, val, exp, fala], idx) => criarLinha(num, tit, val, exp, fala, {
    pose: idx === c.lines.length - 1 ? 'comemorando' : 'explicando',
    total: idx === c.lines.length - 1,
    destaqueSpread: idx === 3,
    lang
  }));

  const card = document.querySelector('#receipt-card');
  if (card) card.dataset.mode = 'redeem';
  document.querySelector('#receipt-subbrand').textContent = c.sub;
  document.querySelector('#receipt-summary-eyebrow').textContent = c.eyebrow;
  document.querySelector('#receipt-title').textContent = c.title;
  document.querySelector('#receipt-subtitle').textContent = `${lang === 'en' ? 'Redemption' : lang === 'es' ? 'Rescate' : 'Resgate'} · ${q} ${lang === 'en' ? 'units' : lang === 'es' ? 'cuotas' : 'cotas'} · ${cotacao}/US$`;
  document.querySelector('#receipt-calc-qty').textContent = c.qty;
  document.querySelector('#receipt-shares').textContent = liquidoBRL;
  document.querySelector('#receipt-lines').innerHTML = linhas.join('');
  const avatarEl = document.querySelector('#receipt-lina-avatar');
  if (avatarEl) avatarEl.innerHTML = renderizarAvatarLina({ pose: 'comemorando', tamanho: 48, frames: ['comemorando', 'ola'] });
  document.querySelector('#receipt-message').textContent = c.summary;
  const audioResumoEl = document.querySelector('#receipt-audio-resumo');
  if (audioResumoEl) audioResumoEl.innerHTML = criarControleAudio(c.summary, c.voice, lang);
  document.querySelector('#receipt-version').textContent = `v${escaparHTML(parametros.versao)}`;
}
