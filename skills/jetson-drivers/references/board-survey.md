# Board survey

The developer runs these on the Jetson and pastes the output. Every command only reads. The script writes only into its own output folder.

## Common script (stage 4, always)

Give the developer this script with `<keywords>` filled with the device names (for example `imx586|tca9546`). Run as `sudo bash survey.sh` from a folder you can write to; the output folder `bsp_survey_<time>` is created there, not in `/root`.

```bash
#!/usr/bin/env bash
# Read-only survey. Writes only into $OUT.
OUT="$PWD/bsp_survey_$(date +%Y%m%d_%H%M%S)"; mkdir -p "$OUT"; KEY='<keywords>'
run() { echo "### $*" >>"$OUT/survey.txt"; "$@" >>"$OUT/survey.txt" 2>&1; echo >>"$OUT/survey.txt"; }
run uname -a
run cat /etc/nv_tegra_release
run cat /proc/device-tree/model
run sh -c "tr '\0' '\n' </proc/device-tree/compatible"
run ls /boot/*.dtbo
run grep -i -E 'OVERLAYS|FDT' /boot/extlinux/extlinux.conf
run ls -la /boot/dtb
run find /proc/device-tree/chosen -maxdepth 3
run i2cdetect -l
run sh -c 'ls /sys/bus/i2c/devices'
run lsmod
run sh -c "dmesg | grep -i -E '$KEY'"
run v4l2-ctl --list-devices
run cat /sys/kernel/debug/gpio
run sh -c 'for r in /sys/class/regulator/regulator.*; do echo "$r $(cat $r/name) $(cat $r/state 2>/dev/null)"; done'
run sh -c "grep -i -E '$KEY' /sys/kernel/debug/clk/clk_summary"
dtc -I fs -O dts /proc/device-tree >"$OUT/live.dts" 2>/dev/null
echo "Saved in $OUT (survey.txt, live.dts)"
```

Notes for the developer, say them with the script:
- `i2cdetect -l` only lists buses. Scanning a bus (`i2cdetect -y -r <bus>`) is a per-topic command below, because a scan can disturb some devices.
- A sensor held in reset does not answer a scan. State of its reset pin (from `/sys/kernel/debug/gpio`) goes in the sheet.

## Per-topic commands (stage 4, only when a sheet field is still open)

| Topic | Command (read-only) | Fills |
|---|---|---|
| I2C address | `i2cdetect -y -r <bus>` | which address answers on which bus |
| I2C bus name | `readlink /sys/bus/i2c/devices/i2c-<n>` | mux channel to bus number |
| GPIO line | `gpioinfo` or `cat /sys/kernel/debug/gpio` | line name, direction, level |
| Pin function | `cat /sys/kernel/debug/pinctrl/*/pinmux-pins` | pin owner and function |
| Camera nodes | `ls /sys/firmware/devicetree/base/tegra-camera-platform/modules` and `cat .../module*/badge` | badge, position |
| Video node | `v4l2-ctl -d /dev/video<n> --list-formats-ext` | modes the driver exposes |
| Driver state | `ls /sys/bus/i2c/drivers/<driver>` and `dmesg \| grep -i <driver>` | probe result and error code |
| SPI | `ls /sys/bus/spi/devices` | SPI device nodes |
| UART | `ls /dev/ttyTHS*` | serial ports |
| PCIe | `lspci -vv` | link speed and width |
| USB | `lsusb -t` | topology |
| Thermal | `cat /sys/class/thermal/thermal_zone*/type` | zones |
| CSI / VI link | `dmesg \| grep -i -E 'nvcsi\|vi5\|tegra-capture-vi\|timeout'` | CSI link and capture errors |

The script also lists `/boot/dtb` and `/proc/device-tree/chosen`. Both paths are not checked on R36.4.4. If a path is missing, the output says so and nothing breaks.

Add a row here when a new topic comes up. A command that writes, loads a module or changes a pin never goes in this file.
