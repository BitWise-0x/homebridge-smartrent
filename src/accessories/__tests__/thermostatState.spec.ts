import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ThermostatAccessory } from '../thermostat.js';
import type { SmartRentPlatform } from '../../platform.js';
import type { SmartRentAccessory } from '../index.js';

/**
 * These tests exercise the real ThermostatAccessory against a stubbed Homebridge
 * API so the promise wiring in _getState() is covered. A reimplementation of the
 * caching logic would not catch an unhandled rejection, since the defect is in
 * how the promise chain is built rather than in any value it produces.
 */

const Characteristic = {
  SerialNumber: 'SerialNumber',
  Name: 'Name',
  StatusActive: 'StatusActive',
  CurrentHeatingCoolingState: { OFF: 0, HEAT: 1, COOL: 2 },
  TargetHeatingCoolingState: { OFF: 0, HEAT: 1, COOL: 2, AUTO: 3 },
  CurrentTemperature: 'CurrentTemperature',
  TargetTemperature: 'TargetTemperature',
  TemperatureDisplayUnits: {
    CELSIUS: 0,
    FAHRENHEIT: 1,
  },
  CurrentRelativeHumidity: 'CurrentRelativeHumidity',
  CoolingThresholdTemperature: 'CoolingThresholdTemperature',
  HeatingThresholdTemperature: 'HeatingThresholdTemperature',
  On: 'On',
  ConfiguredName: 'ConfiguredName',
};

const Service = {
  AccessoryInformation: 'AccessoryInformation',
  Thermostat: 'Thermostat',
  Fan: 'Fan',
};

function createCharacteristicStub() {
  const stub = {
    onGet: vi.fn(() => stub),
    onSet: vi.fn<(handler: (value: number) => Promise<void>) => unknown>(
      () => stub
    ),
    setProps: vi.fn(() => stub),
    updateValue: vi.fn(() => stub),
  };
  return stub;
}

function createServiceStub() {
  const stub = {
    setCharacteristic: vi.fn(() => stub),
    getCharacteristic: vi.fn<
      (name: unknown) => ReturnType<typeof createCharacteristicStub>
    >(() => createCharacteristicStub()),
    updateCharacteristic: vi.fn(() => stub),
    addOptionalCharacteristic: vi.fn(() => stub),
  };
  return stub;
}

const THERMOSTAT_ATTRIBUTES = [
  { name: 'mode', state: 'cool' },
  { name: 'operating_state', state: 'cooling' },
  { name: 'current_temp', state: '67' },
  { name: 'current_humidity', state: '50' },
  { name: 'cooling_setpoint', state: '67' },
  { name: 'heating_setpoint', state: '70' },
  { name: 'fan_mode', state: 'auto' },
];

/**
 * Node reports unhandled rejections once the microtask queue has drained and the
 * event loop has turned, so give it a couple of macrotask ticks to fire.
 */
async function flushRejections() {
  for (let i = 0; i < 3; i++) {
    await new Promise(resolve => setImmediate(resolve));
  }
}

function createHarness(
  getState: () => Promise<unknown>,
  attributes = THERMOSTAT_ATTRIBUTES
) {
  const log = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    success: vi.fn(),
    log: vi.fn(),
  };

  const thermostatService = createServiceStub();

  const platform = {
    log,
    config: { temperatureUnit: 'fahrenheit' },
    api: { hap: { Characteristic, Service } },
    smartRentApi: {
      getState: vi.fn(getState),
      setState: vi.fn(async () => THERMOSTAT_ATTRIBUTES),
      websocket: { event: {} as Record<string, unknown> },
    },
  } as unknown as SmartRentPlatform;

  const accessory = {
    context: {
      device: {
        id: 3636398,
        name: 'Thermostat',
        online: true,
        room: { hub_id: 675084 },
        attributes,
      },
    },
    getService: vi.fn((name: string) =>
      name === Service.Thermostat ? thermostatService : createServiceStub()
    ),
    addService: vi.fn(() => createServiceStub()),
  } as unknown as SmartRentAccessory;

  const sendEvent = (name: string, last_read_state: string) => {
    const handler = platform.smartRentApi.websocket.event['3636398'] as (
      event: unknown
    ) => void;
    handler({ name, last_read_state });
  };

  return { platform, accessory, log, thermostatService, sendEvent };
}

