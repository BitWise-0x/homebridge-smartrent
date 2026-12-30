import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

// The real API client authenticates and opens a WebSocket on construction.
vi.mock('../lib/api.js', () => ({
  SmartRentApi: class {
    discoverDevices = vi.fn().mockResolvedValue([]);
    connect = vi.fn().mockResolvedValue(undefined);
    client = { getAccessToken: vi.fn().mockResolvedValue('token') };
    websocket = { subscribeDevice: vi.fn(), applyFetchedState: vi.fn() };
  },
}));

import { SmartRentPlatform } from '../platform.js';
import type { API, Logger } from 'homebridge';
import type { SmartRentPlatformConfig } from '../lib/config.js';
import type { SmartRentAccessory } from '../accessories/index.js';

/**
 * Device discovery runs once at launch today. These cover the rediscovery
 * loop that picks up devices added or removed in the SmartRent app, and the
 * reporting of device types the plugin does not yet handle.
 */

function makeLogger(): Logger {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  } as unknown as Logger;
}

function makeDevice(id: number, name: string, type = 'switch_binary') {
  return {
    id,
    name,
    type,
    room: { hub_id: 900 },
    attributes: [{ name: 'on', state: 'false' }],
  };
}

function makeApi(): {
  api: API;
  registered: unknown[];
  unregistered: unknown[];
  launch: () => Promise<void>;
  shutdown: () => unknown;
} {
  const registered: unknown[] = [];
  const unregistered: unknown[] = [];
  let launchCb: () => Promise<void> = async () => {};
  let shutdownCb: () => unknown = () => {};

  class FakeAccessory {
    displayName: string;
    UUID: string;
    context: Record<string, unknown> = {};
    constructor(displayName: string, uuid: string) {
      this.displayName = displayName;
      this.UUID = uuid;
    }

    getService() {
      return undefined;
    }

    addService() {
      return {
        setCharacteristic() {
          return this;
        },
        getCharacteristic() {
          return { onGet: () => ({ onSet: () => undefined }) };
        },
      };
    }
  }

  const api = {
    hap: {
      uuid: { generate: (s: string) => `uuid-${s}` },
      Characteristic: new Proxy({}, { get: () => 'characteristic' }),
      Service: new Proxy({}, { get: () => 'service' }),
    },
    platformAccessory: FakeAccessory,
    user: { storagePath: () => '/tmp/smartrent-test' },
    on: (event: string, cb: () => Promise<void>) => {
      if (event === 'didFinishLaunching') {
        launchCb = cb;
      } else if (event === 'shutdown') {
        shutdownCb = cb;
      }
    },
    registerPlatformAccessories: (_p: string, _n: string, accs: unknown[]) => {
      registered.push(...accs);
    },
    unregisterPlatformAccessories: (
      _p: string,
      _n: string,
      accs: unknown[]
    ) => {
      unregistered.push(...accs);
    },
    updatePlatformAccessories: () => undefined,
  } as unknown as API;

  return {
    api,
    registered,
    unregistered,
    launch: () => launchCb(),
    shutdown: () => shutdownCb(),
  };
}

const config = {
  platform: 'SmartRent',
  email: 'u@example.com',
  password: 'p',
  enableSwitches: true,
  enableLocks: true,
} as SmartRentPlatformConfig;

function cachedAccessory(id: number, displayName: string) {
  return {
    UUID: `uuid-${id}`,
    displayName,
    context: {},
  } as unknown as SmartRentAccessory;
}

/** Platform with the API layer and accessory construction stubbed out. */
function makePlatform(
  devices: unknown[],
  overrides: Partial<SmartRentPlatformConfig> = {}
) {
  const harness = makeApi();
  const log = makeLogger();
  const platform = new SmartRentPlatform(
    log,
    { ...config, ...overrides },
    harness.api
  );

  const discoverDevices = vi.fn().mockResolvedValue(devices);
  const applyFetchedState = vi.fn();
  const stopRefresh = vi.fn();
  Object.defineProperty(platform, 'smartRentApi', {
    value: {
      discoverDevices,
      connect: vi.fn().mockResolvedValue(undefined),
      client: { getAccessToken: vi.fn().mockResolvedValue('token') },
      websocket: { subscribeDevice: vi.fn(), applyFetchedState, stopRefresh },
    },
    writable: true,
  });

  // Accessory construction needs a full HAP surface; the reconcile logic is
  // what is under test.
  const build = vi.fn();
  Object.defineProperty(platform, '_buildAccessory', {
    value: build,
    writable: true,
  });

  return {
    platform,
    harness,
    log,
    discoverDevices,
    applyFetchedState,
    stopRefresh,
    build,
  };
}

