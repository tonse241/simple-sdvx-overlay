<img src="assets/knob.png" alt="Simple SDVX Overlay" width="72" height="72">

# Simple SDVX Overlay

[Português](#português) · [English](#english)

## Português

**Configurações** — Clique na janela do overlay e pressione **F1** para abrir o painel **Settings**.

Overlay minimalista exclusivo para **Windows x64**, pensado para transmitir partidas de [USC](https://github.com/Drewol/unnamed-sdvx-clone) no OBS. Mostra os botões BT e FX, rastros, teclas por segundo e dois knobs que giram com o mouse.

A fonte vem no aplicativo. As teclas e o mouse funcionam em segundo plano. Feche o overlay antes de digitar informações privadas durante uma transmissão.

### Instalação e OBS

1. Abra [Releases](https://github.com/tonse241/simple-sdvx-overlay/releases/latest) e localize **simple-sdvx-overlay.zip** em **Assets**.
2. Clique em **Extrair tudo**, abra a pasta **simple-sdvx-overlay** e dê dois cliques em **simple-sdvx-overlay.exe**. Os padrões estão incluídos no executável. Não precisa instalar nada.
3. No OBS, adicione **Captura de Janela**, selecione **Simple SDVX Overlay** e habilite a transparência. Se necessário, use `background = green` e aplique o filtro Chroma Key.
4. Em **Settings**, clique em **Save & apply** para aplicar e salvar ao lado do executável em `config.txt`. O overlay recarrega. **Esc** cancela. Para atualizar, substitua só o executável.

### Controles

| Opção | Padrão | Função |
| --- | --- | --- |
| `bt1` a `bt4` | D F J K | Botões principais |
| `fx1`, `fx2` | C M | Efeitos |
| `knob_speed` | 1.5 | Graus de giro por contagem do mouse |
| `mouse_threshold` | 2 | Filtra tremores. Use 1 para desligar o filtro ou 3 para filtrar mais |
| `mouse_swap_axes` | false | Troca os eixos X e Y |
| `mouse_invert_left`, `mouse_invert_right` | false | Inverte o sentido de cada knob |
| `mouse_lasers` | true | Ativa a leitura do mouse |

O knob azul usa X e o rosa usa Y. O Raw Input lê movimentos relativos mesmo quando o cursor volta ao centro. A captura funciona em segundo plano, inclusive fora do jogo. Os knobs mostram a entrada física e podem diferir da trajetória assistida pelo USC.

## English

**Settings** — Click the overlay window and press **F1** to open the settings panel.

A minimal **Windows x64** input overlay for streaming [USC](https://github.com/Drewol/unnamed-sdvx-clone) in OBS. It displays BT and FX buttons, input trails, keys per second and two mouse-driven knobs.

Windows x64 only. The font is bundled. Keyboard and mouse input remain active in the background. Close the overlay before typing private information on stream.

### Setup and OBS

1. Open [Releases](https://github.com/tonse241/simple-sdvx-overlay/releases/latest) and find **simple-sdvx-overlay.zip** under **Assets**.
2. Choose **Extract All**, open the **simple-sdvx-overlay** folder and double-click **simple-sdvx-overlay.exe**. Defaults are built into the executable. No installation required.
3. In OBS, add **Window Capture**, select **Simple SDVX Overlay** and enable transparency. If needed, set `background = green` and apply a Chroma Key filter.
4. In **Settings**, **Save & apply** writes `config.txt` next to the executable and refreshes the overlay. **Esc** cancels. Replace only the executable when updating.

### Controls

| Option | Default | Purpose |
| --- | --- | --- |
| `bt1` to `bt4` | D F J K | Main buttons |
| `fx1`, `fx2` | C M | Effects |
| `knob_speed` | 1.5 | Degrees of rotation per mouse count |
| `mouse_threshold` | 2 | Filters jitter. Set to 1 to disable filtering or 3 for stronger filtering |
| `mouse_swap_axes` | false | Swaps the X and Y axes |
| `mouse_invert_left`, `mouse_invert_right` | false | Reverses each knob independently |
| `mouse_lasers` | true | Enables mouse input |

The blue knob uses X and the pink knob uses Y. Raw Input reads relative motion even when the cursor recenters. Input capture continues in the background, including outside the game. Knobs reflect physical input and may differ from USC’s assisted laser path.

---

## Colaboradores / Contributors

- **[tonse241](https://github.com/tonse241)** — Criação e direção do projeto / Project creator and lead
- **[ChatGPT](https://chatgpt.com/) (OpenAI)** — Assistência na programação, nos testes e na documentação / AI assistance with coding, testing and documentation

[USC input reference](https://github.com/Drewol/unnamed-sdvx-clone/blob/master/Main/src/Input.cpp)