describe('ThermostatAccessory state fetching', () => {
  let unhandled: unknown[];
  let onUnhandled: (reason: unknown) => void;

  beforeEach(() => {
    unhandled = [];
    onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);
  });

  afterEach(() => {
    process.off('unhandledRejection', onUnhandled);
  });

  it('does not emit an unhandled rejection when the state request fails', async () => {
    const timeout = Object.assign(new Error('timeout of 10000ms exceeded'), {
      code: 'ETIMEDOUT',
    });
    const { platform, accessory } = createHarness(() =>
      Promise.reject(timeout)
    );
    const thermostat = new ThermostatAccessory(platform, accessory);

    // Mirrors HomeKit issuing several characteristic reads at once, which all
    // dedupe onto a single in-flight request.
    await Promise.all([
      thermostat.handleCurrentHeatingCoolingStateGet(),
      thermostat.handleCurrentTemperatureGet(),
      thermostat.handleCoolingThresholdTemperatureGet(),
      thermostat.handleHeatingThresholdTemperatureGet(),
    ]);

    // Let any orphaned promise chain settle and report.
    await flushRejections();

    expect(unhandled).toEqual([]);
  });

  it('dedupes concurrent reads onto a single API request', async () => {
    const { platform, accessory } = createHarness(async () => [
      ...THERMOSTAT_ATTRIBUTES,
    ]);
    const thermostat = new ThermostatAccessory(platform, accessory);

    await Promise.all([
      thermostat.handleCurrentHeatingCoolingStateGet(),
      thermostat.handleCurrentTemperatureGet(),
      thermostat.handleCoolingThresholdTemperatureGet(),
      thermostat.handleHeatingThresholdTemperatureGet(),
    ]);

    expect(platform.smartRentApi.getState).toHaveBeenCalledTimes(1);
  });

  it('serves a successful result from cache on subsequent reads', async () => {
    const { platform, accessory } = createHarness(async () => [
      ...THERMOSTAT_ATTRIBUTES,
    ]);
    const thermostat = new ThermostatAccessory(platform, accessory);

    await thermostat.handleCurrentTemperatureGet();
    await thermostat.handleCurrentTemperatureGet();

    expect(platform.smartRentApi.getState).toHaveBeenCalledTimes(1);
  });

  it('retries the API after a failure instead of serving a cached rejection', async () => {
    let calls = 0;
    const { platform, accessory } = createHarness(() => {
      calls++;
      if (calls === 1) {
        return Promise.reject(new Error('timeout of 10000ms exceeded'));
      }
      return Promise.resolve(THERMOSTAT_ATTRIBUTES);
    });
    const thermostat = new ThermostatAccessory(platform, accessory);

    await thermostat.handleCurrentTemperatureGet();
    await flushRejections();

    // A failed lookup must not be cached; the next read should hit the API again
    // and return the real value rather than the stale constructor default.
    const value = await thermostat.handleCurrentTemperatureGet();

    expect(calls).toBe(2);
    expect(value).toBe(19.4);
  });
});