describe('SmartRentPlatform device discovery', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('registers accessories found at launch', async () => {
    const { platform, harness } = makePlatform([makeDevice(1, 'Lamp')]);
    await platform.discoverDevices();
    expect(harness.registered).toHaveLength(1);
  });

  // A device added in the SmartRent app must reach HomeKit without a
  // Homebridge restart.
  it('registers a device added after launch', async () => {
    const { platform, harness, discoverDevices } = makePlatform([
      makeDevice(1, 'Lamp'),
    ]);
    await platform.discoverDevices();
    expect(harness.registered).toHaveLength(1);

    discoverDevices.mockResolvedValue([
      makeDevice(1, 'Lamp'),
      makeDevice(2, 'Fan'),
    ]);
    await platform.discoverDevices();

    expect(harness.registered).toHaveLength(2);
  });

  it('does not re-register a device already known', async () => {
    const { platform, harness } = makePlatform([makeDevice(1, 'Lamp')]);
    await platform.discoverDevices();
    await platform.discoverDevices();
    expect(harness.registered).toHaveLength(1);
  });

  // Accessory handlers subscribe to WebSocket device events through an
  // accumulating subscriber set, so constructing one twice for the same
  // accessory means every device event is handled twice, forever.
  it('builds the accessory handler once per accessory', async () => {
    const { platform, build } = makePlatform([makeDevice(1, 'Lamp')]);
    await platform.discoverDevices();
    await platform.discoverDevices();
    await platform.discoverDevices();
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('unregisters a device removed from the account', async () => {
    const { platform, harness, discoverDevices } = makePlatform([
      makeDevice(1, 'Lamp'),
      makeDevice(2, 'Fan'),
    ]);
    await platform.discoverDevices();
    discoverDevices.mockResolvedValue([makeDevice(1, 'Lamp')]);
    await platform.discoverDevices();
    expect(harness.unregistered).toHaveLength(1);
  });

  // A discovery failure must not be read as "the account has no devices",
  // which would unregister every accessory the user has.
  it('does not unregister everything when discovery fails', async () => {
    const { platform, harness, discoverDevices } = makePlatform([
      makeDevice(1, 'Lamp'),
      makeDevice(2, 'Fan'),
    ]);
    await platform.discoverDevices();
    discoverDevices.mockRejectedValue(new Error('network down'));
    await platform.discoverDevices();
    expect(harness.unregistered).toHaveLength(0);
  });

  it('does not unregister everything when discovery returns nothing', async () => {
    const { platform, harness, discoverDevices } = makePlatform([
      makeDevice(1, 'Lamp'),
    ]);
    await platform.discoverDevices();
    discoverDevices.mockResolvedValue([]);
    await platform.discoverDevices();
    expect(harness.unregistered).toHaveLength(0);
  });

  // An unhandled device type is actionable information, not an error: the
  // plugin cannot support hardware it has never been told about.
  it('reports an unsupported device type once, as a warning', async () => {
    const { platform, log } = makePlatform([
      makeDevice(1, 'Gadget', 'brand_new_type'),
    ]);
    await platform.discoverDevices();
    await platform.discoverDevices();

    const warnings = (log.warn as unknown as { mock: { calls: string[][] } })
      .mock.calls;
    expect(warnings).toHaveLength(1);
    expect(warnings[0][0]).toContain('brand_new_type');
    expect(log.error).not.toHaveBeenCalled();
  });

  // A slow pass still holds the device list it fetched. If a second pass
  // starts and finishes meanwhile, the slow one's reconcile would work from
  // its stale snapshot and unregister whatever the fresh pass just added.
  it('does not let an overlapping pass unregister a newly added device', async () => {
    const { platform, harness, discoverDevices } = makePlatform([
      makeDevice(1, 'Lamp'),
    ]);
    await platform.discoverDevices();

    let releaseSlow: (v: unknown) => void = () => {};
    const slow = new Promise(resolve => {
      releaseSlow = resolve;
    });
    // The slow pass sees only the original device.
    discoverDevices.mockImplementationOnce(async () => {
      await slow;
      return [makeDevice(1, 'Lamp')];
    });
    const slowRun = platform.discoverDevices();

    // A second pass starts while the first is still fetching, and observes
    // the newly added device.
    discoverDevices.mockResolvedValue([
      makeDevice(1, 'Lamp'),
      makeDevice(2, 'Fan'),
    ]);
    const secondRun = platform.discoverDevices();

    releaseSlow(undefined);
    await Promise.all([slowRun, secondRun]);

    // The stale snapshot must not remove what the newer pass registered.
    expect(harness.unregistered).toHaveLength(0);
    expect(platform.accessories.map(a => a.UUID)).toContain('uuid-2');
  });

  // Handlers cannot be unsubscribed (the websocket event setter appends to
  // an accumulating set), so a device that disappears and comes back must
  // not be given a second handler.
  it('does not rebuild a handler for a device that flaps out and back', async () => {
    const { platform, build, discoverDevices } = makePlatform([
      makeDevice(1, 'Lamp'),
      makeDevice(2, 'Fan'),
    ]);
    await platform.discoverDevices();
    expect(build).toHaveBeenCalledTimes(2);

    discoverDevices.mockResolvedValue([makeDevice(1, 'Lamp')]);
    await platform.discoverDevices();

    discoverDevices.mockResolvedValue([
      makeDevice(1, 'Lamp'),
      makeDevice(2, 'Fan'),
    ]);
    await platform.discoverDevices();

    expect(build).toHaveBeenCalledTimes(2);
  });

  it('registers a device type whose toggle is not in the config', async () => {
    const { platform, harness } = makePlatform([makeDevice(1, 'Lamp')], {
      enableSwitches: undefined,
    });
    await platform.discoverDevices();
    expect(harness.registered).toHaveLength(1);
  });

  it('does not register a disabled device type', async () => {
    const { platform, harness } = makePlatform([makeDevice(1, 'Lamp')], {
      enableSwitches: false,
    });
    await platform.discoverDevices();
    expect(harness.registered).toHaveLength(0);
  });

  it('unregisters only the cached accessories of a disabled type', async () => {
    const { platform, harness } = makePlatform(
      [makeDevice(1, 'Lamp'), makeDevice(2, 'Door', 'entry_control')],
      { enableSwitches: false }
    );
    const lamp = cachedAccessory(1, 'Lamp');
    const door = cachedAccessory(2, 'Door');
    platform.configureAccessory(lamp);
    platform.configureAccessory(door);
    await platform.discoverDevices();
    expect(harness.unregistered).toEqual([lamp]);
    expect(platform.accessories).toEqual([door]);
  });

  // Without its leak or motion attribute a sensor cannot be matched to a
  // toggle, and unregistering it would lose its room and automations.
  it('keeps a cached sensor that reports no known attribute', async () => {
    const { platform, harness } = makePlatform(
      [makeDevice(1, 'Sensor', 'sensor_notification')],
      { enableLeakSensors: false }
    );
    platform.configureAccessory(cachedAccessory(1, 'Sensor'));
    await platform.discoverDevices();
    expect(harness.unregistered).toHaveLength(0);
  });

  it('applies the fetched state to accessories that already run', async () => {
    const lamp = makeDevice(1, 'Lamp');
    const { platform, applyFetchedState, discoverDevices } = makePlatform([
      lamp,
    ]);
    await platform.discoverDevices();
    expect(applyFetchedState).not.toHaveBeenCalled();

    const fan = makeDevice(2, 'Fan');
    const fetchStartedAt = Date.now();
    discoverDevices.mockImplementation(async () => {
      vi.setSystemTime(fetchStartedAt + 500);
      return [lamp, fan];
    });
    await platform.discoverDevices();
    expect(applyFetchedState.mock.calls).toEqual([[lamp, fetchStartedAt]]);
  });

  // Right after an outage the list can be partial, and unregistering an
  // accessory loses its room and automations.
  it('refreshes state without adding or removing accessories', async () => {
    const lamp = makeDevice(1, 'Lamp');
    const { platform, harness, applyFetchedState, discoverDevices } =
      makePlatform([lamp, makeDevice(2, 'Fan')]);
    await platform.discoverDevices();
    harness.registered.length = 0;

    discoverDevices.mockResolvedValue([lamp, makeDevice(3, 'New')]);
    expect(await platform.refreshState()).toBe(true);
    expect(applyFetchedState).toHaveBeenCalledTimes(1);
    expect(applyFetchedState).toHaveBeenCalledWith(lamp, expect.any(Number));
    expect(harness.registered).toHaveLength(0);
    expect(harness.unregistered).toHaveLength(0);
  });

  it('does not refresh a device removed from HomeKit', async () => {
    const lamp = makeDevice(1, 'Lamp');
    const fan = makeDevice(2, 'Fan');
    const { platform, applyFetchedState, discoverDevices } = makePlatform([
      lamp,
      fan,
    ]);
    await platform.discoverDevices();
    discoverDevices.mockResolvedValue([lamp]);
    await platform.discoverDevices();
    applyFetchedState.mockClear();

    discoverDevices.mockResolvedValue([fan]);
    await platform.refreshState();
    expect(applyFetchedState).not.toHaveBeenCalled();
  });

  it('reports a refresh that failed or found nothing', async () => {
    const { platform, discoverDevices } = makePlatform([]);
    expect(await platform.refreshState()).toBe(false);
    discoverDevices.mockRejectedValue(new Error('network down'));
    expect(await platform.refreshState()).toBe(false);
  });

  it('rediscovers devices on an interval', async () => {
    const { platform, discoverDevices } = makePlatform([makeDevice(1, 'Lamp')]);
    await platform.startDeviceDiscovery();
    expect(discoverDevices).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(15 * 60 * 1000);
    expect(discoverDevices).toHaveBeenCalledTimes(2);
  });

  it('stops discovery and refresh when Homebridge shuts down', async () => {
    const { platform, harness, discoverDevices, stopRefresh } = makePlatform([
      makeDevice(1, 'Lamp'),
    ]);
    await platform.startDeviceDiscovery();
    harness.shutdown();
    expect(stopRefresh).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(discoverDevices).toHaveBeenCalledTimes(1);
  });

  it('stops rediscovery on shutdown', async () => {
    const { platform, discoverDevices } = makePlatform([makeDevice(1, 'Lamp')]);
    await platform.startDeviceDiscovery();
    platform.stopDeviceDiscovery();

    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(discoverDevices).toHaveBeenCalledTimes(1);
  });
});
