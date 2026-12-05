# Roteiro de Teste de Usabilidade — Trail (FICTÍCIO)

> **Aviso de transparência:** Este roteiro foi preparado para aplicação futura com pessoas reais que não tenham familiaridade com investimentos. **Nenhum teste com participantes humanos foi executado até o momento** e nenhum resultado ou participante foi fabricado.

## Objetivo do teste
Avaliar se uma pessoa sem experiência prévia em investimentos ou câmbio consegue compreender, usando apenas a narrativa e os recursos da Trail, para onde vai o dinheiro em uma simulação fictícia de aporte internacional.

## Perfil sugerido de participante
- Pessoa adulta sem experiência prévia em câmbio ou investimentos no exterior.
- Duração estimada: 10 a 15 minutos.

## Preparação antes de iniciar
1. Abrir a aplicação Trail em servidor local (`http://localhost:8000`).
2. Confirmar que o campo inicial está com um valor padrão (ou solicitar que a pessoa digite um valor como `10.200,00`).
3. Explicar que todos os valores, taxas e documentos são **fictícios** e que não há respostas "certas ou erradas" — o que está sendo testado é a clareza da interface.

---

## Tarefas e Perguntas de Compreensão

Peça ao participante para percorrer a jornada principal, abrir o recibo e responder em voz alta:

1. **Quanto você informou inicialmente?**
   - *O que observar:* A pessoa identifica facilmente o valor de entrada em reais (BRL)?
2. **Quanto foi descontado?**
   - *O que observar:* A pessoa percebe os descontos ao longo do caminho (tributo simulado, impacto do spread e tarifa fixa)?
3. **Quanto virou dólar (USD)?**
   - *O que observar:* A pessoa distingue o valor convertido do valor inicial em reais e do saldo líquido após a tarifa?
4. **Qual foi o impacto do spread?**
   - *O que observar:* A pessoa entende que o spread aumentou o preço por dólar (câmbio efetivo), quanto isso custou em reais e dólares, e que não é cobrado uma segunda vez?
5. **Quanto custou cada etapa?**
   - *O que observar:* A pessoa consegue localizar o custo de cada etapa na jornada, no mapa final ou no recibo (inclusive usando os balões da Lina)?
6. **Quantas cotas você recebeu?**
   - *O que observar:* A pessoa encontra a quantidade inteira final de cotas e entende por que foi arredondada para baixo?
7. **Sobrou algum valor? Onde isso aparece?**
   - *O que observar:* A pessoa identifica o saldo residual em dólares na etapa 6, no mapa final ou na linha de saldo residual do recibo?

### Tarefas exploratórias adicionais (opcional)
- Pedir para abrir um balão da **Lina** no recibo e testar o botão de **áudio** (se disponível no navegador).
- Pedir para comparar os cenários A, B e C, ou alterar um parâmetro em **"E se fosse diferente?"**.
- Pedir para observar a seção de **Documentos (KYC)** e confirmar se ela entende que pendências documentais não mudam o cálculo financeiro.

---

## Ficha de Registro da Sessão (preencher durante o teste real)

| Campo | Registro |
|---|---|
| **ID da sessão (anônimo)** | `___________________________` |
| **Data** | `____ / ____ / ________` |
| **Tempo total de conclusão** | `____ minutos e ____ segundos` |
| **Dispositivo / Navegador** | `___________________________` |

### 1. Etapas compreendidas com facilidade
- [ ] Aporte inicial
- [ ] Tributo simulado (IOF fictício)
- [ ] Cotação de referência e troca de cenários (A / B / C)
- [ ] Spread e câmbio efetivo
- [ ] Conversão para dólar
- [ ] Tarifa fixa em dólar
- [ ] Quantidade de cotas e saldo residual
- [ ] Mapa final e recibo

### 2. Dificuldades observadas durante a navegação
*(Registrar travamentos, cliques inesperados, hesitações ou problemas no celular/teclado.)*

- `____________________________________________________________________`
- `____________________________________________________________________`

### 3. Informações ou termos considerados confusos
*(Registrar palavras, números ou explicações que geraram dúvida.)*

- `____________________________________________________________________`
- `____________________________________________________________________`

### 4. Sugestões do participante
*(Registrar comentários espontâneos de melhoria.)*

- `____________________________________________________________________`
- `____________________________________________________________________`
