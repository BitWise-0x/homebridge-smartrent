import { CharacteristicValue, Service } from 'homebridge';
import { SmartRentPlatform } from '../platform.js';
import type { SmartRentAccessory } from './index.js';
import { LockData } from '../devices/lock.js';
import { WSEvent } from '../lib/client.js';
import { findStateByName, formatError, isStaleUnlock } from '../lib/utils.js';

/** Auto-lock commands sent before giving up on a lock that stays unlocked. */
const MAX_RELOCKS = 3;

/**
 * Lock Accessory
 * An instance of this class is created for each accessory the platform registers
 * Each accessory may expose multiple services of different service types.
 */
export class LockAccessory {
  private readonly service: Service;
  private readonly battery: Service;
  private timer?: NodeJS.Timeout;
  // Auto-lock commands since the lock last reported locked or HomeKit set it.
  private _relocks = 0;
  // Bumped by each command and unlock report, so a late reply to an older
  // command cannot mark an open door locked.
  private _revision = 0;
  private _batteryDataCache: Promise<LockData> | null = null;
  private _cachedBatteryLevel: number;

  private readonly state: {
    hubId: string;
    deviceId: string;
    locked: {
      current: CharacteristicValue;
      target: CharacteristicValue;
    };
  };

  constructor(
    private readonly platform: SmartRentPlatform,
    private readonly accessory: SmartRentAccessory
  ) {
    const device = this.accessory.context.device;

    // Populate initial lock state from discovery data
    const initialLocked = findStateByName(device.attributes, 'locked');
    const staleUnlock = isStaleUnlock(device.attributes);
    if (staleUnlock) {
      this.platform.log.info(
        `Ignoring old unlocked state of "${device.name}", it has locked since`
      );
    }
    const isLocked =
      staleUnlock || initialLocked === 'true' || initialLocked === true;
    const initialValue = isLocked
      ? this.platform.api.hap.Characteristic.LockTargetState.SECURED
      : this.platform.api.hap.Characteristic.LockTargetState.UNSECURED;

    this.state = {
      hubId: device.room.hub_id.toString(),
      deviceId: device.id.toString(),
      locked: {
        current: initialValue,
        target: initialValue,
      },
    };

    this._cachedBatteryLevel = Math.round(Number(device.battery_level ?? 100));

    // set accessory information
    this.accessory
      .getService(this.platform.api.hap.Service.AccessoryInformation)!
      .setCharacteristic(
        this.platform.api.hap.Characteristic.SerialNumber,
        this.accessory.context.device.id.toString()
      );

    // set the battery level service for the lock accessory
    this.battery =
      this.accessory.getService(this.platform.api.hap.Service.Battery) ||
      this.accessory.addService(this.platform.api.hap.Service.Battery);
    this.battery.addOptionalCharacteristic(
      this.platform.api.hap.Characteristic.ConfiguredName
    );
    this.battery.setCharacteristic(
      this.platform.api.hap.Characteristic.ConfiguredName,
      `${accessory.context.device.name} Battery`
    );
    this.battery
      .getCharacteristic(this.platform.api.hap.Characteristic.BatteryLevel)
      .onGet(this.handleBatteryLevelGet.bind(this));
    this.battery
      .getCharacteristic(this.platform.api.hap.Characteristic.StatusLowBattery)
      .onGet(this.handleStatusLowBatteryGet.bind(this));

    // get the LockMechanism service if it exists, otherwise create a new LockMechanism service
    this.service =
      this.accessory.getService(this.platform.api.hap.Service.LockMechanism) ||
      this.accessory.addService(this.platform.api.hap.Service.LockMechanism);

    // set the service name, this is what is displayed as the default name on the Home app
    this.service.setCharacteristic(
      this.platform.api.hap.Characteristic.Name,
      accessory.context.device.name
    );

    this.service
      .getCharacteristic(this.platform.api.hap.Characteristic.StatusActive)
      .onGet(() => this.accessory.context.device.online);

    // create handlers for required characteristics
    // see https://developers.homebridge.io/#/service/LockMechanism
    this.service
      .getCharacteristic(this.platform.api.hap.Characteristic.LockCurrentState)
      .onGet(this.handleLockCurrentStateGet.bind(this));

    this.service
      .getCharacteristic(this.platform.api.hap.Characteristic.LockTargetState)
      .onGet(this.handleLockTargetStateGet.bind(this))
      .onSet(this.handleLockTargetStateSet.bind(this));

    // subscribe to the lock state change event
    this.platform.smartRentApi.websocket.event[this.state.deviceId] =
      this.handleLockEvent.bind(this);

    // a restart drops the timer of a door left unlocked
    if (!isLocked && (initialLocked === 'false' || initialLocked === false)) {
      this.scheduleAutoLock(initialValue);
    }
  }

