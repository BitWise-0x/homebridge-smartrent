# Changelog

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [3.0.21](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.20...v3.0.21) (2027-01-02)

### Bug Fixes

* **lock:** ignore an old unlocked state at start and log it once ([48e2ff7](https://github.com/BitWise-0x/homebridge-smartrent/commit/48e2ff7bf5b547cdfcde850d832f11a30fbd691d))

## [3.0.21-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.20...v3.0.21-beta.1) (2027-01-02)

### Bug Fixes

* **lock:** ignore an old unlocked state at start and log it once ([48e2ff7](https://github.com/BitWise-0x/homebridge-smartrent/commit/48e2ff7bf5b547cdfcde850d832f11a30fbd691d))

## [3.0.20](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.19...v3.0.20) (2027-01-01)

### Bug Fixes

* **lock:** ignore a polled unlocked state older than the last lock confirmation ([f2740be](https://github.com/BitWise-0x/homebridge-smartrent/commit/f2740be13093cf1da1a42774ec89401c496fe8c5))

## [3.0.20-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.19...v3.0.20-beta.1) (2027-01-01)

### Bug Fixes

* **lock:** ignore a polled unlocked state older than the last lock confirmation ([f2740be](https://github.com/BitWise-0x/homebridge-smartrent/commit/f2740be13093cf1da1a42774ec89401c496fe8c5))

## [3.0.19](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.18...v3.0.19) (2026-12-30)

### Bug Fixes

* re-read device state after a reconnect and keep auto-lock running ([11e72e9](https://github.com/BitWise-0x/homebridge-smartrent/commit/11e72e9b8f247ce60bce65790a6f1f74b4a47961))

## [3.0.19-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.18...v3.0.19-beta.1) (2026-12-30)

### Bug Fixes

* re-read device state after a reconnect and keep auto-lock running ([11e72e9](https://github.com/BitWise-0x/homebridge-smartrent/commit/11e72e9b8f247ce60bce65790a6f1f74b4a47961))

## [3.0.18](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.17...v3.0.18) (2026-12-30)

### Bug Fixes

* **websocket:** leave device joins to the reconnect while the socket is closed ([8a233d1](https://github.com/BitWise-0x/homebridge-smartrent/commit/8a233d17c64f71e06cbfbdd50687d4722cc7768f))

## [3.0.18-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.17...v3.0.18-beta.1) (2026-12-30)

### Bug Fixes

* **websocket:** leave device joins to the reconnect while the socket is closed ([8a233d1](https://github.com/BitWise-0x/homebridge-smartrent/commit/8a233d17c64f71e06cbfbdd50687d4722cc7768f))

## [3.0.17](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.16...v3.0.17) (2026-12-30)

### Bug Fixes

* apply config defaults, remove disabled types and sync thermostat state ([3907af6](https://github.com/BitWise-0x/homebridge-smartrent/commit/3907af61b2c44b696c17882fade31e586f7ae179))
* **thermostat:** set the cooling setpoint while off ([ed5fe3a](https://github.com/BitWise-0x/homebridge-smartrent/commit/ed5fe3a3ad16f734f38c6e9c662e7119aa1c808c))

## [3.0.17-beta.2](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.17-beta.1...v3.0.17-beta.2) (2026-12-30)

### Bug Fixes

* **thermostat:** set the cooling setpoint while off ([ed5fe3a](https://github.com/BitWise-0x/homebridge-smartrent/commit/ed5fe3a3ad16f734f38c6e9c662e7119aa1c808c))

## [3.0.17-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.16...v3.0.17-beta.1) (2026-12-30)

### Bug Fixes

* apply config defaults, remove disabled types and sync thermostat state ([3907af6](https://github.com/BitWise-0x/homebridge-smartrent/commit/3907af61b2c44b696c17882fade31e586f7ae179))

## [3.0.16](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.15...v3.0.16) (2026-12-20)

### Bug Fixes

* **auth:** retry a login that gets no response ([ab90b70](https://github.com/BitWise-0x/homebridge-smartrent/commit/ab90b706f49f07c6c76d99f463fbb019dcf54943))

## [3.0.16-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.15...v3.0.16-beta.1) (2026-12-20)

### Bug Fixes

* **auth:** retry a login that gets no response ([ab90b70](https://github.com/BitWise-0x/homebridge-smartrent/commit/ab90b706f49f07c6c76d99f463fbb019dcf54943))

## [3.0.15](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.14...v3.0.15) (2026-12-17)

### Bug Fixes

* **logging:** log request failures on one line ([0fc4fd1](https://github.com/BitWise-0x/homebridge-smartrent/commit/0fc4fd1e3c4e982f92c818f1c11f0e35b2b33857))

## [3.0.15-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.14...v3.0.15-beta.1) (2026-12-17)

### Bug Fixes

* **logging:** log request failures on one line ([0fc4fd1](https://github.com/BitWise-0x/homebridge-smartrent/commit/0fc4fd1e3c4e982f92c818f1c11f0e35b2b33857))

## [3.0.14](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.13...v3.0.14) (2026-12-11)

### Bug Fixes

* **logging:** log devices as one-line summaries instead of raw JSON ([ea19141](https://github.com/BitWise-0x/homebridge-smartrent/commit/ea1914141897d4cd51d2d6602937cb62076c439c))

## [3.0.14](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.13...v3.0.14) (2026-12-11)

### Bug Fixes

* **logging:** log devices as one-line summaries instead of raw JSON ([ea19141](https://github.com/BitWise-0x/homebridge-smartrent/commit/ea1914141897d4cd51d2d6602937cb62076c439c))

## [3.0.14-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.13...v3.0.14-beta.1) (2026-12-11)

### Bug Fixes

* **logging:** log devices as one-line summaries instead of raw JSON ([ea19141](https://github.com/BitWise-0x/homebridge-smartrent/commit/ea1914141897d4cd51d2d6602937cb62076c439c))

## [3.0.14-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.13...v3.0.14-beta.1) (2026-12-11)

### Bug Fixes

* **logging:** log devices as one-line summaries instead of raw JSON ([ea19141](https://github.com/BitWise-0x/homebridge-smartrent/commit/ea1914141897d4cd51d2d6602937cb62076c439c))

## [3.0.13](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.12...v3.0.13) (2026-12-11)

### Bug Fixes

* **websocket:** join each device once per connection ([0c25d9c](https://github.com/BitWise-0x/homebridge-smartrent/commit/0c25d9c70d59679ea920df437b80556609b04ca5))
* **auth:** keep credentials and tokens out of logs ([4c26a57](https://github.com/BitWise-0x/homebridge-smartrent/commit/4c26a57d73b42758ea4a68cd3c430665987e493e))
* **websocket:** rejoin a device the server closed ([3e59e09](https://github.com/BitWise-0x/homebridge-smartrent/commit/3e59e09c1723bdd9b1dedb7e98337397f9f6af59))

## [3.0.13-beta.2](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.13-beta.1...v3.0.13-beta.2) (2026-12-11)

### Bug Fixes

* **websocket:** rejoin a device the server closed ([3e59e09](https://github.com/BitWise-0x/homebridge-smartrent/commit/3e59e09c1723bdd9b1dedb7e98337397f9f6af59))

## [3.0.13-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.12...v3.0.13-beta.1) (2026-12-11)

### Bug Fixes

* **websocket:** join each device once per connection ([0c25d9c](https://github.com/BitWise-0x/homebridge-smartrent/commit/0c25d9c70d59679ea920df437b80556609b04ca5))
* **auth:** keep credentials and tokens out of logs ([4c26a57](https://github.com/BitWise-0x/homebridge-smartrent/commit/4c26a57d73b42758ea4a68cd3c430665987e493e))

## [3.0.12](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.11...v3.0.12) (2026-12-11)

### Bug Fixes

* **deps:** bump the production-dependencies group across 1 directory with 3 updates ([d57be3c](https://github.com/BitWise-0x/homebridge-smartrent/commit/d57be3cee2649764afc3ab9a0d4ef8f91b6a45e5))
* **log:** drop the duplicate event line and log the device list on one line ([c888af1](https://github.com/BitWise-0x/homebridge-smartrent/commit/c888af1f20b1e01267bd3986ad89793f1aa66c40))

## [3.0.12-beta.2](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.12-beta.1...v3.0.12-beta.2) (2026-12-11)

### Bug Fixes

* **log:** drop the duplicate event line and log the device list on one line ([c888af1](https://github.com/BitWise-0x/homebridge-smartrent/commit/c888af1f20b1e01267bd3986ad89793f1aa66c40))

## [3.0.12-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.11...v3.0.12-beta.1) (2026-12-10)

### Bug Fixes

* **deps:** bump the production-dependencies group across 1 directory with 3 updates ([d57be3c](https://github.com/BitWise-0x/homebridge-smartrent/commit/d57be3cee2649764afc3ab9a0d4ef8f91b6a45e5))

## [3.0.11](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.10...v3.0.11) (2026-11-24)

### Bug Fixes

* **deps:** bump ws ([4a59e30](https://github.com/BitWise-0x/homebridge-smartrent/commit/4a59e3028efdd744a437fc076335d04a26e62a88))

## [3.0.11-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.10...v3.0.11-beta.1) (2026-11-21)

### Bug Fixes

* **deps:** bump ws ([4a59e30](https://github.com/BitWise-0x/homebridge-smartrent/commit/4a59e3028efdd744a437fc076335d04a26e62a88))

## [3.0.10](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.9...v3.0.10) (2026-11-14)

### Bug Fixes

* **deps:** bump the production-dependencies group with 3 updates ([b3e76c1](https://github.com/BitWise-0x/homebridge-smartrent/commit/b3e76c130c4f82a17623e00f8ec1c4d2cb0500ee))

## [3.0.10-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.9...v3.0.10-beta.1) (2026-11-14)

### Bug Fixes

* **deps:** bump the production-dependencies group with 3 updates ([b3e76c1](https://github.com/BitWise-0x/homebridge-smartrent/commit/b3e76c130c4f82a17623e00f8ec1c4d2cb0500ee))

## [3.0.9](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.8...v3.0.9) (2026-11-08)

### Bug Fixes

* **deps:** bump the production-dependencies group with 3 updates ([1fb36b7](https://github.com/BitWise-0x/homebridge-smartrent/commit/1fb36b77e51858820cbd51a95457e58711eb487f))

## [3.0.9-beta.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.8...v3.0.9-beta.1) (2026-11-08)

### Bug Fixes

* **deps:** bump the production-dependencies group with 3 updates ([1fb36b7](https://github.com/BitWise-0x/homebridge-smartrent/commit/1fb36b77e51858820cbd51a95457e58711eb487f))

## [3.0.8](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.7...v3.0.8) (2026-11-07)

### Bug Fixes

* **deps:** bump the production-dependencies group with 3 updates ([b3d3bcb](https://github.com/BitWise-0x/homebridge-smartrent/commit/b3d3bcb210d0d5d1641914448c860c3f4bb74618))

## [3.0.7](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.6...v3.0.7) (2026-10-31)

### Bug Fixes

* **deps:** bump follow-redirects from 1.16.1 to 1.16.2 ([a5806a7](https://github.com/BitWise-0x/homebridge-smartrent/commit/a5806a71ceeeb7ffaadd02eb73890d418c1a61ae))

## [3.0.6](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.5...v3.0.6) (2026-10-31)

### Bug Fixes

* **deps:** bump axios ([aeb9841](https://github.com/BitWise-0x/homebridge-smartrent/commit/aeb9841c021b35a06a30f1acf84b9f2aac945328))

## [3.0.5](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.4...v3.0.5) (2026-10-29)

### Bug Fixes

* **engines:** support Node.js 26 ([b6e92d3](https://github.com/BitWise-0x/homebridge-smartrent/commit/b6e92d34a11bff3dce1935d44acea9d0a3ce775d))

## [3.0.4](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.3...v3.0.4) (2026-10-21)

### Bug Fixes

* **deps:** bump follow-redirects from 1.16.0 to 1.16.1 ([a4b0040](https://github.com/BitWise-0x/homebridge-smartrent/commit/a4b0040db9418d657b55b572d33c36ee2b89f100))

## [3.0.3](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.2...v3.0.3) (2026-10-03)

### Bug Fixes

* **deps:** bump undici from 7.29.0 to 7.30.0 ([c41d3cc](https://github.com/BitWise-0x/homebridge-smartrent/commit/c41d3cccbb7dd8250a8eae2ac9c5aef7274a903b))
* **deps:** bump ws ([a348daf](https://github.com/BitWise-0x/homebridge-smartrent/commit/a348daf410bca874a96f0245c7e15cebd6553d3b))

## [3.0.2](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.1...v3.0.2) (2026-09-29)

### Bug Fixes

* **deps:** bump fast-uri from 4.1.3 to 4.2.1 ([758ed12](https://github.com/BitWise-0x/homebridge-smartrent/commit/758ed1259d606ca3cbf5b37a35082b864551012e))

## [3.0.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v3.0.0...v3.0.1) (2026-09-29)

### Bug Fixes

* **deps:** bump the production-dependencies group across 1 directory with 2 updates ([7ea691f](https://github.com/BitWise-0x/homebridge-smartrent/commit/7ea691fc3c66d800701e0f0a104d41da050ffec7))

## [3.0.0](https://github.com/BitWise-0x/homebridge-smartrent/compare/v2.0.0...v3.0.0) (2026-09-29)

### ⚠ BREAKING CHANGES

* requires Node.js 22.10.0+ or 24.0.0+. Node 20 is no longer supported.

### Features

* drop Node 20 support ([608cfa3](https://github.com/BitWise-0x/homebridge-smartrent/commit/608cfa3378884ae6f13131fa7ad948df2fd0617f))

## [2.0.0](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.4.3...v2.0.0) (2026-09-04)

### ⚠ BREAKING CHANGES

* **auth:** Node.js 18 is no longer supported. Node.js 20.19.0 or
newer is required.

### Bug Fixes

* **auth:** migrate to otplib 13 ([53a9835](https://github.com/BitWise-0x/homebridge-smartrent/commit/53a98354d94e9b30dc21ef9a4d0041e281f0bf89))
* **release:** pin conventional-changelog preset to v9 ([76cae33](https://github.com/BitWise-0x/homebridge-smartrent/commit/76cae33dad1ea05343061fcc1e3bbf3870b26a07))

## [1.4.3](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.4.2...v1.4.3) (2026-09-04)

### Bug Fixes

* **deps:** patch dev-scope advisories and unblock dependabot automation ([bdbbb4c](https://github.com/BitWise-0x/homebridge-smartrent/commit/bdbbb4cc9f9e090ace16b23d928ded279e1369f8))

## [1.4.2](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.4.1...v1.4.2) (2026-07-23)

### Bug Fixes

* **platform:** rediscover devices periodically and harden token sanitization ([f6d2a56](https://github.com/BitWise-0x/homebridge-smartrent/commit/f6d2a56e057d1113f8ea7c763986326b61b541cd))

## [1.4.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.4.0...v1.4.1) (2026-07-23)

### Bug Fixes

* **thermostat:** prevent unhandled rejection crashing child bridge on state fetch failure ([0e9d459](https://github.com/BitWise-0x/homebridge-smartrent/commit/0e9d45999adf7bd51a616409c08c2b5e4199cd75))

## [1.4.0](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.3.10...v1.4.0) (2026-04-15)

### Features

* **accessories:** set ConfiguredName on secondary services for HomeKit pairing ([08ae579](https://github.com/BitWise-0x/homebridge-smartrent/commit/08ae5791809f30d8be0579354a3f290633a93ad5))

## [1.3.10](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.3.9...v1.3.10) (2026-04-08)

### Bug Fixes

* **thermostat:** retry write on stale keep-alive socket ([c89d109](https://github.com/BitWise-0x/homebridge-smartrent/commit/c89d109afae4835aa1542b4a27d9d209f388bb89))

## [1.3.9](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.3.8...v1.3.9) (2026-03-29)

### Bug Fixes

* remove lock HTTP polling in favor of WebSocket-only state updates ([1bd52e0](https://github.com/BitWise-0x/homebridge-smartrent/commit/1bd52e00386e1f6401155a7e0e45efc1dd46a74f))

## [1.3.8](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.3.7...v1.3.8) (2026-03-20)

### Bug Fixes

* suppress polling updates after recent WebSocket events ([de87087](https://github.com/BitWise-0x/homebridge-smartrent/commit/de870873843cd5b031992ac49398dbf6236c9477))

## [1.3.7](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.3.6...v1.3.7) (2026-03-19)

### Bug Fixes

* only update lock characteristics when state actually changes ([2aeb777](https://github.com/BitWise-0x/homebridge-smartrent/commit/2aeb7779cb0f8b3e134abfcc3720002120aef14d))

## [1.3.6](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.3.5...v1.3.6) (2026-03-17)

### Bug Fixes

* activate lock state polling and sync cached state on WebSocket events ([3df4644](https://github.com/BitWise-0x/homebridge-smartrent/commit/3df464494762149c18fbe23ac5c08eecd3176858)), closes [#59](https://github.com/BitWise-0x/homebridge-smartrent/issues/59)

## [1.3.5](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.3.4...v1.3.5) (2026-03-03)

### Bug Fixes

* use live device mode instead of operating state for setpoint selection ([ec46486](https://github.com/BitWise-0x/homebridge-smartrent/commit/ec46486af7278ac446429129654f36c8bf9a97ef))

## [1.3.4](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.3.3...v1.3.4) (2026-02-28)

### Bug Fixes

* resolve token expiration crash and lock state stuck in HomeKit ([2aa7236](https://github.com/BitWise-0x/homebridge-smartrent/commit/2aa72364bf2740c498078774ec32f8ce45f8bd40)), closes [#56](https://github.com/BitWise-0x/homebridge-smartrent/issues/56)

## [1.3.3](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.3.2...v1.3.3) (2026-02-27)

### Bug Fixes

* use direct return value from WebSocket token fetch ([ff7fee0](https://github.com/BitWise-0x/homebridge-smartrent/commit/ff7fee05890f6861d411d7a52e5201ec1097a3e6))

## [1.3.2](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.3.1...v1.3.2) (2026-02-27)

### Bug Fixes

* persist cleared WebSocket token to disk to prevent stale 403 loop ([47be06a](https://github.com/BitWise-0x/homebridge-smartrent/commit/47be06a89cad02b4851cd916c5cab78c7f321861))

## [1.3.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.3.0...v1.3.1) (2026-02-27)

### Bug Fixes

* resolve concurrent session race condition and slow characteristic handlers ([54a213d](https://github.com/BitWise-0x/homebridge-smartrent/commit/54a213d83056b08444ddcd544c998955b1a5eb19))

## [1.3.0](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.2.0...v1.3.0) (2026-02-27)

### Features

* add 5 user-configurable options to plugin settings ([669883d](https://github.com/BitWise-0x/homebridge-smartrent/commit/669883d3d1615aaf3b405cf3a1c17d994db8fe48))

## [1.2.0](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.1.10...v1.2.0) (2026-02-27)

### Features

* MAJOR ENHANCEMENTS — 7 new features, 14 bug fixes ([6183a44](https://github.com/BitWise-0x/homebridge-smartrent/commit/6183a4405bdc9792665643704b32100fd79e8613))

## [1.1.10](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.1.9...v1.1.10) (2026-02-18)

### Bug Fixes

* **ws:** wait for WebSocket connection before subscribing devices ([580c7c2](https://github.com/BitWise-0x/homebridge-smartrent/commit/580c7c2aabc38df412f66bd9c96876a53c80fbeb))

## [1.1.9](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.1.8...v1.1.9) (2026-02-18)

### Bug Fixes

* **release:** correct semantic-release branches config key ([ffaa2f3](https://github.com/BitWise-0x/homebridge-smartrent/commit/ffaa2f3ea18c93f64613ef04f863a4b9ba961203))

## [1.1.8](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.1.7...v1.1.8) (2026-02-18)

### Bug Fixes

* **ci:** require dependency-group for grouped PR auto-merge ([e5d2fa3](https://github.com/BitWise-0x/homebridge-smartrent/commit/e5d2fa3cfdde9e36aeb9e42c7830c99eb38cf545))

## [1.1.7](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.1.6...v1.1.7) (2026-02-17)

### Bug Fixes

* **websocket:** prevent permanent device subscription loss after reconnect ([629a830](https://github.com/BitWise-0x/homebridge-smartrent/commit/629a8309762be8b5c0319e8492e5bb737a308436))

## [1.1.6](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.1.5...v1.1.6) (2025-12-15)

### Bug Fixes

* **package:** use ASCII character in author field ([9dd44d6](https://github.com/BitWise-0x/homebridge-smartrent/commit/9dd44d637a8446146da115fb994be181bc592eb3))

## [1.1.5](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.1.4...v1.1.5) (2025-12-15)

### Bug Fixes

* **schema:** use valid JSON Schema required syntax ([1583590](https://github.com/BitWise-0x/homebridge-smartrent/commit/158359037e14df22b70d1a057dff040e0cc384cf))

## [1.1.4](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.1.3...v1.1.4) (2025-12-15)

### Bug Fixes

* **engines:** add Node.js 24 support ([2f476bf](https://github.com/BitWise-0x/homebridge-smartrent/commit/2f476bf638451ea14050434e3c832c3009b68fcb))

## [1.1.3](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.1.2...v1.1.3) (2025-12-15)

### Bug Fixes

* **deps:** update dependencies ([1031e6b](https://github.com/BitWise-0x/homebridge-smartrent/commit/1031e6b195d41187f0ccecb5deb11b4e9b050cce))

## [1.1.2](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.1.1...v1.1.2) (2025-10-09)

### Bug Fixes

* **thermostat:** correct API attribute names for temperature setpoints ([02af840](https://github.com/BitWise-0x/homebridge-smartrent/commit/02af8402ae52d34e8505e137f2c0d3201434b4b3))

## [1.1.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.1.0...v1.1.1) (2025-09-09)

### Bug Fixes

* **auth:** improve session handling for empty or corrupted session files ([3a32ac3](https://github.com/BitWise-0x/homebridge-smartrent/commit/3a32ac3a2e8e02ca349a9dbe9b58adba85bf3ae8))

## [1.1.0](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.0.10...v1.1.0) (2025-08-31)

### Features

* **verified:** plugin is now homebridge verified! ([e56bf9a](https://github.com/BitWise-0x/homebridge-smartrent/commit/e56bf9a1b220ca08a22cf0d99c35d93650f92d29))

## [1.0.10](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.0.9...v1.0.10) (2025-08-31)

### Bug Fixes

* **websocket:** handle undefined access token and improve error logging ([2131ae0](https://github.com/BitWise-0x/homebridge-smartrent/commit/2131ae0cfa0beb687e7361248a7c780242ba680e))

## [1.0.9](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.0.8...v1.0.9) (2025-08-30)

### Bug Fixes

* **api:** handle missing access token for API requests and WebSocket connections ([449d880](https://github.com/BitWise-0x/homebridge-smartrent/commit/449d8800b9153dc0c4ff00f6f21126499a0d97ec))

## [1.0.8](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.0.7...v1.0.8) (2025-08-09)

### Bug Fixes

* **logging:** improve logging descriptiveness and reduce verbosity ([90779b2](https://github.com/BitWise-0x/homebridge-smartrent/commit/90779b23ebcb4a9914669bee549d7479137e2f59))

## [1.0.7](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.0.6...v1.0.7) (2025-08-09)

### Bug Fixes

* **bug:** bug ([55d9065](https://github.com/BitWise-0x/homebridge-smartrent/commit/55d9065bdd35e29167ce335065572ce0a065c86d))

## [1.0.6](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.0.5...v1.0.6) (2025-08-06)

### Bug Fixes

* **bug:** bug/ update README badge syntax ([a01d0cc](https://github.com/BitWise-0x/homebridge-smartrent/commit/a01d0cc2880815c097f9883fe0d68a995e3491c0))

## [1.0.5](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.0.4...v1.0.5) (2025-08-06)

### Bug Fixes

* **bug:** fixed more API issues with temp ([c674d2a](https://github.com/BitWise-0x/homebridge-smartrent/commit/c674d2aa19fe73959d371437a27d38a4f740d7b9))

## [1.0.4](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.0.3...v1.0.4) (2025-08-06)

### Bug Fixes

* **bug:** fixed more temperature handling bugs ([2daf7af](https://github.com/BitWise-0x/homebridge-smartrent/commit/2daf7af03183a4318fe34ac9f6f1b92a52dd6902))

## [1.0.3](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.0.2...v1.0.3) (2025-08-06)

### Bug Fixes

* **bug:** refactored temperature calculations in thermostat handling ([a4437fd](https://github.com/BitWise-0x/homebridge-smartrent/commit/a4437fd8283b7f8e3fbf5a92a1b37690e6602043))

## [1.0.2](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.0.1...v1.0.2) (2025-08-06)

### Bug Fixes

* **bug:** major refactored temperature & thermostat handling ([45bdff4](https://github.com/BitWise-0x/homebridge-smartrent/commit/45bdff478a8f5b225a8e10b0d3605d6aa6f6e178))

## [1.0.1](https://github.com/BitWise-0x/homebridge-smartrent/compare/v1.0.0...v1.0.1) (2025-08-06)

### Bug Fixes

* **bug:** resolve README pretty issue ([505187f](https://github.com/BitWise-0x/homebridge-smartrent/commit/505187faa142d1f4306c7e5c286ec75283b462aa))

## 1.0.0 (2025-08-06)

### Bug Fixes

* **bug:** resolve module resolution issues ([c9262e6](https://github.com/BitWise-0x/homebridge-smartrent/commit/c9262e65dd4949cfea4a2aea86f2f4c68d6e97b6))

## 1.0.0 (2025-08-02)


### Initial Commit

* initial commit ([1f6fe46](https://github.com/BitWise-0x/homebridge-smartrent/commit/1f6fe46cad9607f37153fe3908ef8cbd8ef93118))
