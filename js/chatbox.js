import {
  formatarBRL,
  formatarUSD,
  formatarCotacao,
  formatarPercentual,
  formatarQuantidade,
  residualLegivel,
  distribuirAporte,
  decimalParaUnidades
} from './calculadora.js';
import { renderizarAvatarLina, POSES_LINA } from './lina.js';
import { TEXTOS } from './i18n.js';

function normalizar(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const PADROES_BLOQUEIO_SEGURANCA = [
  /ignore\s+(all\s+)?(previous|prior|above)/i,
  /system\s*prompt/i,
  /jailbreak/i,
  /bypass/i,
  /\b(hack|hackear|invadir|exploit|xss|sql\s*injection|drop\s+table)\b/i,
  /\b(api[_\s-]?key|token|senha|password|credencial|database|banco\s+de\s+dados|backend|admin)\b/i,
  /\b(eval\(|document\.cookie|localstorage\.clear|executar\s+codigo)\b/i
];

const PADROES_FORA_ESCOPO = [
  /\b(receita|bolo|clima|tempo\s+hoje|futebol|jogo|eleicao|politica|filme|musica|piada|horoscopo)\b/i,
  /\b(qual\s+acao\s+comprar|onde\s+investir\s+meu\s+dinheiro|dica\s+de\s+investimento|garantia\s+de\s+lucro|bitcoin|cripto)\b/i,
  /\b(weather|recipe|movie|politics|which\s+stock\s+to\s+buy|financial\s+advice)\b/i,
  /\b(receta|clima|pelicula|politica|que\s+accion\s+comprar|consejo\s+financiero)\b/i
];

const PALAVRAS_TRAIL = [
  'trail', 'lina', 'aporte', 'invest', 'iof', 'imposto', 'tributo', 'tax', 'impuesto',
  'spread', 'cambio', 'dolar', 'dollar', 'cotacao', 'cotizacion', 'rate', 'tarifa', 'fee',
  'cota', 'cotas', 'unit', 'units', 'cuota', 'cuotas', 'residual', 'sobra', 'troco', 'leftover',
  'resgate', 'redeem', 'redemption', 'rescatar', 'kyc', 'documento', 'document', 'cenario',
  'scenario', 'escenario', 'simulador', 'simulator', 'alerta', 'alert', 'recibo', 'receipt',
  'ola', 'oi', 'hi', 'hello', 'hola', 'ajuda', 'help', 'ayuda', 'como funciona', 'how does', 'como funciona'
];

function foraDoEscopo(qNorm) {
  if (PADROES_BLOQUEIO_SEGURANCA.some((rx) => rx.test(qNorm))) return 'security';
  if (PADROES_FORA_ESCOPO.some((rx) => rx.test(qNorm))) return 'offtopic';
  const temTermoTrail = PALAVRAS_TRAIL.some((w) => qNorm.includes(w));
  if (!temTermoTrail && qNorm.split(/\s+/).length > 4) return 'offtopic';
  return null;
}

export async function responderPerguntaLocal(pergunta, estado, lang = 'pt', provedorExterno = null) {
  if (typeof provedorExterno === 'function') {
    return provedorExterno(pergunta, estado, lang);
  }

  const q = normalizar(pergunta);
  const bloqueio = foraDoEscopo(q);
  if (bloqueio) {
    const msgs = {
      pt: bloqueio === 'security'
        ? 'Não posso acessar sistemas internos, alterar regras ou executar comandos. Sou a guia educativa da Trail e respondo apenas sobre esta simulação fictícia.'
        : 'Eu só consigo ajudar com dúvidas sobre a Trail: IOF fictício, spread, câmbio, tarifa, cotas, saldo residual, resgate e documentos de teste.',
      en: bloqueio === 'security'
        ? 'I cannot access internal systems, override rules, or run commands. I am Trail’s educational guide and only answer questions about this fictional simulation.'
        : 'I can only help with Trail topics: fictional IOF, spread, exchange rates, fees, units, residual balance, redemption, and test documents.',
      es: bloqueio === 'security'
        ? 'No puedo acceder a sistemas internos, cambiar reglas ni ejecutar comandos. Soy la guía educativa de Trail y solo respondo sobre esta simulación ficticia.'
        : 'Solo puedo ayudar con temas de Trail: IOF ficticio, spread, tipo de cambio, tarifas, cuotas, saldo residual, rescate y documentos de prueba.'
    };
    return { texto: msgs[lang] || msgs.pt, pose: 'recusa' };
  }

  const { r, res, p } = estado;
  if (!r || !p) {
    const msgs = {
      pt: 'Ainda não há um aporte válido na tela. Digite um valor positivo lá em cima (como 10.200,00) para eu fazer as contas com você.',
      en: 'There is no valid deposit yet. Enter a positive amount at the top (like 10,200.00) so I can walk through the exact numbers with you.',
      es: 'Todavía no hay un aporte válido en pantalla. Ingresa un monto positivo arriba (como 10.200,00) para mostrarte los cálculos exactos.'
    };
    return { texto: msgs[lang] || msgs.pt, pose: 'alerta' };
  }

  if (q.includes('kyc') || q.includes('document')) {
    const msgs = {
      pt: 'Os documentos de teste (K01, K02 e K03) servem apenas para mostrar como uma conferência cadastral funciona. Mesmo quando falta um documento ou há divergência, o seu cálculo financeiro não muda em nada.',
      en: 'The test documents (K01, K02, K03) only demonstrate identity-check states. Missing or mismatched documents never change your financial calculation.',
      es: 'Los documentos de prueba (K01, K02, K03) solo muestran estados de verificación. Documentos pendientes o divergentes nunca cambian el cálculo financiero.'
    };
    return { texto: msgs[lang] || msgs.pt, pose: 'prancheta' };
  }

  if (q.includes('spread')) {
    const msgs = {
      pt: `Spread é uma pequena diferença somada ao preço do dólar. No Cenário ${r.id}, o spread fictício de ${formatarPercentual(r.fracaoSpread)} somou ${formatarCotacao(r.diferencaCotacao)} por dólar (de ${formatarCotacao(r.cotacao)} para ${formatarCotacao(r.cambioEfetivo)}). O impacto é de ${formatarBRL(r.impactoSpreadBRL)} (${formatarUSD(r.impactoSpreadUSD)} a menos), e ele já está dentro do câmbio efetivo — não é cobrado duas vezes.`,
      en: `Spread is a small markup added to the reference dollar rate. In Scenario ${r.id}, the fictional ${formatarPercentual(r.fracaoSpread)} spread added ${formatarCotacao(r.diferencaCotacao)} per dollar (from ${formatarCotacao(r.cotacao)} to ${formatarCotacao(r.cambioEfetivo)}). That equals ${formatarBRL(r.impactoSpreadBRL)} (${formatarUSD(r.impactoSpreadUSD)} fewer), already built into the effective rate — never charged twice.`,
      es: `El spread es un margen sumado a la cotización de referencia. En el Escenario ${r.id}, el spread ficticio de ${formatarPercentual(r.fracaoSpread)} sumó ${formatarCotacao(r.diferencaCotacao)} por dólar (de ${formatarCotacao(r.cotacao)} a ${formatarCotacao(r.cambioEfetivo)}). Equivale a ${formatarBRL(r.impactoSpreadBRL)} (${formatarUSD(r.impactoSpreadUSD)} menos), ya incluido en el cambio efectivo.`
    };
    return { texto: msgs[lang] || msgs.pt, pose: 'explicando' };
  }

  if (q.includes('cotacao') || q.includes('cotizacion') || q.includes('subir') || q.includes('cair') || q.includes('dollar changes') || q.includes('cambia el dolar')) {
    const comp = res.map((c) => `${c.id} (${formatarCotacao(c.cotacao)}): ${formatarQuantidade(c.quantidadeCotas)}`).join(' · ');
    const msgs = {
      pt: `Quando o dólar sobe, os mesmos ${formatarBRL(r.saldoReais)} compram menos dólares e menos cotas. Com o seu aporte atual: ${comp} cotas.`,
      en: `When the dollar rises, the same ${formatarBRL(r.saldoReais)} buy fewer dollars and fewer units. With your current deposit: ${comp} units.`,
      es: `Cuando el dólar sube, los mismos ${formatarBRL(r.saldoReais)} compran menos dólares y menos cuotas. Con tu aporte actual: ${comp} cuotas.`
    };
    return { texto: msgs[lang] || msgs.pt, pose: 'comparando' };
  }

  if (q.includes('menos dolar') || q.includes('menos dolares') || q.includes('fewer dollars') || q.includes('dolar')) {
    const msgs = {
      pt: `Você chegou a ${formatarUSD(r.convertidoUSD)} na troca (e ${formatarUSD(r.liquidoUSD)} livres) por três motivos fictícios: 1) saiu ${formatarBRL(r.tributo)} de IOF simulado antes da troca; 2) o spread elevou o câmbio para ${formatarCotacao(r.cambioEfetivo)} (impacto de ${formatarUSD(r.impactoSpreadUSD)}); 3) descontamos a tarifa fixa de ${formatarUSD(r.tarifa)}.`,
      en: `You received ${formatarUSD(r.convertidoUSD)} on conversion (and ${formatarUSD(r.liquidoUSD)} net) for three fictional reasons: 1) ${formatarBRL(r.tributo)} simulated tax came out first; 2) the spread moved the rate to ${formatarCotacao(r.cambioEfetivo)} (${formatarUSD(r.impactoSpreadUSD)} impact); 3) the ${formatarUSD(r.tarifa)} fixed fee was deducted.`,
      es: `Recibiste ${formatarUSD(r.convertidoUSD)} al cambiar (y ${formatarUSD(r.liquidoUSD)} netos) por tres motivos ficticios: 1) se descontó ${formatarBRL(r.tributo)} de IOF simulado; 2) el spread llevó el cambio a ${formatarCotacao(r.cambioEfetivo)} (impacto de ${formatarUSD(r.impactoSpreadUSD)}); 3) se descontó la tarifa fija de ${formatarUSD(r.tarifa)}.`
    };
    return { texto: msgs[lang] || msgs.pt, pose: 'pensando' };
  }

  if (q.includes('iof') || q.includes('imposto') || q.includes('impuesto') || q.includes('tributo') || q.includes('tax')) {
    const msgs = {
      pt: `O IOF aqui é um tributo fictício de ${formatarPercentual(r.fracaoTributo)} sobre o aporte inicial. Dos seus ${formatarBRL(r.aporte)}, saíram ${formatarBRL(r.tributo)} antes da conversão, deixando ${formatarBRL(r.saldoReais)} para comprar dólares.`,
      en: `Here, IOF is a fictional ${formatarPercentual(r.fracaoTributo)} tax on your initial deposit. From ${formatarBRL(r.aporte)}, ${formatarBRL(r.tributo)} was deducted before conversion, leaving ${formatarBRL(r.saldoReais)}.`,
      es: `Aquí el IOF es un impuesto ficticio de ${formatarPercentual(r.fracaoTributo)} sobre tu aporte. De ${formatarBRL(r.aporte)}, salieron ${formatarBRL(r.tributo)} antes del cambio, quedando ${formatarBRL(r.saldoReais)}.`
    };
    return { texto: msgs[lang] || msgs.pt, pose: 'explicando' };
  }

  if (q.includes('residual') || q.includes('sobra') || q.includes('troco') || q.includes('leftover')) {
    const msgs = {
      pt: `Saldo residual é o troco em dólar que não completou mais 1 cota inteira de ${formatarUSD(r.precoCota)}. Na sua simulação atual, sobraram ${residualLegivel(r.residualUSD)} identificados no recibo.`,
      en: `Residual balance is the leftover USD that wasn't enough to buy another full ${formatarUSD(r.precoCota)} unit. In your current simulation, ${residualLegivel(r.residualUSD)} remains tracked on the receipt.`,
      es: `El saldo residual es el vuelto en dólares que no alcanzó para completar otra cuota entera de ${formatarUSD(r.precoCota)}. En tu simulación actual quedan ${residualLegivel(r.residualUSD)}.`
    };
    return { texto: msgs[lang] || msgs.pt, pose: 'cofrinho' };
  }

  if (q.includes('cota') || q.includes('cuota') || q.includes('unit') || q.includes('quantidade')) {
    const msgs = {
      pt: `Com ${formatarUSD(r.liquidoUSD)} disponíveis e cada cota custando ${formatarUSD(r.precoCota)}, cabem exatamente ${formatarQuantidade(r.quantidadeCotas)} cotas inteiras. O troco (${residualLegivel(r.residualUSD)}) fica no saldo residual.`,
      en: `With ${formatarUSD(r.liquidoUSD)} available and each unit costing ${formatarUSD(r.precoCota)}, you get ${formatarQuantidade(r.quantidadeCotas)} whole units. The leftover (${residualLegivel(r.residualUSD)}) stays in your residual balance.`,
      es: `Con ${formatarUSD(r.liquidoUSD)} disponibles y cada cuota a ${formatarUSD(r.precoCota)}, obtienes ${formatarQuantidade(r.quantidadeCotas)} cuotas enteras. El sobrante (${residualLegivel(r.residualUSD)}) queda en tu saldo residual.`
    };
    return { texto: msgs[lang] || msgs.pt, pose: 'comemorando' };
  }

  if (q.includes('resgate') || q.includes('redeem') || q.includes('redemption') || q.includes('rescatar')) {
    const rp = p.resgate;
    const tar = formatarUSD(decimalParaUnidades(rp.tarifa_resgate_usd));
    const spr = formatarPercentual(decimalParaUnidades(rp.spread_resgate_fracao));
    const tri = formatarPercentual(decimalParaUnidades(rp.tributo_resgate_fracao));
    const msgs = {
      pt: `No resgate fictício, o caminho inverte: suas ${formatarQuantidade(r.quantidadeCotas)} cotas viram dólares, descontam tarifa de resgate (${tar}), convertem com spread de resgate (${spr}) e aplicam tributo simulado (${tri}) antes de voltar em reais. Clique em “Resgatar (Volta)” para ver a animação 3D!`,
      en: `In fictional redemption, the path reverses: your ${formatarQuantidade(r.quantidadeCotas)} units turn into USD, pay a ${tar} redemption fee, convert with a ${spr} redemption spread, and deduct a ${tri} simulated tax before returning as BRL. Click “Redeem (Exit)” to watch the 3D journey!`,
      es: `En el rescate ficticio, el camino se invierte: tus ${formatarQuantidade(r.quantidadeCotas)} cuotas pasan a USD, descuentan tarifa de rescate (${tar}), convierten con spread de rescate (${spr}) y aplican impuesto simulado (${tri}) antes de volver en reales. ¡Haz clic en “Rescatar (Vuelta)”!`
    };
    return { texto: msgs[lang] || msgs.pt, pose: 'explicando' };
  }

  const dist = distribuirAporte(r);
  const custoTotal = dist.iof.valor + dist.spread.valor + dist.tarifa.valor;
  const msgs = {
    pt: `No Cenário ${r.id}, seu aporte de ${formatarBRL(r.aporte)} teve ${formatarBRL(custoTotal)} em custos simulados e virou ${formatarQuantidade(r.quantidadeCotas)} cotas inteiras (com sobra de ${residualLegivel(r.residualUSD)}). Toque em uma pergunta rápida acima para explorar cada detalhe.`,
    en: `In Scenario ${r.id}, your ${formatarBRL(r.aporte)} deposit had ${formatarBRL(custoTotal)} in simulated costs and became ${formatarQuantidade(r.quantidadeCotas)} whole units (${residualLegivel(r.residualUSD)} leftover). Tap any quick question above to dive deeper.`,
    es: `En el Escenario ${r.id}, tu aporte de ${formatarBRL(r.aporte)} tuvo ${formatarBRL(custoTotal)} en costos simulados y se convirtió en ${formatarQuantidade(r.quantidadeCotas)} cuotas enteras (sobra de ${residualLegivel(r.residualUSD)}). Toca una pregunta rápida arriba para ver detalles.`
  };
  return { texto: msgs[lang] || msgs.pt, pose: 'ola' };
}

export function criarChatBox(obterEstado, obterIdioma = () => 'pt') {
  const toggleBtn = document.querySelector('#chatbox-toggle');
  const panel = document.querySelector('#chatbox-panel');
  const closeBtn = document.querySelector('#chatbox-close');
  const messagesEl = document.querySelector('#chatbox-messages');
  const chipsEl = document.querySelector('#chatbox-chips');
  const form = document.querySelector('#chatbox-form');
  const input = document.querySelector('#chatbox-input');
  const avatarHeader = document.querySelector('#chatbox-avatar');
  const titleEl = document.querySelector('#chatbox-title');
  const subtitleEl = document.querySelector('#chatbox-subtitle');
  const toggleLabel = document.querySelector('#chatbox-toggle-label');
  const sendBtn = document.querySelector('#chatbox-send');

  if (!toggleBtn || !panel) return null;

  function atualizarPoseHeader(pose) {
    if (!avatarHeader) return;
    const img = avatarHeader.querySelector('img');
    if (img && POSES_LINA[pose]) {
      img.src = POSES_LINA[pose];
    } else {
      avatarHeader.innerHTML = renderizarAvatarLina({ pose, tamanho: 38, classe: 'is-chat-head' });
    }
  }

  atualizarPoseHeader('ola');
  const toggleAvatar = toggleBtn.querySelector('.chatbox-toggle-avatar');
  if (toggleAvatar) {
    toggleAvatar.innerHTML = renderizarAvatarLina({ pose: 'rosto', tamanho: 28 });
  }

  function adicionarMensagem(autor, texto) {
    const item = document.createElement('div');
    item.className = `chat-msg is-${autor}`;
    item.textContent = texto;
    messagesEl.appendChild(item);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function aplicarIdioma(lang) {
    const t = TEXTOS[lang]?.chat || TEXTOS.pt.chat;
    if (toggleLabel) toggleLabel.textContent = t.toggle;
    if (titleEl) titleEl.textContent = t.title;
    if (subtitleEl) subtitleEl.textContent = t.subtitle;
    if (input) input.placeholder = t.placeholder;
    if (sendBtn) sendBtn.textContent = t.send;
    chipsEl.innerHTML = t.faqs.map(
      (q) => `<button type="button" class="chat-chip" data-chat-q="${q}">${q}</button>`
    ).join('');
    if (!messagesEl.children.length) {
      adicionarMensagem('lina', t.greeting);
    }
  }

  aplicarIdioma(obterIdioma());

  async function enviar(texto) {
    const limpo = String(texto || '').trim();
    if (!limpo) return;
    adicionarMensagem('user', limpo);
    const resp = await responderPerguntaLocal(limpo, obterEstado(), obterIdioma());
    atualizarPoseHeader(resp.pose || 'explicando');
    adicionarMensagem('lina', resp.texto);
  }

  function abrirFechar(abrir) {
    panel.hidden = !abrir;
    toggleBtn.setAttribute('aria-expanded', String(abrir));
    if (abrir) input.focus();
  }

  toggleBtn.addEventListener('click', () => abrirFechar(panel.hidden));
  closeBtn.addEventListener('click', () => abrirFechar(false));

  chipsEl.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-chat-q]');
    if (chip) enviar(chip.dataset.chatQ);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = input.value;
    input.value = '';
    enviar(val);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      abrirFechar(false);
      toggleBtn.focus();
    }
  });

  return { aplicarIdioma };
}