  private _getBatteryData(): Promise<LockData> {
    if (!this._batteryDataCache) {
      this._batteryDataCache = this.platform.smartRentApi.getData<LockData>(
        this.state.hubId,
        this.state.deviceId
      );
      this._batteryDataCache
        .then(data => {
          this._cachedBatteryLevel = Math.round(Number(data.battery_level));
        })
        .finally(() => {
          setTimeout(() => {
            this._batteryDataCache = null;
          }, 30000);
        });
    }
    return this._batteryDataCache;
  }

  /**
   * Handle requests to get the current value of the "Battery Level" characteristic
   */
  async handleBatteryLevelGet(): Promise<CharacteristicValue> {
    const deviceName = this.accessory.context.device.name;
    this.platform.log.debug(`Reading battery level for "${deviceName}"`);

    try {
      const lockData = await this._getBatteryData();
      const batteryLevel = Math.round(Number(lockData.battery_level));
      this.platform.log.info(`"${deviceName}" battery level: ${batteryLevel}%`);
      return batteryLevel;
    } catch (error) {
      this.platform.log.error(
        `Failed to get battery level for "${deviceName}":`,
        formatError(error)
      );
      return this._cachedBatteryLevel;
    }
  }

  async handleStatusLowBatteryGet(): Promise<CharacteristicValue> {
    const deviceName = this.accessory.context.device.name;
    try {
      const lockData = await this._getBatteryData();
      const batteryLevel = Math.round(Number(lockData.battery_level));
      const threshold = this.platform.config.lowBatteryThreshold ?? 20;
      return batteryLevel <= threshold
        ? this.platform.api.hap.Characteristic.StatusLowBattery
            .BATTERY_LEVEL_LOW
        : this.platform.api.hap.Characteristic.StatusLowBattery
            .BATTERY_LEVEL_NORMAL;
    } catch (error) {
      this.platform.log.error(
        `Failed to get low battery status for "${deviceName}":`,
        formatError(error)
      );
      const threshold = this.platform.config.lowBatteryThreshold ?? 20;
      return this._cachedBatteryLevel <= threshold
        ? this.platform.api.hap.Characteristic.StatusLowBattery
            .BATTERY_LEVEL_LOW
        : this.platform.api.hap.Characteristic.StatusLowBattery
            .BATTERY_LEVEL_NORMAL;
    }
  }

  private readonly LOCKED: string = 'locked';

  /**
   * Handle requests to get the current value of the "Lock Current State" characteristic
   */
  async handleLockCurrentStateGet(): Promise<CharacteristicValue> {
    const deviceName = this.accessory.context.device.name;
    this.platform.log.debug(`Reading lock state for "${deviceName}"`);
    return this.state.locked.current;
  }

  /**
   * Handle requests to get the current value of the "Lock Target State" characteristic
   */
  async handleLockTargetStateGet(): Promise<CharacteristicValue> {
    this.platform.log.debug(
      'Triggered GET LockTargetState',
      this.state.locked.target
    );
    return this.state.locked.target;
  }

  /**
   * Handle requests to set the "Lock Target State" characteristic
   */
  async handleLockTargetStateSet(value: CharacteristicValue) {
    this._relocks = 0;
    await this._setLocked(value);
  }

  private async _setLocked(value: CharacteristicValue) {
    const deviceName = this.accessory.context.device.name;
    const targetState =
      value === this.platform.api.hap.Characteristic.LockTargetState.SECURED
        ? 'LOCK'
        : 'UNLOCK';

    this.platform.log.info(`Setting "${deviceName}" to ${targetState}`);

    const revision = ++this._revision;

    try {
      this.state.locked.target = value;
      const attributes = [{ name: this.LOCKED, state: !!value }];

      await this.platform.smartRentApi.setState<LockData>(
        this.state.hubId,
        this.state.deviceId,
        attributes
      );

      this.platform.log.info(
        `Successfully set "${deviceName}" to ${targetState}`
      );
      if (revision !== this._revision) {
        return;
      }

      // Update current state to match target after successful API call
      const currentStateValue = value
        ? this.platform.api.hap.Characteristic.LockCurrentState.SECURED
        : this.platform.api.hap.Characteristic.LockCurrentState.UNSECURED;
      this.state.locked.current = currentStateValue;
      this.service.updateCharacteristic(
        this.platform.api.hap.Characteristic.LockCurrentState,
        currentStateValue
      );

      this.scheduleAutoLock(value);
    } catch (error) {
      this.platform.log.error(
        `Failed to set "${deviceName}" to ${targetState}:`,
        formatError(error)
      );
      throw error;
    }
  }

