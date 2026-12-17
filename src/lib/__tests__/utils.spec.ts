import { AxiosError, AxiosHeaders } from 'axios';
import {
  findStateByName,
  formatAttributes,
  formatDevice,
  formatError,
} from '../utils.js';
import { DeviceAttribute, DeviceDataUnion } from '../../devices/index.js';

describe('findStateByName', () => {
  beforeEach(() => vi.clearAllMocks());

  it('finds matching attribute by name and returns its state', () => {
    const attrs: DeviceAttribute[] = [
      { name: 'locked', state: 'true' },
      { name: 'battery', state: 80 },
    ];
    expect(findStateByName(attrs, 'locked')).toBe('true');
  });

  it('returns null when no match found', () => {
    const attrs: DeviceAttribute[] = [{ name: 'locked', state: 'true' }];
    expect(findStateByName(attrs, 'missing')).toBeNull();
  });

  it('returns null for empty array', () => {
    expect(findStateByName([], 'anything')).toBeNull();
  });

  it('handles string state', () => {
    const attrs: DeviceAttribute[] = [{ name: 'mode', state: 'cool' }];
    expect(findStateByName(attrs, 'mode')).toBe('cool');
  });

  it('handles number state', () => {
    const attrs: DeviceAttribute[] = [{ name: 'temp', state: 72 }];
    expect(findStateByName(attrs, 'temp')).toBe(72);
  });

  it('handles boolean state', () => {
    const attrs: DeviceAttribute[] = [{ name: 'on', state: true }];
    expect(findStateByName(attrs, 'on')).toBe(true);
  });

  it('handles null state', () => {
    const attrs: DeviceAttribute[] = [{ name: 'level', state: null }];
    expect(findStateByName(attrs, 'level')).toBeNull();
  });

  it('returns first match when duplicates exist', () => {
    const attrs: DeviceAttribute[] = [
      { name: 'mode', state: 'first' },
      { name: 'mode', state: 'second' },
    ];
    expect(findStateByName(attrs, 'mode')).toBe('first');
  });
});

describe('formatAttributes', () => {
  it('joins attributes as name=state pairs', () => {
    const attrs: DeviceAttribute[] = [
      { name: 'current_temp', state: 75 },
      { name: 'mode', state: 'cool' },
    ];
    expect(formatAttributes(attrs)).toBe('current_temp=75, mode=cool');
  });

  it('returns an empty string for no attributes', () => {
    expect(formatAttributes([])).toBe('');
  });
});

describe('formatDevice', () => {
  const device = {
    id: 3629130,
    name: 'Closet - Leak Sensor',
    type: 'sensor_notification',
    online: true,
    attributes: [{ name: 'leak', state: 'false' }],
  } as unknown as DeviceDataUnion;

  it('summarizes an online device on one line', () => {
    expect(formatDevice(device)).toBe(
      'Closet - Leak Sensor (3629130, sensor_notification): leak=false'
    );
  });

  it('flags an offline device', () => {
    expect(formatDevice({ ...device, online: false })).toBe(
      'Closet - Leak Sensor (3629130, sensor_notification, offline): leak=false'
    );
  });
});

describe('formatError', () => {
  const config = {
    method: 'get',
    url: '/units',
    headers: new AxiosHeaders({ Authorization: 'Bearer secret' }),
  };

  it('reduces an HTTP error response to status and request', () => {
    const error = new AxiosError(
      'Request failed with status code 502',
      'ERR_BAD_RESPONSE',
      config,
      {},
      {
        status: 502,
        statusText: 'Bad Gateway',
        headers: {},
        config,
        data: { title: 'Error 502: Bad gateway' },
      }
    );
    expect(formatError(error)).toBe('502 Bad Gateway (GET /units)');
  });

  it('keeps the axios message when no response arrived', () => {
    const error = new AxiosError(
      'timeout of 10000ms exceeded',
      'ECONNABORTED',
      config
    );
    expect(formatError(error)).toBe('timeout of 10000ms exceeded (GET /units)');
  });

  it('uses the message of any other error', () => {
    expect(formatError(new Error('boom'))).toBe('boom');
    expect(formatError('plain')).toBe('plain');
  });
});