describe('ThermostatAccessory remote changes', () => {
  const { CurrentHeatingCoolingState, TargetHeatingCoolingState } =
    Characteristic;

  function withStates(states: Record<string, string>) {
    return THERMOSTAT_ATTRIBUTES.map(attr => ({
      ...attr,
      state: states[attr.name] ?? attr.state,
    }));
  }

  function setup(attributes = THERMOSTAT_ATTRIBUTES) {
    const harness = createHarness(async () => attributes, attributes);
    const thermostat = new ThermostatAccessory(
      harness.platform,
      harness.accessory
    );
    const { getCharacteristic } = harness.thermostatService;
    const index = getCharacteristic.mock.calls.findIndex(
      ([name]) => name === Characteristic.TargetTemperature
    );
    const { onSet } = getCharacteristic.mock.results[index].value;
    const setTargetTemperature = onSet.mock.calls[0][0];
    return { ...harness, thermostat, setTargetTemperature };
  }

  it.each([
    ['cool', 'cooling_setpoint'],
    ['off', 'cooling_setpoint'],
    ['heat', 'heating_setpoint'],
    ['aux_heat', 'heating_setpoint'],
    ['auto', 'heating_setpoint'],
  ])('in %s mode pushes a new %s as the target', (mode, setpoint) => {
    const { thermostatService, sendEvent } = setup(withStates({ mode }));
    sendEvent(setpoint, '75');
    expect(thermostatService.updateCharacteristic).toHaveBeenCalledWith(
      Characteristic.TargetTemperature,
      23.9
    );
  });

  it('does not push the setpoint the mode does not use', () => {
    const { thermostatService, sendEvent } = setup();
    sendEvent('heating_setpoint', '75');
    expect(thermostatService.updateCharacteristic).not.toHaveBeenCalledWith(
      Characteristic.TargetTemperature,
      23.9
    );
  });

  it('pushes the setpoint of the new mode when the mode changes', () => {
    const { thermostatService, sendEvent } = setup();
    sendEvent('mode', 'heat');
    expect(thermostatService.updateCharacteristic).toHaveBeenCalledWith(
      Characteristic.TargetTemperature,
      21.1
    );
  });

  it.each([
    ['cool', 'cooling_setpoint'],
    ['off', 'cooling_setpoint'],
    ['heat', 'heating_setpoint'],
    ['auto', 'heating_setpoint'],
  ])('in %s mode a new target writes the %s', async (mode, setpoint) => {
    const { platform, setTargetTemperature } = setup(withStates({ mode }));
    await setTargetTemperature(22);
    expect(platform.smartRentApi.setState).toHaveBeenCalledWith(
      '675084',
      '3636398',
      [{ name: setpoint, state: '72' }]
    );
  });

  // A scene can turn the heat on and set the temperature in one request,
  // while the thermostat still reports off.
  it('writes the heating setpoint when a scene turns the heat on', async () => {
    const { platform, thermostat, setTargetTemperature } = setup(
      withStates({ mode: 'off' })
    );
    await Promise.all([
      setTargetTemperature(22),
      thermostat.handleTargetHeatingCoolingStateSet(
        TargetHeatingCoolingState.HEAT
      ),
    ]);
    expect(platform.smartRentApi.setState).toHaveBeenCalledWith(
      '675084',
      '3636398',
      [{ name: 'heating_setpoint', state: '72' }]
    );
  });

  it('reads fresh state after an event', async () => {
    const { platform, sendEvent, thermostat } = setup();
    await thermostat.handleTargetTemperatureGet();
    sendEvent('cooling_setpoint', '75');
    await thermostat.handleTargetTemperatureGet();
    expect(platform.smartRentApi.getState).toHaveBeenCalledTimes(2);
  });

  it('stays idle when the mode changes and nothing is running', () => {
    const { thermostatService, sendEvent } = setup(
      withStates({ mode: 'off', operating_state: 'idle' })
    );
    sendEvent('mode', 'heat');
    expect(thermostatService.updateCharacteristic).toHaveBeenCalledWith(
      TargetHeatingCoolingState,
      TargetHeatingCoolingState.HEAT
    );
    expect(thermostatService.updateCharacteristic).not.toHaveBeenCalledWith(
      CurrentHeatingCoolingState,
      CurrentHeatingCoolingState.HEAT
    );
  });

  it('uses the mode when the thermostat reports no operating state', () => {
    const { thermostatService, sendEvent } = setup(
      THERMOSTAT_ATTRIBUTES.filter(attr => attr.name !== 'operating_state')
    );
    sendEvent('mode', 'heat');
    expect(thermostatService.updateCharacteristic).toHaveBeenCalledWith(
      CurrentHeatingCoolingState,
      CurrentHeatingCoolingState.HEAT
    );
  });

  it('keeps the current state when HomeKit sets the mode', async () => {
    const attributes = withStates({ mode: 'auto', operating_state: 'idle' });
    const { platform, thermostat } = setup(attributes);
    vi.mocked(platform.smartRentApi.setState).mockResolvedValue(attributes);
    vi.mocked(platform.smartRentApi.getState).mockRejectedValue(
      new Error('offline')
    );
    await thermostat.handleTargetHeatingCoolingStateSet(
      TargetHeatingCoolingState.AUTO
    );
    expect(await thermostat.handleCurrentHeatingCoolingStateGet()).toBe(
      CurrentHeatingCoolingState.OFF
    );
  });
});
