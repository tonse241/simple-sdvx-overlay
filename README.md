<img src="assets/knob.png" alt="Simple SDVX Overlay" width="72" height="72">

# Simple SDVX Overlay

[Português](#português) · [English](#english)

## Português

**Configurações** — Clique na janela do overlay e pressione **F1** para abrir o painel **Settings**.

Overlay minimalista exclusivo para **Windows x64**, pensado para transmitir partidas de [USC](https://github.com/Drewol/unnamed-sdvx-clone) no OBS. Mostra os botões BT e FX, rastros, teclas por segundo e dois knobs controlados por mouse, teclado ou controle.

A fonte vem no aplicativo. As teclas e o mouse funcionam em segundo plano. Feche o overlay antes de digitar informações privadas durante uma transmissão.

### Instalação e OBS

1. Abra [Releases](https://github.com/tonse241/simple-sdvx-overlay/releases/latest) e localize **simple-sdvx-overlay.zip** em **Assets**.
2. Clique em **Extrair tudo**, abra a pasta **simple-sdvx-overlay** e dê dois cliques em **simple-sdvx-overlay.exe**. Os padrões estão incluídos no executável. Não precisa instalar nada.
3. No OBS, adicione **Captura de Janela**, selecione **Simple SDVX Overlay** e habilite a transparência. Se necessário, use `background = green` e aplique o filtro Chroma Key.
4. Em **Settings**, clique em **Save & apply** para aplicar e salvar ao lado do executável em `config.txt`. As alterações aparecem ao vivo. Feche sem salvar para desfazer. Para atualizar, substitua só o executável.

### Controles

| Opção | Padrão | Função |
| --- | --- | --- |
| `bt1` a `bt4` | D F J K | Botões principais |
| `fx1`, `fx2` | C M | Efeitos |
| `knob_speed` | 1.5 | Graus de giro por contagem do mouse |
| `mouse_threshold` | 2 | Filtra tremores. Use 1 para desligar o filtro ou 3 para filtrar mais |
| `mouse_swap_axes` | false | Troca os eixos X e Y |
| `mouse_invert_left`, `mouse_invert_right` | false | Inverte o sentido de cada knob |

Em **Input**, escolha **Keyboard & mouse**, **Joystick / Gamepad** ou **eAcloud**. Para FAUCETWO e Yuancon, selecione no hardware o modo correspondente. No modo joystick, escolha **Continuous knobs** para controles de arcade. Em **Knobs**, use **Detect** em cada lado e depois **Calibrate**. Gire cinco voltas completas no sentido horário e confirme com Enter.

Em **Automatic**, pressione um botão para alternar entre controles. Os BT padrão são LT, LB, RB e RT no Xbox ou L2, L1, R1 e R2 no DualSense. FX-L é a seta para baixo e FX-R é A ou cruz. O giro usa o movimento horizontal dos analógicos.

Em **Binds**, clique no botão e pressione a nova entrada. No modo teclado e mouse, **Keyboard knobs** habilita Q/W e O/P e o ajuste de velocidade. Em **Colors**, escolha se quer mostrar as teclas e preencher botões e rastros. A opacidade inicial do preenchimento é 30%.

O knob azul usa X e o rosa usa Y. O Raw Input lê movimentos relativos mesmo quando o cursor volta ao centro. A captura funciona em segundo plano, inclusive fora do jogo. Os knobs mostram a entrada física e podem diferir da trajetória assistida pelo USC.

## English

**Settings** — Click the overlay window and press **F1** to open the settings panel.

A minimal **Windows x64** input overlay for streaming [USC](https://github.com/Drewol/unnamed-sdvx-clone) in OBS. It displays BT and FX buttons, input trails, keys per second and two knobs driven by mouse, keyboard or controller.

Windows x64 only. The font is bundled. Keyboard and mouse input remain active in the background. Close the overlay before typing private information on stream.

### Setup and OBS

1. Open [Releases](https://github.com/tonse241/simple-sdvx-overlay/releases/latest) and find **simple-sdvx-overlay.zip** under **Assets**.
2. Choose **Extract All**, open the **simple-sdvx-overlay** folder and double-click **simple-sdvx-overlay.exe**. Defaults are built into the executable. No installation required.
3. In OBS, add **Window Capture**, select **Simple SDVX Overlay** and enable transparency. If needed, set `background = green` and apply a Chroma Key filter.
4. In **Settings**, **Save & apply** writes `config.txt` next to the executable. Changes preview live. Close without saving to undo them. Replace only the executable when updating.

### Controls

| Option | Default | Purpose |
| --- | --- | --- |
| `bt1` to `bt4` | D F J K | Main buttons |
| `fx1`, `fx2` | C M | Effects |
| `knob_speed` | 1.5 | Degrees of rotation per mouse count |
| `mouse_threshold` | 2 | Filters jitter. Set to 1 to disable filtering or 3 for stronger filtering |
| `mouse_swap_axes` | false | Swaps the X and Y axes |
| `mouse_invert_left`, `mouse_invert_right` | false | Reverses each knob independently |

In **Input**, select **Keyboard & mouse**, **Joystick / Gamepad** or **eAcloud**. Match the hardware mode on FAUCETWO and Yuancon. For arcade controllers in joystick mode choose **Continuous knobs**. Under **Knobs**, use **Detect** for each side, then **Calibrate**. Turn five full revolutions clockwise and press Enter.

In **Automatic**, press a button to switch controllers. Default BT buttons are LT, LB, RB and RT on Xbox or L2, L1, R1 and R2 on DualSense. FX-L is D-pad down and FX-R is A or Cross. Move sticks horizontally to turn knobs.

In **Binds**, select a button and press its new input. In keyboard and mouse mode, **Keyboard knobs** enables Q/W and O/P and the rotation speed setting. In **Colors**, toggle labels and button and trail fill. Fill opacity defaults to 30%.

The blue knob uses X and the pink knob uses Y. Raw Input reads relative motion even when the cursor recenters. Input capture continues in the background, including outside the game. Knobs reflect physical input and may differ from USC’s assisted laser path.

---

## Colaboradores / Contributors

- **[tonse241](https://github.com/tonse241)** — Criação e direção do projeto / Project creator and lead
- **[ChatGPT](https://chatgpt.com/) (OpenAI)** — Assistência na programação, nos testes e na documentação / AI assistance with coding, testing and documentation

[USC input reference](https://github.com/Drewol/unnamed-sdvx-clone/blob/master/Main/src/Input.cpp)
