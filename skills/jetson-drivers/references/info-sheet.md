# Info sheet template

Save as `Plans/BSP_<topic>_<YYYY-MM-DD>.md` in the project folder. Every value has a source. A value without one is not written; the row goes to Open questions.

Source forms: `doc: <file> §<section>`, `answer: <developer, date>`, `board: <survey.txt line or command>`, `online: <URL>`.

```
# BSP info sheet: <topic>

## Target
| Field | Value | Source |
| Module | | |
| Carrier | | |
| Jetson Linux / kernel | | |
| Workspace paths (Image, Source, project folder) | | |
| Cross-toolchain (`source.toolchain`), `Source/bsp_sources` path, `KERNEL_SRC_DIR` | | |

## Device
| Field | Value | Source |
| Part number and revision | | |
| Function (what the developer wants from it) | | |
| Driver base (new or existing, always out-of-tree in nvidia-oot) | | |
| compatible string | | |

## Wiring and electrical
| Field | Value | Source |
| Bus type, controller, bus number | | |
| Mux or switch and channel | | |
| Address (7-bit; give the datasheet's 8-bit form and the conversion) and what selects it (strap level) | | |
| Reset / power-down / enable pin, polarity | | |
| Logic level of the carrier signal against the device input, shifter or inversion | | |
| Connector pin map for the device signals | | |
| Supplies and who switches them | | |
| Clock input, frequency, who supplies it | | |
| Interrupt / other GPIOs | | |
| Data interface (CSI port, lanes, lane order and polarity; or SPI mode, clock) | | |

## Modes and limits
| Field | Value | Source |
| Modes (size, rate, format) | | |
| Max link or bus rate | | |

## Conflicts
(each row: what the developer wants, what a document says, source of both)

## Files to create or change
| File | Tool that writes it |
| Composite overlay fragment: `Source/bsp_sources/hardware/nvidia/<chip-dir>/nv-public/<sub-dir>/tegra<soc>-<carrier>+<module>-xxxx-custom.dts` | jetson-customize-<topic> |
| Driver `.c`/`.h`, `Kconfig`, `Makefile` in `Source/bsp_sources/nvidia-oot/drivers/<subsystem>/` | programming |
| `.dtbo`, `.ko`, `dtbo-y +=` in the overlay Makefile, `OVERLAY_DTB_FILE+=` in the carrier flash conf, `Source/.build-manifest.yaml` | jetson-build-source `oot` and `dt` (stage 8) |

## Hand-off to other skills
(changes this flow does not make, for example a pin function in the MB1 BCT: what, why, which skill: jetson-customize-pinmux, -uphy, -pcie)

## Board checks for the developer
| Check | Expected result |

## Documents
| Document | Revision | Path or URL | Read (yes/no) |

## Open questions
(each row: question, why it blocks, who answers)
```
