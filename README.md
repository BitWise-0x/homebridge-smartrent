<span align="center">

<h1>
  <a href="https://github.com/BitWise-0x/homebridge-smartrent">
    <img align="center" src="https://raw.githubusercontent.com/BitWise-0x/homebridge-smartrent/main/homebridge-ui/public/banner.svg?v=2" />
  </a>
  <br />
  Homebridge SmartRent
</h1>

[![verified-by-homebridge](https://img.shields.io/badge/homebridge-verified-blueviolet?color=%23491F59&style=for-the-badge&logoColor=%23FFFFFF&logo=homebridge)](https://github.com/homebridge/homebridge/wiki/Verified-Plugins)

[![npm version](https://img.shields.io/npm/v/@jackietreeh0rn/homebridge-smartrent?color=purple&logo=npm&label=&cacheSeconds=300)](https://www.npmjs.com/package/@jackietreeh0rn/homebridge-smartrent)
[![npm downloads](https://img.shields.io/npm/dw/@jackietreeh0rn/homebridge-smartrent?color=purple&logo=npm&label=&cacheSeconds=300)](https://www.npmjs.com/package/@jackietreeh0rn/homebridge-smartrent)
[![GitHub Stars](https://img.shields.io/github/stars/BitWise-0x/homebridge-smartrent?color=cyan&logo=github&cacheSeconds=300)](https://github.com/BitWise-0x/homebridge-smartrent)
[![GitHub Last Commit](https://img.shields.io/github/last-commit/BitWise-0x/homebridge-smartrent?color=cyan&logo=github&cacheSeconds=300)](https://github.com/BitWise-0x/homebridge-smartrent)
[![GitHub pull requests](https://img.shields.io/github/issues-pr/BitWise-0x/homebridge-smartrent?cacheSeconds=300)](https://github.com/BitWise-0x/homebridge-smartrent/pulls)
[![GitHub issues](https://img.shields.io/github/issues/BitWise-0x/homebridge-smartrent?cacheSeconds=300)](https://github.com/BitWise-0x/homebridge-smartrent/issues)
[![FOSSA Status](https://app.fossa.com/api/projects/git%2Bgithub.com%2FBitWise-0x%2Fhomebridge-smartrent.svg?type=shield&issueType=license)](https://app.fossa.com/projects/git%2Bgithub.com%2FBitWise-0x%2Fhomebridge-smartrent?ref=badge_shield&issueType=license)

<!-- [![FOSSA Status](https://app.fossa.com/api/projects/git%2Bgithub.com%2FBitWise-0x%2Fhomebridge-smartrent.svg?type=shield&issueType=security)](https://app.fossa.com/projects/git%2Bgithub.com%2FBitWise-0x%2Fhomebridge-smartrent?ref=badge_shield&issueType=security) -->

A comprehensive [SmartRent](https://smartrent.com) integration for Homebridge, [Homebridge](https://homebridge.io) Verified. Control your SmartRent devices with [Apple Home](https://www.apple.com/ios/home/): supporting 6 device types w/ real-time updates, battery monitoring, and advanced status reporting.

</span>

<br><br>
<p align="center">
  <img src="https://raw.githubusercontent.com/BitWise-0x/homebridge-smartrent/main/homebridge-ui/public/homebridge-status.webp?v=4" width="900" alt="Homebridge status page with the HomeKit pairing code and SmartRent log lines streaming" />
</p>

<br>

## Supported Devices

<div align="center">

| Device            | HomeKit Service         | Capabilities                                                                                                                                                        |
| ----------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🔒 Locks          | LockMechanism + Battery | <ul><li>Lock/unlock</li><li>Battery level</li><li>Low battery alerts</li><li>Jam detection</li><li>Auto-lock timer</li></ul>                                        |
| 🌡️ Thermostats    | Thermostat + Fan        | <ul><li>Mode control (off/heat/cool/auto; aux heat shows as heat)</li><li>Temperature</li><li>Humidity</li><li>Fan mode</li><li>Real-time operating state</li></ul> |
| 💧 Leak Sensors   | LeakSensor + Battery    | <ul><li>Leak detection</li><li>Battery level</li><li>Low battery alerts</li></ul>                                                                                   |
| 🔍 Motion Sensors | MotionSensor            | <ul><li>Motion detection</li><li>Real-time updates</li></ul>                                                                                                        |
| 🔌 Switches       | Switch                  | <ul><li>On/off control</li></ul>                                                                                                                                    |
| 💡 Dimmers        | Lightbulb               | <ul><li>On/off control</li><li>Brightness control</li></ul>                                                                                                         |

</div>

All devices report online/offline status via the StatusActive characteristic.

![Homebridge status page with SmartRent log lines](homebridge-ui/public/screenshot2.png?v=3)

<br>

## Architecture

```mermaid
graph TD
    Home["🏠 Apple Home"]

    subgraph hb["Homebridge"]
        platform["<b>SmartRentPlatform</b><br>DynamicPlatformPlugin"]
        accessories["<b>Accessories</b><br>Lock · Thermostat · Leak<br>Motion · Switch · Dimmer"]
    end

    subgraph cloud["SmartRent Cloud"]
        rest["<b>REST API</b><br>control.smartrent.com/api/v3"]
        ws["<b>WebSocket</b><br>Phoenix protocol<br>real-time state updates"]
        auth["<b>OAuth + TOTP</b><br>authentication/sessions"]
    end

    Home <-->|"HomeKit"| accessories
    platform --> accessories
    platform -->|"device discovery<br>state commands"| rest
    platform <-->|"heartbeat 30s<br>attribute events"| ws
    platform -->|"email/password<br>+ optional 2FA"| auth
    auth --> rest
    auth --> ws
    classDef default fill:#fdbe45,stroke:#a96a19,stroke-width:2px,color:#0c0f0e
    classDef quiet fill:#1b221f,stroke:#2e3733,stroke-width:2px,color:#e7ece8
    linkStyle default stroke:#fdbe45,stroke-width:2px
    class Home,rest,ws,auth quiet
    style hb fill:transparent,stroke:#a96a19,stroke-width:1px,stroke-dasharray:5 4,color:#a96a19
    style cloud fill:transparent,stroke:#a96a19,stroke-width:1px,stroke-dasharray:5 4,color:#a96a19
```

<br>

## Features

- **Real-time updates**: WebSocket connection with Phoenix heartbeat for instant state changes across all devices
- **6 device types**: Locks, thermostats, leak sensors, motion sensors, switches, and dimmers
- **Accurate HVAC status**: Uses the thermostat's actual operating state (heating/cooling/idle), not just the target mode
- **Lock jam detection**: Detects and reports lock jams via SmartRent notification events
- **Battery monitoring**: Battery level and low-battery alerts for locks and leak sensors
- **Device online/offline status**: Reports device reachability for all device types
- **Two-factor authentication**: Full TOTP support for secured SmartRent accounts
- **Auto-lock**: Configurable timer to automatically re-lock after unlocking
- **Automatic discovery**: Devices added or removed in the SmartRent app appear in or leave HomeKit within 15 minutes, without a restart
- **Per-type toggles**: Enable or disable each device type via config, or exclude single devices by ID

<br>

## Installation

Requires Node.js 22.10.0+, 24.0.0+, or 26.0.0+ and Homebridge 1.8.0+ or 2.0.0+.

[Install Homebridge](https://github.com/homebridge/homebridge/wiki), add it to [Apple Home](https://github.com/homebridge/homebridge/blob/latest/README.md#adding-homebridge-to-ios), then install and configure Homebridge SmartRent.

### Recommended

1. Open the [Homebridge UI](https://github.com/homebridge/homebridge/wiki/Install-Homebridge-on-macOS#complete-login-to-the-homebridge-ui).

2. Open the Plugins tab, search for `homebridge-smartrent`, and install the plugin.

3. Enter your SmartRent email and password in the settings panel, and optionally your unit name. Save and restart Homebridge.

<p align="center">
  <img src="https://raw.githubusercontent.com/BitWise-0x/homebridge-smartrent/main/homebridge-ui/public/screenshot1.png?v=4" width="400" alt="Plugin settings screenshot" />
</p>

### Manual

1. Install the plugin using NPM:

   ```sh
   npm i -g @jackietreeh0rn/homebridge-smartrent
   ```

2. Configure the SmartRent platform in `~/.homebridge/config.json` as shown in [`config.example.json`](./config.example.json).

3. Start Homebridge:

   ```sh
   homebridge -D
   ```

<br>

## Configuration

| Property                  | Type    | Default       | Description                                                                                                                              |
| ------------------------- | ------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                    | string  | `"SmartRent"` | Platform name shown in the Homebridge log                                                                                                |
| `email`                   | string  | _required_    | SmartRent account email                                                                                                                  |
| `password`                | string  | _required_    | SmartRent account password                                                                                                               |
| `tfaSecret`               | string  |               | 32-character TOTP seed for two-factor authentication                                                                                     |
| `unitName`                | string  |               | Unit name, only needed if you have multiple units. Find it in the SmartRent app under the More tab.                                      |
| `enableLocks`             | boolean | `true`        | Enable lock accessories                                                                                                                  |
| `enableThermostats`       | boolean | `true`        | Enable thermostat accessories                                                                                                            |
| `enableLeakSensors`       | boolean | `true`        | Enable leak sensor accessories                                                                                                           |
| `enableMotionSensors`     | boolean | `true`        | Enable motion sensor accessories                                                                                                         |
| `enableSwitches`          | boolean | `true`        | Enable switch accessories                                                                                                                |
| `enableSwitchMultiLevels` | boolean | `true`        | Enable dimmer/multilevel switch accessories                                                                                              |
| `enableAutoLock`          | boolean | `false`       | Automatically re-lock after unlocking                                                                                                    |
| `autoLockDelayInMinutes`  | integer | `5`           | Minutes to wait before auto-locking (1–1440)                                                                                             |
| `excludeDevices`          | array   |               | List of SmartRent device IDs to exclude from HomeKit. Device IDs appear in the startup log (`Device found: …`) with `verboseLogging` on. |
| `lowBatteryThreshold`     | integer | `20`          | Battery percentage at or below which devices report low battery status (5–50)                                                            |
| `temperatureUnit`         | string  | `fahrenheit`  | Temperature display unit for thermostats (`fahrenheit` or `celsius`)                                                                     |
| `verboseLogging`          | boolean | `false`       | Enable verbose debug logging for troubleshooting                                                                                         |

The Homebridge UI fills in the defaults. In a hand-written config, set each `enable…` option you want, and `autoLockDelayInMinutes` with `enableAutoLock`; a device type whose option is missing is off.

<br>

## Development

### Prerequisites

- Node.js 22.22.1+, 24.0.0+, or 26.0.0+
- npm 11+
- Homebridge 1.8.0+ or 2.0.0+

### Setup

```sh
npm install
npm run build
npm link
```

### Watch Mode

Automatically recompiles and restarts Homebridge on source changes:

```sh
npm run watch
```

This runs a local Homebridge instance in debug mode with the config at `./test/hbConfig/config.json`. Create that file first, with your SmartRent email and password in its platform block. Output goes to `./test/hbConfig/homebridge.log`. The setup script uses BSD `sed`, so it runs on macOS. Stop any other Homebridge instances first to avoid port conflicts. The watch behavior can be adjusted in [`nodemon.json`](./nodemon.json).

### Linting & Formatting

```sh
npm run lint        # check for lint errors
npm run lint:fix    # auto-fix lint errors
npm run prettier    # check formatting
npm run format      # auto-fix formatting
```

### Tests

```sh
npm test               # run the test suite
npm run test:watch     # rerun on changes
npm run test:coverage  # coverage report
```

Commits must follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/#summary), checked by [commitlint](https://commitlint.js.org/) in a [husky](https://typicode.github.io/husky/) commit-msg hook. The pre-commit hook runs lint-staged, a type check and the test suite.

<br>

## Troubleshooting

### Log says `Unit … not found`

`unitName` does not match a unit on the account. Copy the name exactly as the SmartRent app shows it under the More tab, or clear it to use the first unit.

### Log says `No SmartRent hub found`

SmartRent lists the unit without a hub, so there are no devices to add. Check that the hub shows online in the SmartRent app.

### Log says `Failed to authenticate with SmartRent`

Correct the email, password or two-factor secret and restart Homebridge.

### A device is missing or behaves oddly

`Disabled device type: …` in the log means that type is turned off in the config, and `reports an unsupported type` means the plugin does not support the device.

Turn on `verboseLogging` and restart. The startup log lists each device as `Device found: name (id, type)` with its attributes; include those lines in an issue.

### General

If you run into issues, check the [Homebridge troubleshooting wiki](https://github.com/homebridge/homebridge/wiki/Basic-Troubleshooting) first. If the problem persists, [open an issue](https://github.com/BitWise-0x/homebridge-smartrent/issues/new/choose) with as much detail as possible.

<br>

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines on bug reports, feature requests, and code contributions.

<br>

## Useful Resources

> **Read the full write-up:** [Homebridge SmartRent & Blink](https://bitwise0x.com/blog/homebridge-smartrent-blink), an architectural deep-dive into how both plugins map their respective APIs into HomeKit (HAP service composition, IMMI streaming, OAuth/2FA, motion polling).

- [Homebridge Developer Documentation](https://developers.homebridge.io/)
- [Apple HomeKit Documentation](https://developer.apple.com/documentation/homekit/)

<br>

## License

[GNU GENERAL PUBLIC LICENSE, Version 3](https://www.gnu.org/licenses/gpl-3.0.en.html)

<!-- [![FOSSA Status](https://app.fossa.com/api/projects/custom%2B56237%2Fgithub.com%2FBitWise-0x%2Fhomebridge-smartrent.svg?type=large&issueType=license)](https://app.fossa.com/projects/custom%2B56237%2Fgithub.com%2FBitWise-0x%2Fhomebridge-smartrent?ref=badge_large&issueType=license) -->

<br>

## Disclaimer

This project is not endorsed by, directly affiliated with, maintained, authorized, or sponsored by SmartRent Technologies, Inc or Apple Inc. All product and company names are the registered trademarks of their original owners. The use of any trade name or trademark is for identification and reference purposes only and does not imply any association with the trademark holder of their product brand.

<br>

---

<p align="center">
  <sub>A <a href="https://bitwise0x.com"><b>BitWise</b></a> product</sub>
</p>
