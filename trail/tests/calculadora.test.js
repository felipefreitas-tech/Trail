import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  decimalParaUnidades,
  lerAporte,
  lerDecimalFlexivel,
  calcularOperacao,
  calcularTodosCenarios,
  calcularPersonalizado,
  calcularCustosEmBRL,
  calcularResgate,
  conferirExemplos,
  distribuirAporte,
  formatarBRL,
  formatarUSD,
  residualLegivel
} from '../js/calculadora.js';

const parametros = JSON.parse(
  readFileSync(resolve(process.cwd(), 'data/parametros.json'), 'utf8')
);

test('Cenários A, B e C conferem exatamente com os valores esperados do JSON', () => {
  const checks = conferirExemplos(parametros);
  assert.equal(checks.length, 3);
  for (const item of checks) {
    assert.equal(item.ok, true, `Cenário ${item.id} falhou em: ${item.falhas.join(', ')}`);
  }
});

test('Cenário A (R$ 5,00/USD) com aporte base de R$ 10.200,00 e impacto do spread de R$ 198,00', () => {
  const aporte = lerAporte('10.200,00');
  const r = calcularOperacao(aporte, parametros, 'A');
  assert.equal(r.tributo, decimalParaUnidades('102.00'));
  assert.equal(r.saldoReais, decimalParaUnidades('10098.00'));
  assert.equal(r.cambioEfetivo, decimalParaUnidades('5.10'));
  assert.equal(r.diferencaCotacao, decimalParaUnidades('0.10'));
  assert.equal(r.convertidoSemSpreadUSD, decimalParaUnidades('2019.60'));
  assert.equal(r.convertidoUSD, decimalParaUnidades('1980.00'));
  assert.equal(r.impactoSpreadUSD, decimalParaUnidades('39.60'));
  assert.equal(r.impactoSpreadBRL, decimalParaUnidades('198.00'));
  assert.equal(r.liquidoUSD, decimalParaUnidades('1970.00'));
  assert.equal(r.quantidadeCotas, 197n);
  assert.equal(r.residualUSD, 0n);
});

test('Cenário B (R$ 5,50/USD) com aporte base de R$ 10.200,00 e impacto do spread de R$ 198,00', () => {
  const aporte = lerAporte('10200.00');
  const r = calcularOperacao(aporte, parametros, 'B');
  assert.equal(r.tributo, decimalParaUnidades('102.00'));
  assert.equal(r.saldoReais, decimalParaUnidades('10098.00'));
  assert.equal(r.cambioEfetivo, decimalParaUnidades('5.61'));
  assert.equal(r.diferencaCotacao, decimalParaUnidades('0.11'));
  assert.equal(r.convertidoSemSpreadUSD, decimalParaUnidades('1836.00'));
  assert.equal(r.convertidoUSD, decimalParaUnidades('1800.00'));
  assert.equal(r.impactoSpreadUSD, decimalParaUnidades('36.00'));
  assert.equal(r.impactoSpreadBRL, decimalParaUnidades('198.00'));
  assert.equal(r.liquidoUSD, decimalParaUnidades('1790.00'));
  assert.equal(r.quantidadeCotas, 179n);
  assert.equal(r.residualUSD, 0n);
});

test('Cenário C (R$ 5,25/USD) arredonda cotas para baixo e preserva saldo residual', () => {
  const aporte = lerAporte('10.200,00');
  const r = calcularOperacao(aporte, parametros, 'C');
  assert.equal(r.tributo, decimalParaUnidades('102.00'));
  assert.equal(r.saldoReais, decimalParaUnidades('10098.00'));
  assert.equal(r.cambioEfetivo, decimalParaUnidades('5.355'));
  assert.equal(r.impactoSpreadBRL, decimalParaUnidades('198.00'));
  assert.equal(r.quantidadeCotas, 187n);
  assert.equal(formatarUSD(r.residualUSD), 'US$ 5,71');
});

test('Aportes com casas decimais mantêm precisão BigInt e soma exata em distribuirAporte', () => {
  const aporte = lerAporte('1.234,56');
  const r = calcularOperacao(aporte, parametros, 'A');
  // 1% de 1234.56 = 12.3456 -> arredonda metade para cima -> 12.35
  assert.equal(r.tributo, decimalParaUnidades('12.35'));
  assert.equal(r.saldoReais, decimalParaUnidades('1222.21'));

  const dist = distribuirAporte(r);
  const soma = dist.cotas.valor + dist.sobra.valor + dist.tarifa.valor + dist.iof.valor + dist.spread.valor;
  assert.equal(soma, aporte);
});

test('Diferentes alíquotas de tributo e spread no simulador personalizado', () => {
  const aporte = lerAporte('10.000,00');
  const r = calcularPersonalizado(aporte, parametros, {
    cotacao_brl_por_usd: '4.00',
    spread_fracao: '0.05',
    tarifa_usd: '25.00',
    preco_cota_usd: '50.00',
    tributo_simulado_fracao: '0.02'
  });
  // tributo = 200.00, saldo = 9800.00
  // cambioEfetivo = 4.00 * 1.05 = 4.20
  // convertidoSemSpread = 9800 / 4.00 = 2450.00
  // convertidoUSD = 9800 / 4.20 = 2333.333333333333
  // liquidoUSD = 2308.333333333333 -> 46 cotas de $50 ($2300) + residual $8.333333333333
  assert.equal(r.tributo, decimalParaUnidades('200.00'));
  assert.equal(r.cambioEfetivo, decimalParaUnidades('4.20'));
  assert.equal(r.quantidadeCotas, 46n);
  assert.equal(formatarUSD(r.residualUSD), 'US$ 8,33');
});