  /**
   * Cancel the pending auto-lock. Called when the accessory is removed from
   * HomeKit: otherwise the timer still fires and locks a physical door the
   * user has just removed, then writes to a detached service.
   */
  dispose(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private scheduleAutoLock(value: CharacteristicValue) {
    const delayInMinutes = this.platform.config.autoLockDelayInMinutes ?? 5;
    if (
      value !==
        this.platform.api.hap.Characteristic.LockTargetState.UNSECURED ||
      !this.platform.config.enableAutoLock ||
      !delayInMinutes
    ) {
      if (this.timer) {
        this.platform.log.debug('Lock is locked, clearing timer');
        this.dispose();
      }
      return;
    }
    if (this.timer || this._relocks > MAX_RELOCKS) {
      return;
    }
    if (this._relocks === MAX_RELOCKS) {
      this._relocks++;
      this.platform.log.warn(
        `"${this.accessory.context.device.name}" did not report locked after ${MAX_RELOCKS} auto-lock attempts, giving up until it does`
      );
      return;
    }
    this.platform.log.debug(
      'Lock is unlocked, starting timer to relock in ',
      delayInMinutes,
      ' minutes'
    );
    this.timer = setTimeout(() => this._relock(), delayInMinutes * 60 * 1000);
  }

  private async _relock() {
    this.timer = undefined;
    const inHomeKit = this.platform.accessories.some(
      accessory => accessory.UUID === this.accessory.UUID
    );
    if (!inHomeKit) {
      return;
    }
    this._relocks++;
    try {
      this.platform.log.debug('Relocking lock');
      await this._setLocked(
        this.platform.api.hap.Characteristic.LockTargetState.SECURED
      );
    } catch (error) {
      this.platform.log.error('Auto-lock failed:', formatError(error));
      this.scheduleAutoLock(this.state.locked.current);
    }
  }

  /**
   * Handle lock websocket events
   */
  async handleLockEvent(event: WSEvent) {
    this.platform.log.debug(
      `Device ${this.state.deviceId} state changed: ${event.name}=${event.last_read_state}`
    );

    if (event.name === 'notifications') {
      this.handleNotificationEvent(event);
      return;
    }

    if (event.name !== this.LOCKED) {
      return;
    }

    const currentValue =
      event.last_read_state === 'true'
        ? this.platform.api.hap.Characteristic.LockTargetState.SECURED
        : this.platform.api.hap.Characteristic.LockTargetState.UNSECURED;
    const previousCurrent = this.state.locked.current;
    this.state.locked.current = currentValue;
    this.state.locked.target = currentValue;
    if (
      currentValue ===
      this.platform.api.hap.Characteristic.LockTargetState.SECURED
    ) {
      this._relocks = 0;
    } else {
      this._revision++;
    }

    if (previousCurrent !== currentValue) {
      this.service.updateCharacteristic(
        this.platform.api.hap.Characteristic.LockCurrentState,
        currentValue
      );
      this.service.updateCharacteristic(
        this.platform.api.hap.Characteristic.LockTargetState,
        currentValue
      );
    }
    this.scheduleAutoLock(currentValue);
  }

  private handleNotificationEvent(event: WSEvent) {
    const deviceName = this.accessory.context.device.name;
    const message = event.last_read_state?.toLowerCase() ?? '';

    this.platform.log.debug(
      `Lock "${deviceName}" notification: "${event.last_read_state}"`
    );

    if (message.includes('jammed')) {
      this.platform.log.warn(`Lock "${deviceName}" is jammed!`);
      this.service.updateCharacteristic(
        this.platform.api.hap.Characteristic.LockCurrentState,
        this.platform.api.hap.Characteristic.LockCurrentState.JAMMED
      );
    }
  }
}
