# Trail — Entenda o caminho do seu dinheiro

Protótipo web didático para demonstrar, de forma visual e reproduzível, como um aporte fictício em reais passa por um tributo simulado, pela conversão cambial com spread, por uma tarifa fixa em dólar e chega a uma quantidade inteira de cotas — além da jornada inversa de resgate.

> **Aviso:** todos os parâmetros, cotações, custos, pessoas e documentos deste projeto são **FICTÍCIOS**. A Trail não consulta cotação real, não oferece recomendação financeira e não executa câmbio ou investimento.

## 1. Experiência do usuário

A interface foi pensada para quem não conhece investimentos ou câmbio:

- A pessoa informa **somente um valor** na jornada principal: o aporte em reais.
- A simulação apresenta uma etapa por vez, em uma sequência guiada com cena 3D (Three.js + GSAP, com fallback em CSS 3D).
- Entradas inválidas limpam imediatamente resultados anteriores, ocultam o recibo desatualizado e reiniciam a cena 3D até que um aporte válido seja informado.
- **Assistente Lina no recibo:** representação visual temporária (substituível por PNG definitivo) com balões de fala contextuais em todas as linhas do recibo e leitura em áudio via `speechSynthesis` (sem reprodução automática, com interrupção de fala simultânea e fallback discreto se não suportado).
- **Transparência do spread:** o recibo explicita cotação de referência, percentual do spread, acréscimo em R$/US$, câmbio efetivo, impacto financeiro em BRL e USD (R$ 198,00 no aporte-base nos cenários A, B e C) e deixa claro que o spread já está no câmbio efetivo e **não** é descontado novamente.
- **Comparação de cenários A, B e C** com o mesmo aporte.
- **Módulos exploratórios separados:** simulador *"E se fosse diferente?"* (com recálculo automático sem alterar `data/parametros.json`) e *Alerta de custo máximo* (consciência de custos em BRL, sem bloquear ou alterar cálculos).
- **Jornada inversa 3D (Resgate):** demonstra cotas → USD bruto → tarifa de resgate → conversão com spread de resgate → tributo de resgate → BRL líquido, com parâmetros fictícios exclusivos de resgate.
- **ChatBox local da Lina:** responde dúvidas frequentes usando os parâmetros e resultados atuais da simulação, sem conexão externa de IA.
- **Compartilhamento de recibo:** gera link estático com aporte, cenário e versão das regras (nunca inclui documentos KYC ou dados pessoais).
- **Área KYC separada:** casos K01, K02 e K03 com documentos fictícios consistentes (`TESTE-001` / `TESTE-002`) que nunca alteram os cálculos financeiros.

## 2. Identidade visual

- Verde escuro `#10362b`: confiança, estrutura e elementos principais.
- Creme `#EEE6D9`: fundo acolhedor e confortável para leitura.
- Vermelho `#E53828`: destaque pontual, custos e chamadas de atenção.
- Suporte responsivo para desktop e celular, navegação por teclado, `aria-live`, `Escape` para fechar balões/chat e `prefers-reduced-motion`.

## 3. Como executar

O projeto carrega `data/parametros.json` usando `fetch`. Por isso, abra-o por um servidor HTTP local:

```bash
python -m http.server 8000
```

Depois acesse `http://localhost:8000`.

## 4. Testes automatizados (Node.js nativo)

Os testes financeiros usam `node:test` e `node:assert/strict`, sem dependências externas. Execute:

```bash
node --test tests/*.test.js
```

Ou, se o npm estiver habilitado no ambiente:

```bash
npm test
```

A suíte verifica cenários A, B e C, impacto do spread de R$ 198,00, aportes decimais, alíquotas personalizadas, arredondamento para baixo, saldos residuais (inclusive menores que US$ 0,01), saldo insuficiente para tarifas, entradas zero/negativas/inválidas, cotações e preços inválidos, valores extremos com `BigInt`, alocação exata de custos em BRL e cálculos de resgate.

