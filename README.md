# ⏳ Laboratório do Tempo

> A relatividade de Einstein em seis experimentos interativos, com os dados dos experimentos reais.

![JavaScript](https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?logo=javascript&logoColor=black)
![Canvas](https://img.shields.io/badge/Canvas_2D-sem_bibliotecas-a094ff)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)
![Testes](https://github.com/samarapalomalr/laboratorio-do-tempo/actions/workflows/test.yml/badge.svg)

![Laboratório do Tempo](assets/og.jpg)

**Demo:** https://laboratorio-do-tempo-rf7d.vercel.app/

O tempo não passa igual para todo mundo: velocidade e gravidade mudam o ritmo dos relógios. Este site deixa você **mexer nisso**. Escolha a velocidade de uma nave, a altura de um relógio, a órbita de um satélite ou a distância até um buraco negro e veja o que a relatividade prevê. Sempre que existe, a simulação aparece lado a lado com **a medição de verdade**.

## 🧪 Os experimentos

| # | Experimento | O que dá para fazer | Dados reais |
|---|---|---|---|
| 01 | **O paradoxo dos gêmeos** | Viajar até Próxima Centauri, TRAPPIST-1 ou Andrômeda, com velocidade constante ou num foguete a 1 g. Diagrama de espaço-tempo animado com a linha de simultaneidade da nave. | Distâncias das estrelas |
| 02 | **Múons que não deveriam chegar** | Ver múons descendo da montanha com e sem dilatação do tempo (o mesmo tempo de vida sorteado para os dois lados). | Frisch e Smith (1963): 563 → 412 múons/h |
| 03 | **Relógios atômicos ao redor do mundo** | Montar o seu voo (velocidade, altitude, latitude) e comparar com a previsão e a medição. | Hafele e Keating (1971): −59 ns e +273 ns |
| 04 | **O GPS precisa de Einstein** | Mudar a altitude da órbita, ver onde os efeitos se anulam e o erro no mapa sem correção. | +45,7 − 7,2 = +38,5 μs/dia |
| 05 | **Sua cabeça é mais velha que seus pés** | Calcular quanto tempo a mais passa a 33 cm, no 20º andar ou no Everest; contador ao vivo em attossegundos. | NIST (2010): relógios ópticos a 33 cm |
| 06 | **Um relógio à beira de um buraco negro** | Levar um relógio até perto do horizonte de Gargântua, Sagitário A* ou M87*, parado ou em órbita, e chegar ao planeta de Miller. | Massas do EHT e de *Interestelar* |

## 🧠 A física

Toda a física fica em [`js/physics.js`](js/physics.js), em funções puras e testadas:

- **Relatividade especial:** fator de Lorentz, gêmeos com meia-volta instantânea e o **foguete relativístico** com aceleração própria constante (com a linha de mundo hiperbólica calculada para o diagrama).
- **Decaimento de múons:** sobrevivência N = N₀·e^(−t/γτ₀) contra a previsão clássica.
- **Relógios em aviões:** termo cinemático no referencial inercial centrado na Terra, −(2uv + v²)/2c², mais o termo gravitacional g·h/c².
- **Órbitas:** GM/c²·(1/R − 1/r) − v²/2c², a altitude em que os efeitos se cancelam (r = 1,5 R) e o erro de posição c·Δt.
- **Schwarzschild:** √(1 − rₛ/r) para relógios parados, √(1 − 1,5 rₛ/r) em órbita e a aceleração necessária para não cair.

Os testes conferem os números clássicos: 38,5 μs/dia do GPS, ~90 ns em 79 anos a 33 cm, o fator 61 mil do planeta de Miller, os 412 múons de 1963 e a ordem de grandeza de Hafele–Keating.

```bash
npm test   # node --test, sem dependências
```

## 🏗️ Como é feito

- **Sem frameworks e sem etapa de build:** HTML, CSS e JavaScript em módulos ES. Cada experimento é um módulo carregado sob demanda pelo roteador (`#/gemeos`, `#/gps`…).
- **Canvas 2D desenhado à mão:** diagramas de espaço-tempo, buraco negro com disco de acreção e anel de fótons, órbitas, gráficos e relógios analógicos. Tudo se ajusta à densidade da tela e para de animar quando a aba fica oculta.
- **Responsivo** (os desenhos se reorganizam no celular) e respeita `prefers-reduced-motion`.

```
index.html
css/style.css
js/
├── app.js            # roteador, página inicial, fundo de estrelas
├── physics.js        # toda a física (testada)
├── ui.js             # canvas, controles, relógio analógico
└── exp/              # um módulo por experimento
tests/physics.test.mjs
```

## 🚀 Rodar localmente

```bash
python3 -m http.server 8000   # ou: npm run dev
# abra http://localhost:8000
```

Publicar: importe o repositório na Vercel (Framework Preset: **Other**, sem comando de build). Ela serve os arquivos estáticos.

## 📚 Fontes

- D. H. Frisch e J. H. Smith, *Am. J. Phys.* 31, 342 (1963)
- J. C. Hafele e R. E. Keating, *Science* 177, 166–170 (1972)
- N. Ashby, “Relativity in the Global Positioning System”, *Living Reviews in Relativity* 6, 1 (2003)
- C. W. Chou et al., “Optical Clocks and Relativity”, *Science* 329, 1630 (2010)
- Event Horizon Telescope Collaboration, *ApJ Letters* 875, L1 (2019) e 930, L12 (2022)
- K. Thorne, *The Science of Interstellar* (2014)

## 👩🏽‍💻 Autora

**Samara Paloma**, estudante de Ciência da Computação (UFOP)
[LinkedIn](https://www.linkedin.com/in/samara-paloma-831a2742a/) · [Portfólio](https://data-ai-portfolio-425i.vercel.app) · [GitHub](https://github.com/samarapalomalr)