test('Saldo residual menor que meio centavo é sinalizado corretamente', () => {
  const pequeno = decimalParaUnidades('0.004');
  assert.equal(residualLegivel(pequeno), 'US$ 0,00 (menos de US$ 0,01)');
});

test('Entradas inválidas, zero, negativas e saldo insuficiente para tarifa lançam erros claros', () => {
  assert.throws(() => lerAporte(''), /Digite o valor/);
  assert.throws(() => lerAporte('abc'), /Use apenas números/);
  assert.throws(() => lerAporte('0'), /maior que zero/);
  assert.throws(() => lerAporte('0,00'), /maior que zero/);
  assert.throws(() => lerAporte('-100,00'), /Use apenas números/);
  assert.throws(() => lerAporte('100,123'), /Use apenas números/);

  const pequeno = lerAporte('10,00');
  assert.throws(() => calcularOperacao(pequeno, parametros, 'A'), /não é suficiente para cobrir a tarifa/);

  assert.throws(() => calcularPersonalizado(lerAporte('1000,00'), parametros, {
    cotacao_brl_por_usd: '0',
    spread_fracao: '0.02',
    tarifa_usd: '10.00',
    preco_cota_usd: '10.00'
  }), /maiores que zero/);

  assert.throws(() => calcularPersonalizado(lerAporte('1000,00'), parametros, {
    cotacao_brl_por_usd: '5.00',
    spread_fracao: '0.02',
    tarifa_usd: '10.00',
    preco_cota_usd: '-5.00'
  }), /maiores que zero/);
});

test('Valores extremos razoáveis preservam precisão BigInt sem erro de ponto flutuante', () => {
  const grande = lerAporte('10.000.000,00');
  const r = calcularOperacao(grande, parametros, 'A');
  assert.equal(r.tributo, decimalParaUnidades('100000.00'));
  assert.equal(r.saldoReais, decimalParaUnidades('9900000.00'));
  assert.equal(r.quantidadeCotas, 194116n);
  const dist = distribuirAporte(r);
  const soma = dist.cotas.valor + dist.sobra.valor + dist.tarifa.valor + dist.iof.valor + dist.spread.valor;
  assert.equal(soma, grande);
});

test('calcularCustosEmBRL soma exatamente IOF + spread + tarifa', () => {
  const aporte = lerAporte('10.200,00');
  const r = calcularOperacao(aporte, parametros, 'A');
  const custos = calcularCustosEmBRL(r);
  assert.equal(custos.iof, decimalParaUnidades('102.00'));
  assert.equal(custos.spread, decimalParaUnidades('198.00'));
  assert.equal(custos.tarifa, decimalParaUnidades('50.00'));
  assert.equal(custos.total, decimalParaUnidades('350.00'));
  assert.equal(formatarBRL(custos.total), 'R$ 350,00');
});

test('calcularResgate executa jornada inversa com parâmetros específicos de resgate', () => {
  // 197 cotas * $10 = $1.970,00 bruto
  // - $12,00 tarifa de resgate = $1.958,00 líquido USD
  // Cotação R$ 5,00 com spread de resgate 2,5% -> câmbio efetivo R$ 4,875 (arredonda na exibição, exato no motor)
  // Bruto BRL = 1958 * 4.875 = R$ 9.545,25
  // Tributo resgate 1,5% = 9545.25 * 0.015 = 143.17875 -> R$ 143,18
  // Líquido final BRL = 9545.25 - 143.18 = R$ 9.402,07
  const res = calcularResgate(197n, parametros, '5.00');
  assert.equal(res.valorBrutoUSD, decimalParaUnidades('1970.00'));
  assert.equal(res.liquidoUSD, decimalParaUnidades('1958.00'));
  assert.equal(res.cambioEfetivoResgate, decimalParaUnidades('4.875'));
  assert.equal(res.brutoBRL, decimalParaUnidades('9545.25'));
  assert.equal(res.tributoResgateBRL, decimalParaUnidades('143.18'));
  assert.equal(res.liquidoFinalBRL, decimalParaUnidades('9402.07'));

  assert.throws(() => calcularResgate(0n, parametros, '5.00'), /ao menos 1 cota/);
  assert.throws(() => calcularResgate(1n, parametros, '5.00'), /não é suficiente para cobrir a tarifa/);
});

test('lerDecimalFlexivel aceita formatos brasileiros e internacionais', () => {
  assert.equal(lerDecimalFlexivel('5,25', 'Cotação'), decimalParaUnidades('5.25'));
  assert.equal(lerDecimalFlexivel('1.234,50', 'Limite'), decimalParaUnidades('1234.50'));
  assert.equal(lerDecimalFlexivel('0', 'Tarifa', { permitirZero: true }), 0n);
});

test('calcularTodosCenarios retorna A, B e C na ordem do JSON', () => {
  const todos = calcularTodosCenarios(lerAporte('10.200,00'), parametros);
  assert.deepEqual(todos.map((x) => x.id), ['A', 'B', 'C']);
});
