import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LockAccessory } from '../lock.js';
import type { SmartRentPlatform } from '../../platform.js';
import type { SmartRentPlatformConfig } from '../../lib/config.js';
import type { SmartRentAccessory } from '../index.js';
import { SmartRentWebsocketClient, type WSEvent } from '../../lib/client.js';
import type { DeviceDataUnion } from '../../devices/index.js';

/**
 * Auto-lock runs against the real LockAccessory with a stubbed Homebridge API.
 * The rest tests the pure logic patterns extracted from the source:
 * - Auto-lock timer scheduling logic
 * - Battery level threshold comparison
 * - Jammed notification detection from event string
 * - State mapping from API string values to HAP characteristic values
 */

// HAP characteristic constants (matching homebridge values)
const LockTargetState = { SECURED: 1, UNSECURED: 0 };
// LockCurrentState values: SECURED=1, UNSECURED=0, JAMMED=3
const StatusLowBattery = { BATTERY_LEVEL_NORMAL: 0, BATTERY_LEVEL_LOW: 1 };

describe('Lock accessory pure logic', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('state mapping from API string values', () => {
    // From handleLockEvent: event.last_read_state === 'true' → SECURED
    function mapLockState(lastReadState: string) {
      return lastReadState === 'true'
        ? LockTargetState.SECURED
        : LockTargetState.UNSECURED;
    }

    it('maps "true" to SECURED', () => {
      expect(mapLockState('true')).toBe(LockTargetState.SECURED);
    });

    it('maps "false" to UNSECURED', () => {
      expect(mapLockState('false')).toBe(LockTargetState.UNSECURED);
    });

    it('maps any non-"true" string to UNSECURED', () => {
      expect(mapLockState('unknown')).toBe(LockTargetState.UNSECURED);
    });
  });

  describe('initial lock state from discovery', () => {
    // From constructor: initialLocked === 'true' || initialLocked === true
    function isLocked(value: string | boolean | number | null) {
      return value === 'true' || value === true;
    }

    it('string "true" is locked', () => {
      expect(isLocked('true')).toBe(true);
    });

    it('boolean true is locked', () => {
      expect(isLocked(true)).toBe(true);
    });

    it('string "false" is not locked', () => {
      expect(isLocked('false')).toBe(false);
    });

    it('boolean false is not locked', () => {
      expect(isLocked(false)).toBe(false);
    });

    it('null is not locked', () => {
      expect(isLocked(null)).toBe(false);
    });
  });

  describe('battery level threshold comparison', () => {
    // From handleStatusLowBatteryGet: batteryLevel <= threshold
    function isLowBattery(batteryLevel: number, threshold = 20) {
      return batteryLevel <= threshold
        ? StatusLowBattery.BATTERY_LEVEL_LOW
        : StatusLowBattery.BATTERY_LEVEL_NORMAL;
    }

    it('battery at threshold is LOW', () => {
      expect(isLowBattery(20, 20)).toBe(StatusLowBattery.BATTERY_LEVEL_LOW);
    });

    it('battery below threshold is LOW', () => {
      expect(isLowBattery(10, 20)).toBe(StatusLowBattery.BATTERY_LEVEL_LOW);
    });

    it('battery above threshold is NORMAL', () => {
      expect(isLowBattery(21, 20)).toBe(StatusLowBattery.BATTERY_LEVEL_NORMAL);
    });

    it('uses default threshold of 20 when not configured', () => {
      expect(isLowBattery(20)).toBe(StatusLowBattery.BATTERY_LEVEL_LOW);
      expect(isLowBattery(21)).toBe(StatusLowBattery.BATTERY_LEVEL_NORMAL);
    });

    it('custom threshold works', () => {
      expect(isLowBattery(15, 10)).toBe(StatusLowBattery.BATTERY_LEVEL_NORMAL);
      expect(isLowBattery(10, 10)).toBe(StatusLowBattery.BATTERY_LEVEL_LOW);
    });
  });

  describe('jammed notification detection', () => {
    // From handleNotificationEvent: message.includes('jammed')
    function isJammed(lastReadState: string | null | undefined): boolean {
      const message = (lastReadState ?? '').toLowerCase();
      return message.includes('jammed');
    }

    it('detects "jammed" in notification string', () => {
      expect(isJammed('Lock is jammed')).toBe(true);
    });

    it('detects "JAMMED" case-insensitively', () => {
      expect(isJammed('LOCK JAMMED')).toBe(true);
    });

    it('returns false for non-jammed notifications', () => {
      expect(isJammed('Lock locked successfully')).toBe(false);
    });

    it('handles null/undefined gracefully', () => {
      expect(isJammed(null)).toBe(false);
      expect(isJammed(undefined)).toBe(false);
    });
  });

  describe('auto-lock timer scheduling logic', () => {
    it('timer delay is minutes * 60 * 1000', () => {
      const minutes = 5;
      expect(minutes * 60 * 1000).toBe(300000);
    });

    it('does not schedule duplicate timers when timerSet is true', () => {
      // Logic from source: if (this.timerSet) return;
      let timerSet = false;
      let timerCount = 0;

      function scheduleAutoLock() {
        if (timerSet) return;
        timerSet = true;
        timerCount++;
      }

      scheduleAutoLock();
      scheduleAutoLock(); // should be no-op
      expect(timerCount).toBe(1);
    });
  });
});

