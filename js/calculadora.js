// Motor de cálculo da Trail.
// Usa BigInt com escala fixa para evitar os erros comuns de ponto flutuante.
// Valores monetários são mantidos com precisão intermediária e exibidos em 2 casas.

const ESCALA = 10n ** 12n;
const CENTAVOS = ESCALA / 100n;

function dividirArredondando(valor, divisor) {
  if (divisor === 0n) throw new Error('Não é possível dividir por zero.');
  const negativo = (valor < 0n) !== (divisor < 0n);
  const a = valor < 0n ? -valor : valor;
  const b = divisor < 0n ? -divisor : divisor;
  const quociente = a / b;
  const resto = a % b;
  const arredondado = quociente + (resto * 2n >= b ? 1n : 0n);
  return negativo ? -arredondado : arredondado;
}

/** Converte uma string decimal em inteiro escalado por 10^12. */
export function decimalParaUnidades(valor) {
  const texto = String(valor ?? '').trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(texto)) {
    throw new Error(`Valor decimal inválido: ${valor}`);
  }
  const negativo = texto.startsWith('-');
  const semSinal = negativo ? texto.slice(1) : texto;
  const [inteira, fracao = ''] = semSinal.split('.');
  const fracao12 = (fracao + '0'.repeat(12)).slice(0, 12);
  const resultado = BigInt(inteira) * ESCALA + BigInt(fracao12 || '0');
  return negativo ? -resultado : resultado;
}

function multiplicar(a, b) {
  return dividirArredondando(a * b, ESCALA);
}

function dividir(a, b) {
  return dividirArredondando(a * ESCALA, b);
}

function arredondarCentavos(valor) {
  return dividirArredondando(valor, CENTAVOS) * CENTAVOS;
}