## 5. Estrutura de arquivos

```text
trail/
├── index.html
├── package.json
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   ├── calculadora.js
│   ├── cena3d.js
│   ├── recibo.js
│   ├── lina.js
│   ├── simulador.js
│   ├── resgate.js
│   ├── chatbox.js
│   └── compartilhar.js
├── data/
│   └── parametros.json
├── documentos/
│   ├── ficha-cadastral.md
│   ├── comprovante-endereco.md
│   ├── comprovante-endereco-beta.md
│   └── origem-recursos.md
├── docs/
│   └── roteiro-teste-usabilidade.md
├── tests/
│   └── calculadora.test.js
└── README.md
```

## 6. Regras do cálculo e arredondamento

### Entrada (compra fictícia de cotas)
1. Calcular o tributo simulado (`1%`) sobre o aporte em reais e arredondar para centavos (metade para cima).
2. Subtrair o tributo do aporte para obter o saldo em reais.
3. Aplicar o spread (`2%`) à cotação de referência: `câmbio efetivo = cotação × (1 + spread)`.
4. Dividir o saldo em reais pelo câmbio efetivo (mantendo precisão `BigInt` de 12 casas decimais).
5. Subtrair a tarifa fixa em dólares (`US$ 10,00`).
6. Dividir o saldo líquido pelo preço unitário da cota (`US$ 10,00`) e arredondar a quantidade **para baixo** (divisão inteira).
7. Exibir o saldo residual em dólares no recibo.

### Resgate (jornada inversa fictícia)
Parâmetros fictícios exclusivos em `data/parametros.json` (`resgate`):
- Tarifa de resgate: `US$ 12,00`
- Spread de resgate: `2,5%` (reduz a cotação na venda de dólares: `cotação × (1 − spread_resgate)`)
- Tributo simulado de resgate: `1,5%` sobre o valor bruto convertido em reais

## 7. Resultados de conferência do aporte-base (R$ 10.200,00)

| Etapa | Cenário A | Cenário B | Cenário C |
|---|---:|---:|---:|
| Tributo simulado (1%) | R$ 102,00 | R$ 102,00 | R$ 102,00 |
| Saldo em reais | R$ 10.098,00 | R$ 10.098,00 | R$ 10.098,00 |
| Cotação de referência | R$ 5,00 | R$ 5,50 | R$ 5,25 |
| Câmbio efetivo (spread 2%) | R$ 5,10 | R$ 5,61 | R$ 5,36 (exato: 5,355) |
| Impacto do spread (BRL / USD) | R$ 198,00 / US$ 39,60 | R$ 198,00 / US$ 36,00 | R$ 198,00 / US$ 37,71 |
| Conversão | US$ 1.980,00 | US$ 1.800,00 | US$ 1.885,71 |
| Tarifa fixa | US$ 10,00 | US$ 10,00 | US$ 10,00 |
| Saldo líquido | US$ 1.970,00 | US$ 1.790,00 | US$ 1.875,71 |
| Preço por cota | US$ 10,00 | US$ 10,00 | US$ 10,00 |
| Cotas inteiras | 197 | 179 | 187 |
| Saldo residual | US$ 0,00 | US$ 0,00 | US$ 5,71 |

## 8. Limitações do protótipo e ações externas pendentes

- Protótipo front-end estático: sem backend, banco de dados, autenticação ou cotações reais.
- **Imagem da Lina:** não havia PNG da personagem no repositório; foi criada uma representação visual temporária em SVG (`js/lina.js`) pronta para substituição quando a arte definitiva for fornecida.
- **Teste de usabilidade:** o roteiro está pronto em [docs/roteiro-teste-usabilidade.md](docs/roteiro-teste-usabilidade.md), mas ainda precisa ser aplicado com participantes reais.
- **Áudio da Lina:** depende do suporte do navegador à API nativa `speechSynthesis`.