describe('LockAccessory auto-lock', () => {
  const MINUTE_MS = 60 * 1000;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function createServiceStub() {
    const characteristic = {
      onGet: vi.fn(() => characteristic),
      onSet: vi.fn(() => characteristic),
    };
    const stub = {
      setCharacteristic: vi.fn(() => stub),
      getCharacteristic: vi.fn(() => characteristic),
      updateCharacteristic: vi.fn(() => stub),
      addOptionalCharacteristic: vi.fn(() => stub),
    };
    return stub;
  }

  // What SmartRent keeps returning when it missed the lock's state report.
  const STALE_UNLOCK = [
    {
      name: 'notifications',
      state: 'LOCK_VIA_RF',
      last_read_at: '2027-01-01T22:54:58Z',
    },
    { name: 'locked', state: 'false', last_read_at: '2027-01-01T22:52:55Z' },
  ];

  function createLock(
    config: Partial<SmartRentPlatformConfig>,
    locked: string | null = 'true',
    attributes: object[] = [{ name: 'locked', state: locked }]
  ) {
    const setState = vi.fn(async (): Promise<unknown[]> => []);
    const warn = vi.fn();
    const info = vi.fn();
    const platform = {
      log: { info, warn, error: vi.fn(), debug: vi.fn() },
      config,
      api: {
        hap: {
          Characteristic: {
            LockTargetState,
            LockCurrentState: LockTargetState,
          },
          Service: {},
        },
      },
      smartRentApi: { setState, websocket: { event: {} } },
    } as unknown as SmartRentPlatform;
    const accessory = {
      context: {
        device: {
          id: 1,
          name: 'Front Door',
          online: true,
          battery_level: 90,
          room: { hub_id: 2 },
          attributes,
        },
      },
      getService: vi.fn(() => createServiceStub()),
    } as unknown as SmartRentAccessory;

    platform.accessories = [accessory];
    const lock = new LockAccessory(platform, accessory);
    return { lock, platform, setState, warn, info };
  }

  async function unlock(config: Partial<SmartRentPlatformConfig>) {
    const { lock, setState } = createLock(config);
    await lock.handleLockTargetStateSet(LockTargetState.UNSECURED);
    setState.mockClear();
    return setState;
  }

  it('relocks after the configured delay', async () => {
    const setState = await unlock({
      enableAutoLock: true,
      autoLockDelayInMinutes: 2,
    });
    await vi.advanceTimersByTimeAsync(2 * MINUTE_MS - 1);
    expect(setState).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(setState).toHaveBeenCalledWith('2', '1', [
      { name: 'locked', state: true },
    ]);
  });

  it('relocks a door that is unlocked when Homebridge starts', async () => {
    const { setState } = createLock(
      { enableAutoLock: true, autoLockDelayInMinutes: 2 },
      'false'
    );
    await vi.advanceTimersByTimeAsync(2 * MINUTE_MS - 1);
    expect(setState).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(setState).toHaveBeenCalledTimes(1);
  });

  it('leaves a locked door alone when Homebridge starts', async () => {
    const { setState } = createLock({ enableAutoLock: true });
    await vi.advanceTimersByTimeAsync(60 * MINUTE_MS);
    expect(setState).not.toHaveBeenCalled();
  });

  it('leaves a door alone when Homebridge starts on an old unlocked state', async () => {
    const { lock, setState, info } = createLock(
      { enableAutoLock: true, autoLockDelayInMinutes: 2 },
      'false',
      STALE_UNLOCK
    );
    expect(await lock.handleLockCurrentStateGet()).toBe(
      LockTargetState.SECURED
    );
    await vi.advanceTimersByTimeAsync(60 * MINUTE_MS);
    expect(setState).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith(
      'Ignoring old unlocked state of "Front Door", it has locked since'
    );
  });

  it('relocks at start when the unlocked state is newer than the lock confirmation', async () => {
    const { setState, info } = createLock(
      { enableAutoLock: true, autoLockDelayInMinutes: 2 },
      'false',
      [
        STALE_UNLOCK[0],
        { ...STALE_UNLOCK[1], last_read_at: '2027-01-01T22:56:00Z' },
      ]
    );
    await vi.advanceTimersByTimeAsync(2 * MINUTE_MS);
    expect(setState).toHaveBeenCalledTimes(1);
    expect(info).not.toHaveBeenCalledWith(
      expect.stringContaining('Ignoring old unlocked state')
    );
  });

  it.each([null, ''])(
    'does not relock at start when the state is %j',
    async state => {
      const { setState } = createLock({ enableAutoLock: true }, state);
      await vi.advanceTimersByTimeAsync(60 * MINUTE_MS);
      expect(setState).not.toHaveBeenCalled();
    }
  );

  const report = (lock: LockAccessory, last_read_state: string) =>
    lock.handleLockEvent({ name: 'locked', last_read_state } as WSEvent);

  it('tries a failed relock again, up to 3 times', async () => {
    const { lock, setState, warn } = createLock({ enableAutoLock: true });
    setState.mockRejectedValue(new Error('offline'));
    await report(lock, 'false');
    await vi.advanceTimersByTimeAsync(60 * MINUTE_MS);
    expect(setState).toHaveBeenCalledTimes(3);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('stops when the lock keeps reporting unlocked', async () => {
    const { lock, setState } = createLock({ enableAutoLock: true });
    for (let i = 0; i < 10; i++) {
      await report(lock, 'false');
      await vi.advanceTimersByTimeAsync(15 * MINUTE_MS);
    }
    expect(setState).toHaveBeenCalledTimes(3);
  });

  it('starts over once the lock reports locked', async () => {
    const { lock, setState } = createLock({ enableAutoLock: true });
    for (let i = 0; i < 6; i++) {
      await report(lock, 'false');
      await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);
      await report(lock, 'true');
    }
    expect(setState).toHaveBeenCalledTimes(6);
  });

  // SmartRent can keep `locked` at false after the lock confirmed a command.
  it('keeps a relocked door locked when a poll returns the old state', async () => {
    const { lock, platform, setState } = createLock({
      enableAutoLock: true,
      autoLockDelayInMinutes: 2,
    });
    Object.assign(platform.api, { user: { storagePath: () => '/tmp/hb' } });
    const websocket = new SmartRentWebsocketClient(platform);
    websocket.event = { 1: (event: WSEvent) => lock.handleLockEvent(event) };

    await report(lock, 'false');
    await vi.advanceTimersByTimeAsync(2 * MINUTE_MS);
    expect(setState).toHaveBeenCalledTimes(1);

    for (let i = 0; i < 2; i++) {
      await vi.advanceTimersByTimeAsync(15 * MINUTE_MS);
      websocket.applyFetchedState(
        { id: 1, attributes: STALE_UNLOCK } as unknown as DeviceDataUnion,
        Date.now()
      );
      expect(await lock.handleLockCurrentStateGet()).toBe(
        LockTargetState.SECURED
      );
    }
    await vi.advanceTimersByTimeAsync(15 * MINUTE_MS);
    expect(setState).toHaveBeenCalledTimes(1);
  });

  function deferred() {
    let resolve: (value: unknown[]) => void = () => {};
    let reject: (error: Error) => void = () => {};
    const promise = new Promise<unknown[]>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  it('does not lock a door removed while a relock was failing', async () => {
    const { lock, platform, setState } = createLock({ enableAutoLock: true });
    const reply = deferred();
    setState.mockReturnValue(reply.promise);
    await report(lock, 'false');
    await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);
    platform.accessories = [];
    lock.dispose();
    reply.reject(new Error('offline'));
    await vi.advanceTimersByTimeAsync(60 * MINUTE_MS);
    expect(setState).toHaveBeenCalledTimes(1);
  });

  it('keeps one timer when the door is used while a relock fails', async () => {
    const { lock, setState } = createLock({ enableAutoLock: true });
    const reply = deferred();
    setState.mockReturnValueOnce(reply.promise);
    await report(lock, 'false');
    await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);
    await report(lock, 'true');
    await report(lock, 'false');
    reply.reject(new Error('offline'));
    await vi.advanceTimersByTimeAsync(MINUTE_MS);
    await report(lock, 'true');
    await vi.advanceTimersByTimeAsync(60 * MINUTE_MS);
    expect(setState).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      'HomeKit',
      (lock: LockAccessory) =>
        lock.handleLockTargetStateSet(LockTargetState.UNSECURED),
      3,
    ],
    ['hand', (lock: LockAccessory) => report(lock, 'false'), 2],
  ])(
    'relocks a door unlocked by %s before a late relock reply',
    async (_name, unlockDoor, commands) => {
      const { lock, setState } = createLock({ enableAutoLock: true });
      const reply = deferred();
      setState.mockReturnValueOnce(reply.promise);
      await report(lock, 'false');
      await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);
      await unlockDoor(lock);
      reply.resolve([]);
      await vi.advanceTimersByTimeAsync(0);
      expect(await lock.handleLockCurrentStateGet()).toBe(
        LockTargetState.UNSECURED
      );
      await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);
      expect(setState).toHaveBeenCalledTimes(commands);
    }
  );

  it('starts over after an unlock from HomeKit', async () => {
    const { lock, setState } = createLock({ enableAutoLock: true });
    setState.mockRejectedValue(new Error('offline'));
    await report(lock, 'false');
    await vi.advanceTimersByTimeAsync(60 * MINUTE_MS);
    setState.mockReset().mockResolvedValue([]);
    await lock.handleLockTargetStateSet(LockTargetState.UNSECURED);
    await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);
    expect(setState).toHaveBeenCalledTimes(2);
  });

  it('relocks after 5 minutes when no delay is configured', async () => {
    const setState = await unlock({ enableAutoLock: true });
    await vi.advanceTimersByTimeAsync(5 * MINUTE_MS - 1);
    expect(setState).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(setState).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['auto-lock is not enabled', {}],
    ['the delay is 0', { enableAutoLock: true, autoLockDelayInMinutes: 0 }],
  ])('does not relock when %s', async (_name, config) => {
    const setState = await unlock(config);
    await vi.advanceTimersByTimeAsync(60 * MINUTE_MS);
    expect(setState).not.toHaveBeenCalled();
  });
});
