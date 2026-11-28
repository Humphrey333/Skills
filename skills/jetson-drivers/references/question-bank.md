# Question bank (stage 4)

Ask one topic group at a time, only the questions whose sheet field is still empty after documents and carrier reading. Offer an inference from a document as a suggested answer inside the question, never as the answer. An unanswered question is asked again; "I do not know" goes to Open questions, and a board command from `board-survey.md` may answer it.

## Device (always)
- Part number, module or board revision, and what the device must do.
- New driver, or extend an existing one? Which? What `compatible` string should the node use? The driver is always an out-of-tree module in `Source/bsp_sources/nvidia-oot`; which subsystem folder?
- Which documents exist for it (datasheet, register sheet, application note)?

## Bus and address
- Bus type and which carrier connector it is on.
- What sets the address (strap, OTP, fixed)? Which level is the strap on this board?
- Is there a mux, and which channel?

## Power and reset
- Which supplies does it need, and does the board switch them or are they always on?
- Reset, power-down or enable pin: which carrier signal, active level, logic voltage, any level shifter?
- Required wait times after power and reset (from the datasheet; quote the table).

## Clock
- Input clock frequency. Does the carrier supply it, and is it always running?

## Interrupt and GPIO
- Interrupt line: carrier signal, trigger edge or level.
- Other GPIOs: name, direction, active level.

## Camera data interface
- CSI port(s) and lane count, which connector lanes carry clock and data, lane order and polarity on the adapter.
- Modes: size, frame rate, pixel format, link rate per lane.
- ISP/Argus needed? Is a tuning file (.isp) available?

## Other buses
- SPI: controller, chip select, mode, max clock.
- UART/PCIe/USB: port, speed, lanes, which carrier connector.

## Carrier
- Schematic and pinmux sheet available? Is the carrier a custom fork of a reference board?
- Pins that already have another function on this carrier.

## Output
- Project folder for the info sheet and plan (`Plans/BSP_<topic>_<date>.md`, `Plans/Plan_<slug>_<date>.md`). BSP source files do not go there: they go in `Source/bsp_sources` and `Source/Linux_for_Tegra`. Which board checks does the developer want in the hand-off?