function formatarEscalado(valor, casas = 2, separadorDecimal = ',') {
  const fator = 10n ** BigInt(12 - casas);
  const arredondado = dividirArredondando(valor, fator);
  const negativo = arredondado < 0n;
  const absoluto = negativo ? -arredondado : arredondado;
  const base = 10n ** BigInt(casas);
  const inteira = absoluto / base;
  const fracao = (absoluto % base).toString().padStart(casas, '0');
  const inteiraFormatada = inteira.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negativo ? '-' : ''}${inteiraFormatada}${casas > 0 ? separadorDecimal + fracao : ''}`;
}

export function formatarBRL(valor) {
  return `R$ ${formatarEscalado(valor, 2)}`;
}

export function formatarUSD(valor) {
  return `US$ ${formatarEscalado(valor, 2)}`;
}

export function formatarCotacao(valor) {
  return `R$ ${formatarEscalado(valor, 2)}`;
}

export function formatarPercentual(valor) {
  return `${formatarEscalado(valor * 100n, 2)}%`;
}

export function lerAporte(texto) {
  let valor = String(texto ?? '').trim().replace(/R\$/gi, '').replace(/\s/g, '');
  if (!valor) throw new Error('Digite o valor que deseja investir.');

  // Entrada brasileira: 10.200,50. Também aceita 10200.50.
  if (valor.includes(',') && valor.includes('.')) {
    valor = valor.replace(/\./g, '').replace(',', '.');
  } else if (valor.includes(',')) {
    valor = valor.replace(',', '.');
  }

  if (!/^\d+(\.\d{1,2})?$/.test(valor)) {
    throw new Error('Use apenas números e, se necessário, duas casas decimais. Ex.: 10.200,00.');
  }
  const aporte = decimalParaUnidades(valor);
  if (aporte <= 0n) throw new Error('O aporte precisa ser maior que zero.');
  return aporte;
}

function calcularComCenario(aporte, parametros, cenario) {
  const fracaoTributo = decimalParaUnidades(parametros.tributo_simulado_fracao);
  const fracaoSpread = decimalParaUnidades(parametros.spread_fracao);
  const cotacao = decimalParaUnidades(cenario.cotacao_brl_por_usd);
  const tarifa = decimalParaUnidades(parametros.tarifa_usd);
  const precoCota = decimalParaUnidades(parametros.preco_cota_usd);

  if (aporte <= 0n) throw new Error('O aporte precisa ser maior que zero.');
  if (cotacao <= 0n || precoCota <= 0n) throw new Error('A cotação e o preço da cota precisam ser maiores que zero.');
  if (tarifa < 0n) throw new Error('A tarifa não pode ser negativa.');
  if (fracaoTributo < 0n || fracaoTributo >= ESCALA) throw new Error('A alíquota de tributo simulado deve ficar entre 0% e menos de 100%.');
  if (fracaoSpread < 0n) throw new Error('O spread não pode ser negativo.');

  // A base do tributo neste protótipo é o aporte total em reais.
  const tributo = arredondarCentavos(multiplicar(aporte, fracaoTributo));
  const saldoReais = aporte - tributo;

  // O spread é incorporado à cotação: não é descontado uma segunda vez.
  const fatorCambio = ESCALA + fracaoSpread;
  const cambioEfetivo = multiplicar(cotacao, fatorCambio);
  const convertidoSemSpreadUSD = dividir(saldoReais, cotacao);
  const convertidoUSD = dividir(saldoReais, cambioEfetivo);
  const impactoSpreadUSD = convertidoSemSpreadUSD - convertidoUSD;
  const impactoSpreadBRL = arredondarCentavos(multiplicar(impactoSpreadUSD, cotacao));
  const diferencaCotacao = cambioEfetivo - cotacao;
  const liquidoUSD = convertidoUSD - tarifa;

  if (liquidoUSD <= 0n) {
    throw new Error('O valor convertido não é suficiente para cobrir a tarifa fixa simulada. Aumente o aporte ou reveja os parâmetros de demonstração.');
  }

  const quantidadeCotas = liquidoUSD / precoCota; // divisão inteira: arredonda para baixo.
  const residualUSD = liquidoUSD - quantidadeCotas * precoCota;

  return {
    id: cenario.id,
    cotacao,
    aporte,
    tributo,
    saldoReais,
    fracaoTributo,
    fracaoSpread,
    cambioEfetivo,
    diferencaCotacao,
    convertidoSemSpreadUSD,
    impactoSpreadUSD,
    impactoSpreadBRL,
    convertidoUSD,
    tarifa,
    liquidoUSD,
    precoCota,
    quantidadeCotas,
    residualUSD,
    cenarioOriginal: cenario
  };
}

export function calcularOperacao(aporte, parametros, idCenario) {
  const cenario = parametros.cenarios.find((item) => item.id === idCenario);
  if (!cenario) throw new Error(`O cenário ${idCenario} não foi encontrado nos parâmetros.`);
  return calcularComCenario(aporte, parametros, cenario);
}

export function calcularTodosCenarios(aporte, parametros) {
  return parametros.cenarios.map((cenario) => calcularComCenario(aporte, parametros, cenario));
}

/** Confere a memória de cálculo publicada para o aporte-base do JSON. */
export function conferirExemplos(parametros) {
  const aporteBase = decimalParaUnidades(parametros.aporte_brl);
  return parametros.cenarios.map((cenario) => {
    const calculado = calcularComCenario(aporteBase, parametros, cenario);
    const esperado = cenario.esperado;
    const verificacoes = [
      ['tributo_brl', calculado.tributo, esperado.tributo_brl],
      ['saldo_brl', calculado.saldoReais, esperado.saldo_brl],
      ['cambio_efetivo', calculado.cambioEfetivo, esperado.cambio_efetivo],
      ['convertido_usd', calculado.convertidoUSD, esperado.convertido_usd],
      ['liquido_usd', calculado.liquidoUSD, esperado.liquido_usd],
      ['residual_usd', calculado.residualUSD, esperado.residual_usd]
    ];
    const falhas = verificacoes.filter(([, valor, esperadoTexto]) => valor !== decimalParaUnidades(esperadoTexto)).map(([campo]) => campo);
    if (calculado.quantidadeCotas !== BigInt(esperado.cotas)) falhas.push('cotas');
    return { id: cenario.id, ok: falhas.length === 0, falhas };
  });
}

export function formatarQuantidade(valor) {
  return valor.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function valorEhZero(valor) {
  return valor === 0n;
}

export function residualLegivel(valor) {
  // Mantém 2 casas como regra visual; sinaliza quando existe fração menor que meio centavo.
  const exibido = formatarUSD(valor);
  if (valor > 0n && arredondarCentavos(valor) === 0n) return `${exibido} (menos de US$ 0,01)`;
  return exibido;
}

/** Para onde foi cada real do aporte, em reais de referência (sem spread). Soma exata ao centavo. */
export function distribuirAporte(r) {
  const c = r.cotacao;
  const v = {
    cotas: multiplicar(r.quantidadeCotas * r.precoCota, c),
    sobra: multiplicar(r.residualUSD, c),
    tarifa: multiplicar(r.tarifa, c),
    iof: r.tributo
  };
  v.spread = r.aporte - v.cotas - v.sobra - v.tarifa - v.iof;
  const ids = Object.keys(v);
  const base = {}, resto = {};
  let usado = 0n;
  for (const id of ids) { base[id] = v[id] / CENTAVOS; resto[id] = v[id] % CENTAVOS; usado += base[id]; }
  ids.sort((a, b) => (resto[b] > resto[a] ? 1 : resto[b] < resto[a] ? -1 : 0));
  for (let i = 0; i < Number(r.aporte / CENTAVOS - usado); i++) base[ids[i]] += 1n;
  return Object.fromEntries(ids.map((id) => [id, { valor: base[id] * CENTAVOS, fracao: Number(v[id]) / Number(r.aporte) }]));
}

/** Lê número decimal aceitando vírgula ou ponto e valida faixa. */
export function lerDecimalFlexivel(texto, nomeCampo = 'Valor', { permitirZero = false, maximoCasas = 4 } = {}) {
  let valor = String(texto ?? '').trim().replace(/R\$|US\$|%|\s/gi, '');
  if (!valor) throw new Error(`Informe ${nomeCampo.toLowerCase()}.`);
  if (valor.includes(',') && valor.includes('.')) {
    valor = valor.replace(/\./g, '').replace(',', '.');
  } else if (valor.includes(',')) {
    valor = valor.replace(',', '.');
  }
  const regex = new RegExp(`^\\d+(\\.\\d{1,${maximoCasas}})?$`);
  if (!regex.test(valor)) {
    throw new Error(`${nomeCampo} inválido. Use apenas números positivos.`);
  }
  const unidades = decimalParaUnidades(valor);
  if (!permitirZero && unidades <= 0n) {
    throw new Error(`${nomeCampo} precisa ser maior que zero.`);
  }
  return unidades;
}

/** Calcula uma simulação exploratória sem alterar os parâmetros originais do JSON. */
export function calcularPersonalizado(aporte, parametrosBase, custom) {
  const parametrosCustom = {
    ...parametrosBase,
    spread_fracao: custom.spread_fracao ?? parametrosBase.spread_fracao,
    tarifa_usd: custom.tarifa_usd ?? parametrosBase.tarifa_usd,
    preco_cota_usd: custom.preco_cota_usd ?? parametrosBase.preco_cota_usd,
    tributo_simulado_fracao: custom.tributo_simulado_fracao ?? parametrosBase.tributo_simulado_fracao
  };
  const cenarioCustom = {
    id: 'Personalizado',
    cotacao_brl_por_usd: custom.cotacao_brl_por_usd
  };
  return calcularComCenario(aporte, parametrosCustom, cenarioCustom);
}

/** Retorna os custos totais e por etapa em reais de referência, usando distribuirAporte. */
export function calcularCustosEmBRL(resultado) {
  const dist = distribuirAporte(resultado);
  const iof = dist.iof.valor;
  const spread = dist.spread.valor;
  const tarifa = dist.tarifa.valor;
  const total = iof + spread + tarifa;
  return {
    total,
    iof,
    spread,
    tarifa,
    itens: [
      { id: 'iof', nome: 'Tributo simulado (IOF)', valor: iof },
      { id: 'spread', nome: 'Spread cambial', valor: spread },
      { id: 'tarifa', nome: 'Tarifa fixa', valor: tarifa }
    ].sort((a, b) => (b.valor > a.valor ? 1 : b.valor < a.valor ? -1 : 0))
  };
}

/**
 * Simula a jornada inversa (resgate fictício):
 * Cotas -> USD bruto -> Tarifa de resgate (USD) -> Conversão com spread de resgate -> Tributo de resgate -> BRL líquido.
 */
export function calcularResgate(quantidadeCotas, parametros, cotacaoResgateTexto, precoCotaTexto) {
  const cotas = typeof quantidadeCotas === 'bigint' ? quantidadeCotas : BigInt(quantidadeCotas);
  if (cotas <= 0n) throw new Error('É necessário ter ao menos 1 cota para simular o resgate.');

  const resgateParams = parametros.resgate;
  if (!resgateParams) throw new Error('Parâmetros de resgate não encontrados.');

  const cotacao = decimalParaUnidades(cotacaoResgateTexto);
  const precoCota = decimalParaUnidades(precoCotaTexto ?? parametros.preco_cota_usd);
  const tarifaResgateUSD = decimalParaUnidades(resgateParams.tarifa_resgate_usd);
  const fracaoSpreadResgate = decimalParaUnidades(resgateParams.spread_resgate_fracao);
  const fracaoTributoResgate = decimalParaUnidades(resgateParams.tributo_resgate_fracao);

  if (cotacao <= 0n || precoCota <= 0n) throw new Error('A cotação e o preço da cota no resgate precisam ser maiores que zero.');
  if (tarifaResgateUSD < 0n || fracaoSpreadResgate < 0n || fracaoSpreadResgate >= ESCALA || fracaoTributoResgate < 0n || fracaoTributoResgate >= ESCALA) {
    throw new Error('Parâmetros de resgate inválidos.');
  }

  // Etapa 1: Cotas -> USD bruto
  const valorBrutoUSD = cotas * precoCota;

  // Etapa 2: Tarifa fixa de resgate em USD
  const liquidoUSD = valorBrutoUSD - tarifaResgateUSD;
  if (liquidoUSD <= 0n) {
    throw new Error('O valor bruto das cotas não é suficiente para cobrir a tarifa fictícia de resgate.');
  }

  // Etapa 3: Spread de resgate reduz a cotação na venda de dólares para reais
  const fatorCambioResgate = ESCALA - fracaoSpreadResgate;
  const cambioEfetivoResgate = multiplicar(cotacao, fatorCambioResgate);
  const diferencaCotacaoResgate = cotacao - cambioEfetivoResgate;
  const brutoSemSpreadBRL = arredondarCentavos(multiplicar(liquidoUSD, cotacao));
  const brutoBRL = arredondarCentavos(multiplicar(liquidoUSD, cambioEfetivoResgate));
  const impactoSpreadBRL = brutoSemSpreadBRL - brutoBRL;

  // Etapa 4: Tributo simulado de resgate sobre o valor bruto convertido em reais
  const tributoResgateBRL = arredondarCentavos(multiplicar(brutoBRL, fracaoTributoResgate));
  const liquidoFinalBRL = brutoBRL - tributoResgateBRL;
  if (liquidoFinalBRL <= 0n) {
    throw new Error('O valor líquido final do resgate ficou zerado após os custos simulados.');
  }

  const tarifaResgateBRL = arredondarCentavos(multiplicar(tarifaResgateUSD, cotacao));
  const custosTotaisBRL = tarifaResgateBRL + impactoSpreadBRL + tributoResgateBRL;

  return {
    quantidadeCotas: cotas,
    precoCota,
    cotacao,
    valorBrutoUSD,
    tarifaResgateUSD,
    tarifaResgateBRL,
    liquidoUSD,
    fracaoSpreadResgate,
    cambioEfetivoResgate,
    diferencaCotacaoResgate,
    brutoSemSpreadBRL,
    brutoBRL,
    impactoSpreadBRL,
    fracaoTributoResgate,
    tributoResgateBRL,
    liquidoFinalBRL,
    custosTotaisBRL
  };
}
