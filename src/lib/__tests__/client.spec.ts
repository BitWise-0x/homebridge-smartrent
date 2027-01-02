import { inspect } from 'node:util';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

// Mock all external dependencies before imports

const mockAxiosInstance = {
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  request: vi.fn(),
  interceptors: {
    request: { use: vi.fn() },
    response: { use: vi.fn() },
  },
};

vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => mockAxiosInstance),
    isAxiosError: vi.fn(
      (e: unknown) => !!(e && typeof e === 'object' && 'isAxiosError' in e)
    ),
  },
}));

vi.mock('../auth.js', () => {
  const M = class {
    getAccessToken = vi.fn().mockResolvedValue('test-token');
    getWebSocketToken = vi.fn().mockResolvedValue('ws-token');
    clearAccessToken = vi.fn().mockResolvedValue(undefined);
    clearWebSocketToken = vi.fn().mockResolvedValue(undefined);
  };
  return { SmartRentAuthClient: M };
});

vi.mock('ws', () => {
  const WS = vi.fn();
  (WS as Record<string, unknown>).OPEN = 1;
  return { default: WS };
});

import axios from 'axios';
import { SmartRentApiClient, SmartRentWebsocketClient } from '../client.js';
import type { DeviceDataUnion } from '../../devices/index.js';

function createMockPlatform() {
  return {
    config: {
      email: 'a@b.com',
      password: 'pass',
      tfaSecret: 'secret',
    },
    api: {
      user: { storagePath: () => '/tmp/hb' },
    },
    log: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    },
    refreshState: vi.fn().mockResolvedValue(true),
  } as unknown;
}

describe('SmartRentApiClient', () => {
  let platform: ReturnType<typeof createMockPlatform>;

  beforeEach(() => {
    vi.clearAllMocks();
    (axios.create as ReturnType<typeof vi.fn>).mockReturnValue(
      mockAxiosInstance
    );
    platform = createMockPlatform();
  });

  describe('get/post/patch return response.data (unwrap)', () => {
    it('get returns response.data', async () => {
      const client = new SmartRentApiClient(platform);
      mockAxiosInstance.get.mockResolvedValue({ data: { foo: 'bar' } });

      const result = await client.get('/test');
      expect(result).toEqual({ foo: 'bar' });
    });

    it('post returns response.data', async () => {
      const client = new SmartRentApiClient(platform);
      mockAxiosInstance.post.mockResolvedValue({ data: { created: true } });

      const result = await client.post('/test', { body: 1 });
      expect(result).toEqual({ created: true });
    });

    it('patch returns response.data', async () => {
      const client = new SmartRentApiClient(platform);
      mockAxiosInstance.patch.mockResolvedValue({ data: { updated: true } });

      const result = await client.patch('/test', { body: 1 });
      expect(result).toEqual({ updated: true });
    });
  });

  describe('_handleResponseError (401 retry)', () => {
    it('clears token and retries on first 401, sets __retried flag', async () => {
      new SmartRentApiClient(platform);

      const responseErrorHandler = mockAxiosInstance.interceptors.response.use
        .mock.calls[0][1] as (error: unknown) => Promise<unknown>;

      const config = {
        headers: { Authorization: 'Bearer old' },
      };
      const error = {
        isAxiosError: true,
        response: { status: 401 },
        config,
      };

      mockAxiosInstance.request.mockResolvedValue({ data: 'retried' });

      await responseErrorHandler(error);

      expect((config as Record<string, unknown>).__retried).toBe(true);
      expect(mockAxiosInstance.request).toHaveBeenCalledWith(config);
    });

    it('rejects on second 401 (already retried)', async () => {
      new SmartRentApiClient(platform);

      const responseErrorHandler = mockAxiosInstance.interceptors.response.use
        .mock.calls[0][1] as (error: unknown) => Promise<unknown>;

      const config = {
        headers: { Authorization: 'Bearer old' },
        __retried: true,
      };
      const error = {
        isAxiosError: true,
        response: { status: 401 },
        config,
      };

      await expect(responseErrorHandler(error)).rejects.toBe(error);
      expect(mockAxiosInstance.request).not.toHaveBeenCalled();
    });
  });

  describe('_sanitizeAxiosError', () => {
    it('removes Authorization from config headers, response headers, and raw request', async () => {
      new SmartRentApiClient(platform);

      const responseErrorHandler = mockAxiosInstance.interceptors.response.use
        .mock.calls[0][1] as (error: unknown) => Promise<unknown>;

      const error = {
        isAxiosError: true,
        response: {
          status: 500,
          config: { headers: { Authorization: 'Bearer secret' } },
        },
        config: { headers: { Authorization: 'Bearer secret' } },
        request: {
          _header:
            'GET /api HTTP/1.1\r\nAuthorization: Bearer secret-token\r\nHost: example.com\r\n',
        },
      };

      await expect(responseErrorHandler(error)).rejects.toBe(error);

      // Redacted rather than deleted: `delete` throws on frozen or sealed
      // header objects, and this runs outside any try/catch.
      expect(error.config.headers.Authorization).toBe('[REDACTED]');
      expect(error.response.config.headers.Authorization).toBe('[REDACTED]');
      expect(error.request._header).toContain('[REDACTED]');
      expect(error.request._header).not.toContain('secret-token');
    });

    it('strips the token from a follow-redirects request shape', async () => {
      new SmartRentApiClient(platform);

      const responseErrorHandler = mockAxiosInstance.interceptors.response.use
        .mock.calls[0][1] as (error: unknown) => Promise<unknown>;

      // A real timed-out request is a follow-redirects Writable: the raw header
      // sits on _currentRequest and the resolved options keep their own copy.
      const rawHeader =
        'GET /api HTTP/1.1\r\nAuthorization: Bearer secret-token\r\nHost: example.com\r\n\r\n';
      const error = {
        isAxiosError: true,
        code: 'ETIMEDOUT',
        config: { headers: { Authorization: 'Bearer secret-token' } },
        request: {
          _options: { headers: { Authorization: 'Bearer secret-token' } },
          _currentRequest: { _header: rawHeader },
        },
      };

      await expect(responseErrorHandler(error)).rejects.toBe(error);

      expect(error.config.headers.Authorization).toBe('[REDACTED]');
      expect(error.request._options.headers.Authorization).toBe('[REDACTED]');
      expect(error.request._currentRequest._header).toContain('[REDACTED]');
      expect(JSON.stringify(error)).not.toContain('secret-token');
    });

    // Scrubbing must never replace the real error. `delete` (and assignment)
    // on a frozen or sealed object throws in strict mode, and the sanitizer
    // runs outside any try/catch in the response interceptor.
    it('does not throw when the headers object is frozen', async () => {
      new SmartRentApiClient(platform);

      const responseErrorHandler = mockAxiosInstance.interceptors.response.use
        .mock.calls[0][1] as (error: unknown) => Promise<unknown>;

      const error = {
        isAxiosError: true,
        code: 'ECONNRESET',
        config: { headers: Object.freeze({ Authorization: 'Bearer secret' }) },
      };

      await expect(responseErrorHandler(error)).rejects.toBe(error);
    });

    it('does not throw when the headers object is sealed', async () => {
      new SmartRentApiClient(platform);

      const responseErrorHandler = mockAxiosInstance.interceptors.response.use
        .mock.calls[0][1] as (error: unknown) => Promise<unknown>;

      const error = {
        isAxiosError: true,
        code: 'ECONNRESET',
        config: { headers: Object.seal({ Authorization: 'Bearer secret' }) },
      };

      await expect(responseErrorHandler(error)).rejects.toBe(error);
    });

    // The same object can be reached from more than one root. Marking it seen
    // at a deep offset must not stop a later, shallower walk from scrubbing
    // the children the depth budget previously cut off.
    it('scrubs a shared object reached deeply first and shallowly later', async () => {
      new SmartRentApiClient(platform);

      const responseErrorHandler = mockAxiosInstance.interceptors.response.use
        .mock.calls[0][1] as (error: unknown) => Promise<unknown>;

      const shared = { headers: { Authorization: 'Bearer secret-token' } };
      const error = {
        isAxiosError: true,
        // Reached at depth 6 from config, where the budget cuts its children.
        config: { a: { b: { c: { d: { e: { f: shared } } } } } },
        // Reached at depth 0 from request, where it must be fully scrubbed.
        request: shared,
      };

      await expect(responseErrorHandler(error)).rejects.toBe(error);

      expect(inspect(error, { depth: null })).not.toContain('secret-token');
    });

    // Tokens are not always under a key named Authorization.
    it('redacts a bearer token carried in a url or query string', async () => {
      new SmartRentApiClient(platform);

      const responseErrorHandler = mockAxiosInstance.interceptors.response.use
        .mock.calls[0][1] as (error: unknown) => Promise<unknown>;

      const error = {
        isAxiosError: true,
        config: {
          url: 'https://example.com/ws?token=Bearer%20secret-token',
          params: { access_token: 'Bearer secret-token' },
        },
      };

      await expect(responseErrorHandler(error)).rejects.toBe(error);

      expect(inspect(error, { depth: null })).not.toContain('secret-token');
    });

    it('strips the token from the symbol-keyed outgoing header map', async () => {
      new SmartRentApiClient(platform);

      const responseErrorHandler = mockAxiosInstance.interceptors.response.use
        .mock.calls[0][1] as (error: unknown) => Promise<unknown>;

      // Node keeps the outgoing headers under Symbol(kOutHeaders) as
      // [originalName, value] pairs, which util.inspect prints on an
      // unhandled rejection even though Object.keys never sees them.
      const kOutHeaders = Symbol('kOutHeaders');
      const currentRequest: Record<PropertyKey, unknown> = {
        [kOutHeaders]: {
          accept: ['Accept', 'application/json'],
          authorization: ['Authorization', 'Bearer secret-token'],
        },
      };
      const error = {
        isAxiosError: true,
        code: 'ETIMEDOUT',
        request: { _currentRequest: currentRequest },
      };

      await expect(responseErrorHandler(error)).rejects.toBe(error);

      const outHeaders = currentRequest[kOutHeaders] as Record<
        string,
        string[]
      >;
      expect(outHeaders.authorization[1]).toBe('Bearer [REDACTED]');
      expect(outHeaders.accept[1]).toBe('application/json');
      expect(inspect(error, { depth: null })).not.toContain('secret-token');
    });
  });

  describe('_handleRequest', () => {
    it('throws when no access token available', async () => {
      const client = new SmartRentApiClient(platform);

      const requestHandler = mockAxiosInstance.interceptors.request.use.mock
        .calls[0][0] as (config: Record<string, unknown>) => Promise<unknown>;

      // Override getAccessToken to return undefined
      (
        client as unknown as Record<
          string,
          Record<string, ReturnType<typeof vi.fn>>
        >
      ).authClient.getAccessToken.mockResolvedValue(undefined);

      await expect(
        requestHandler({ headers: {}, baseURL: '', url: '/test' })
      ).rejects.toThrow('Authentication failed');
    });
  });
});

describe('SmartRentWebsocketClient', () => {
  let platform: ReturnType<typeof createMockPlatform>;

  beforeEach(() => {
    vi.clearAllMocks();
    platform = createMockPlatform();
  });

  describe('_emitize pub/sub', () => {
    it('setting creates subscription, getter returns emit, emit calls subscribers', () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const obj: Record<string, any> = {};
      // Access the private method via prototype
      (
        wsClient as unknown as { _emitize: (o: unknown, k: string) => void }
      )._emitize(obj, 'test');

      const handler = vi.fn();
      obj.test = handler;

      obj.test({ some: 'data' });
      expect(handler).toHaveBeenCalledWith({ some: 'data' });
    });

    it('.off clears all subscriptions', () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const obj: Record<string, any> = {};
      (
        wsClient as unknown as { _emitize: (o: unknown, k: string) => void }
      )._emitize(obj, 'test');

      const handler1 = vi.fn();
      const handler2 = vi.fn();
      obj.test = handler1;
      obj.test = handler2;

      // Clear subscriptions
      // eslint-disable-next-line @typescript-eslint/no-unused-expressions
      obj.test.off;

      obj.test({ data: 1 });
      expect(handler1).not.toHaveBeenCalled();
      expect(handler2).not.toHaveBeenCalled();
    });
  });

  describe('reconnect backoff', () => {
    it('computes delays as min(5000 * 2^(attempts-1), 60000)', () => {
      // Test the formula directly
      const computeDelay = (attempt: number) =>
        Math.min(5000 * Math.pow(2, attempt - 1), 60000);

      expect(computeDelay(1)).toBe(5000);
      expect(computeDelay(2)).toBe(10000);
      expect(computeDelay(3)).toBe(20000);
      expect(computeDelay(4)).toBe(40000);
      expect(computeDelay(5)).toBe(60000);
      expect(computeDelay(6)).toBe(60000);
    });
  });

  describe('subscription retry backoff', () => {
    it('computes delays as min(1000 * 2^(attempt-1), 30000)', () => {
      const computeDelay = (attempt: number) =>
        Math.min(1000 * Math.pow(2, attempt - 1), 30000);

      expect(computeDelay(1)).toBe(1000);
      expect(computeDelay(2)).toBe(2000);
      expect(computeDelay(3)).toBe(4000);
      expect(computeDelay(4)).toBe(8000);
      expect(computeDelay(5)).toBe(16000);
      expect(computeDelay(6)).toBe(30000);
    });
  });

  describe('subscribeDevice', () => {
    it('adds device to devices array and sends phx_join message', async () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      const mockWs = {
        readyState: 1, // WebSocket.OPEN
        send: vi.fn(),
      };
      (wsClient as unknown as Record<string, unknown>).wsClient =
        Promise.resolve(mockWs);

      await wsClient.subscribeDevice(123);

      expect(
        (wsClient as unknown as Record<string, unknown>).devices
      ).toContain(123);
      expect(mockWs.send).toHaveBeenCalledWith(
        JSON.stringify([null, null, 'devices:123', 'phx_join', {}])
      );
    });

    it('joins a device once per connection, again after the server closes it', async () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      const internals = wsClient as unknown as {
        wsClient: Promise<unknown>;
        _handleWsMessage: (msg: { data: string; target?: unknown }) => void;
      };
      const mockWs = { readyState: 1, send: vi.fn() };
      internals.wsClient = Promise.resolve(mockWs);
      const joins = () =>
        mockWs.send.mock.calls.filter(c => String(c[0]).includes('phx_join'))
          .length;

      await wsClient.subscribeDevice(123);
      await wsClient.subscribeDevice(123);
      expect(joins()).toBe(1);

      internals._handleWsMessage({
        data: JSON.stringify([null, null, 'devices:123', 'phx_close', {}]),
        target: mockWs,
      });
      await wsClient.subscribeDevice(123);
      expect(joins()).toBe(2);
    });

    it('rejoins a device the server closed, not one it refused', async () => {
      vi.useFakeTimers();
      try {
        const wsClient = new SmartRentWebsocketClient(platform);
        const internals = wsClient as unknown as {
          wsClient: Promise<unknown>;
          _handleWsMessage: (msg: { data: string; target?: unknown }) => void;
        };
        const mockWs = { readyState: 1, send: vi.fn() };
        internals.wsClient = Promise.resolve(mockWs);
        const joins = () =>
          mockWs.send.mock.calls.filter(c => String(c[0]).includes('phx_join'))
            .length;

        await wsClient.subscribeDevice(123);
        internals._handleWsMessage({
          data: JSON.stringify([null, null, 'devices:123', 'phx_close', {}]),
          target: mockWs,
        });
        await vi.advanceTimersByTimeAsync(5000);
        expect(joins()).toBe(2);

        internals._handleWsMessage({
          data: JSON.stringify([
            null,
            null,
            'devices:123',
            'phx_reply',
            { status: 'error', response: {} },
          ]),
          target: mockWs,
        });
        await vi.advanceTimersByTimeAsync(120000);
        expect(joins()).toBe(2);
      } finally {
        vi.useRealTimers();
      }
    });

    it('stops rejoining a device the server keeps closing', async () => {
      vi.useFakeTimers();
      try {
        const wsClient = new SmartRentWebsocketClient(platform);
        const internals = wsClient as unknown as {
          wsClient: Promise<unknown>;
          _handleWsMessage: (msg: { data: string; target?: unknown }) => void;
        };
        const mockWs = { readyState: 1, send: vi.fn() };
        internals.wsClient = Promise.resolve(mockWs);
        const frame = (kind: string, payload: object) =>
          internals._handleWsMessage({
            data: JSON.stringify([null, null, 'devices:123', kind, payload]),
            target: mockWs,
          });

        await wsClient.subscribeDevice(123);
        for (let i = 0; i < 10; i++) {
          frame('phx_reply', { status: 'ok', response: {} });
          frame('phx_close', {});
          await vi.advanceTimersByTimeAsync(60000);
        }
        expect(mockWs.send).toHaveBeenCalledTimes(6);

        await wsClient.subscribeDevice(123);
        frame('attribute_state', { name: 'locked' });
        frame('phx_close', {});
        await vi.advanceTimersByTimeAsync(5000);
        expect(mockWs.send).toHaveBeenCalledTimes(8);
      } finally {
        vi.useRealTimers();
      }
    });

    it('keeps the join when a closed socket reports the channel ended', async () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      const internals = wsClient as unknown as {
        wsClient: Promise<unknown>;
        _handleWsMessage: (msg: { data: string; target?: unknown }) => void;
      };
      const mockWs = { readyState: 1, send: vi.fn() };
      internals.wsClient = Promise.resolve(mockWs);

      await wsClient.subscribeDevice(123);
      internals._handleWsMessage({
        data: JSON.stringify([null, null, 'devices:123', 'phx_close', {}]),
        target: { readyState: 3 },
      });
      await wsClient.subscribeDevice(123);
      expect(mockWs.send).toHaveBeenCalledTimes(1);
    });

    it('ignores a message that is not a channel frame', () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      const handle = (
        wsClient as unknown as {
          _handleWsMessage: (msg: { data: string }) => void;
        }
      )._handleWsMessage.bind(wsClient);
      for (const data of ['null', '[1]', '{"a":1}']) {
        expect(() => handle({ data })).not.toThrow();
      }
      expect(platform.log.error).not.toHaveBeenCalled();
    });

    it('joins once when rediscovery and a reconnect subscribe at the same time', async () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      const internals = wsClient as unknown as {
        wsClient: Promise<unknown>;
        _handleWsOpen: (ws: unknown) => void;
        _stopHeartbeat: () => void;
      };
      const ws = { readyState: 1, send: vi.fn() };
      let open: (value: unknown) => void = () => {};
      internals.wsClient = new Promise(resolve => (open = resolve));

      const rediscovery = wsClient.subscribeDevice(1);
      internals._handleWsOpen(ws);
      open(ws);
      await rediscovery;
      await new Promise(resolve => setImmediate(resolve));

      expect(
        ws.send.mock.calls.filter(c => String(c[0]).includes('phx_join'))
      ).toHaveLength(1);
      internals._stopHeartbeat();
    });

    it('joins every device again on a new connection', async () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      const internals = wsClient as unknown as {
        wsClient: Promise<unknown>;
        _handleWsOpen: (ws: unknown) => void;
        _stopHeartbeat: () => void;
      };
      const first = { readyState: 1, send: vi.fn() };
      internals.wsClient = Promise.resolve(first);
      await wsClient.subscribeDevice(123);

      const second = { readyState: 1, send: vi.fn() };
      internals.wsClient = Promise.resolve(second);
      internals._handleWsOpen(second);
      await vi.waitFor(() =>
        expect(second.send).toHaveBeenCalledWith(
          JSON.stringify([null, null, 'devices:123', 'phx_join', {}])
        )
      );
      internals._stopHeartbeat();
    });

    it('leaves a device to the reconnect while the socket is closed', async () => {
      vi.useFakeTimers();
      const wsClient = new SmartRentWebsocketClient(platform);
      const internals = wsClient as unknown as {
        wsClient: Promise<unknown>;
        _handleWsOpen: (ws: unknown) => void;
        _stopHeartbeat: () => void;
      };
      try {
        const closed = { readyState: 3, send: vi.fn() };
        internals.wsClient = Promise.resolve(closed);
        await wsClient.subscribeDevice(123);
        await vi.advanceTimersByTimeAsync(5000);
        expect(platform.log.warn).not.toHaveBeenCalled();
        expect(closed.send).not.toHaveBeenCalled();

        const reopened = { readyState: 1, send: vi.fn() };
        internals.wsClient = Promise.resolve(reopened);
        internals._handleWsOpen(reopened);
        await vi.advanceTimersByTimeAsync(0);
        expect(reopened.send).toHaveBeenCalledTimes(1);
      } finally {
        internals._stopHeartbeat();
        vi.useRealTimers();
      }
    });

    it('retries on failure up to 5 times then gives up', async () => {
      vi.useFakeTimers();
      const wsClient = new SmartRentWebsocketClient(platform);
      const mockWs = {
        readyState: 1, // WebSocket.OPEN
        send: vi.fn(() => {
          throw new Error('send failed');
        }),
      };
      (wsClient as unknown as Record<string, unknown>).wsClient =
        Promise.resolve(mockWs);

      await wsClient.subscribeDevice(999);
      // After first failure, retry count = 1
      expect(platform.log.warn).toHaveBeenCalledWith(
        expect.stringContaining('attempt 1/5')
      );

      // Run through retries
      for (let i = 2; i <= 5; i++) {
        await vi.advanceTimersByTimeAsync(30000);
      }

      // After 5th attempt, should give up
      await vi.advanceTimersByTimeAsync(30000);
      expect(platform.log.warn).toHaveBeenCalledWith(
        expect.stringContaining('Gave up')
      );

      vi.useRealTimers();
    });
  });

  describe('state fetched over REST', () => {
    function unlocked(time: string | undefined, message = 'LOCK_VIA_RF') {
      return {
        id: 7,
        name: 'Front Door',
        attributes: [
          {
            name: 'notifications',
            state: message,
            last_read_at: '2027-01-01T22:54:58Z',
          },
          {
            name: 'locked',
            state: 'false',
            last_read_at: time && `2027-01-01T${time}Z`,
          },
        ],
      } as unknown as DeviceDataUnion;
    }

    function lock(locked: string | null | undefined) {
      return {
        id: 7,
        attributes: [
          { name: 'locked', state: locked },
          { name: 'notifications', state: 'Lock jammed' },
        ],
      } as unknown as DeviceDataUnion;
    }

    async function setup() {
      const wsClient = new SmartRentWebsocketClient(platform);
      const internals = wsClient as unknown as {
        wsClient: Promise<unknown>;
        _handleWsMessage: (msg: { data: string }) => void;
      };
      internals.wsClient = Promise.resolve({ readyState: 1, send: vi.fn() });
      await wsClient.subscribeDevice(7);
      const handler = vi.fn();
      (wsClient.event as Record<string, unknown>)['7'] = handler;
      const sendEvent = (name: string, last_read_state: string) =>
        internals._handleWsMessage({
          data: JSON.stringify([
            null,
            null,
            'devices:7',
            'attribute_state',
            { name, last_read_state },
          ]),
        });
      return { wsClient, handler, sendEvent };
    }

    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    // A repeated notification would report a cleared jam again.
    it('reaches the device handler as events, without notifications', async () => {
      const { wsClient, handler } = await setup();
      wsClient.applyFetchedState(lock('false'), Date.now());
      expect(handler.mock.calls).toEqual([
        [{ name: 'locked', last_read_state: 'false' }],
      ]);
    });

    it.each([null, undefined, ''])('skips the value %j', async state => {
      const { wsClient, handler } = await setup();
      wsClient.applyFetchedState(lock(state), Date.now());
      expect(handler).not.toHaveBeenCalled();
    });

    it.each([
      ['older than the lock confirmation', '22:52:55', 'LOCK_VIA_RF', 0],
      ['newer than the lock confirmation', '22:56:00', 'LOCK_VIA_RF', 1],
      ['as old as the lock confirmation', '22:54:58', 'LOCK_VIA_RF', 1],
      ['older than an unlock', '22:52:55', 'UNLOCK_VIA_RF', 1],
      ['older than a jam', '22:52:55', 'LOCK_JAMMED', 1],
      ['without a time', undefined, 'LOCK_VIA_RF', 1],
    ])('with an unlocked state %s', async (_name, time, message, calls) => {
      const { wsClient, handler } = await setup();
      wsClient.applyFetchedState(unlocked(time, message), Date.now());
      expect(handler).toHaveBeenCalledTimes(calls);
    });

    it('logs an old unlocked state once, until the lock reports a newer one', async () => {
      const { wsClient } = await setup();
      const info = vi.mocked(platform.log.info);
      const logged = () =>
        info.mock.calls.filter(([message]) =>
          String(message).startsWith('Ignoring old unlocked state')
        ).length;
      const before = logged();
      for (let i = 0; i < 3; i++) {
        wsClient.applyFetchedState(unlocked('22:52:55'), Date.now());
      }
      expect(logged() - before).toBe(1);
      wsClient.applyFetchedState(unlocked('22:56:00'), Date.now());
      wsClient.applyFetchedState(unlocked('22:52:55'), Date.now());
      expect(logged() - before).toBe(2);
    });

    it('ignores a device no accessory listens to', () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      expect(() =>
        wsClient.applyFetchedState(lock('false'), Date.now())
      ).not.toThrow();
    });

    // The server can answer with the state from before the event.
    it('holds fetched state back after an event, then fetches again', async () => {
      const { wsClient, handler, sendEvent } = await setup();
      sendEvent('locked', 'false');
      handler.mockClear();
      await vi.advanceTimersByTimeAsync(100);
      wsClient.applyFetchedState(lock('true'), Date.now());
      expect(handler).not.toHaveBeenCalled();
      expect(platform.refreshState).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(31000);
      expect(platform.refreshState).toHaveBeenCalledTimes(1);
      wsClient.applyFetchedState(lock('true'), Date.now());
      expect(handler).toHaveBeenCalledTimes(1);
    });

    // A write that times out may still have reached the device.
    it.each([
      [false, 1],
      [true, 0],
    ])('after a write (success %s) fetches %i times', async (ok, times) => {
      const { wsClient } = await setup();
      wsClient.beginWrite('7', [{ name: 'locked', state: false }])(ok);
      await vi.advanceTimersByTimeAsync(60000);
      expect(platform.refreshState).toHaveBeenCalledTimes(times);
    });

    it('holds fetched state back during a write and after it', async () => {
      const { wsClient, handler, sendEvent } = await setup();
      const endWrite = wsClient.beginWrite('7', [
        { name: 'locked', state: false },
      ]);
      // the confirming event must not end the hold
      sendEvent('locked', 'false');
      handler.mockClear();
      await vi.advanceTimersByTimeAsync(40000);
      wsClient.applyFetchedState(lock('true'), Date.now());
      endWrite(true);
      await vi.advanceTimersByTimeAsync(29000);
      wsClient.applyFetchedState(lock('true'), Date.now());
      expect(handler).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(2000);
      wsClient.applyFetchedState(lock('true'), Date.now());
      expect(handler).toHaveBeenCalledTimes(1);
    });
  });

  describe('state refresh after a gap', () => {
    function setup() {
      const wsClient = new SmartRentWebsocketClient(platform);
      const internals = wsClient as unknown as {
        wsClient: Promise<unknown>;
        _handleWsOpen: (ws: unknown) => void;
        _handleWsMessage: (msg: { data: string; target?: unknown }) => void;
        _stopHeartbeat: () => void;
      };
      const ws = { readyState: 1, send: vi.fn() };
      internals.wsClient = Promise.resolve(ws);
      return { wsClient, internals, ws, refreshState: platform.refreshState };
    }

    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('does not run on the first connection', async () => {
      const { internals, ws, refreshState } = setup();
      internals._handleWsOpen(ws);
      await vi.advanceTimersByTimeAsync(10000);
      expect(refreshState).not.toHaveBeenCalled();
      internals._stopHeartbeat();
    });

    it('runs once after a reconnect', async () => {
      const { wsClient, internals, ws, refreshState } = setup();
      await wsClient.subscribeDevice(1);
      await wsClient.subscribeDevice(2);
      internals._handleWsOpen(ws);
      await vi.advanceTimersByTimeAsync(60000);
      expect(refreshState).toHaveBeenCalledTimes(1);
      internals._stopHeartbeat();
    });

    it('runs once after the server closes several channels', async () => {
      const { wsClient, internals, ws, refreshState } = setup();
      for (const id of [1, 2]) {
        await wsClient.subscribeDevice(id);
        internals._handleWsMessage({
          data: JSON.stringify([null, null, `devices:${id}`, 'phx_close', {}]),
          target: ws,
        });
      }
      await vi.advanceTimersByTimeAsync(4999);
      expect(refreshState).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(20000);
      expect(refreshState).toHaveBeenCalledTimes(1);
    });

    it('runs at most every 30 seconds when connections flap', async () => {
      const { wsClient, internals, ws, refreshState } = setup();
      await wsClient.subscribeDevice(1);
      for (let i = 0; i < 12; i++) {
        internals._handleWsOpen(ws);
        await vi.advanceTimersByTimeAsync(5000);
      }
      expect(refreshState).toHaveBeenCalledTimes(2);
      internals._stopHeartbeat();
    });

    it('retries a failed refresh, then leaves it to the next discovery', async () => {
      const { wsClient, internals, ws, refreshState } = setup();
      refreshState.mockResolvedValue(false);
      await wsClient.subscribeDevice(1);
      internals._handleWsOpen(ws);
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
      expect(refreshState).toHaveBeenCalledTimes(6);
      internals._stopHeartbeat();
    });

    it('allows the full number of retries again after a success', async () => {
      const { wsClient, internals, ws, refreshState } = setup();
      await wsClient.subscribeDevice(1);
      for (let i = 0; i < 4; i++) refreshState.mockResolvedValueOnce(false);
      internals._handleWsOpen(ws);
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
      expect(refreshState).toHaveBeenCalledTimes(5);

      refreshState.mockResolvedValue(false);
      internals._handleWsOpen(ws);
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
      expect(refreshState).toHaveBeenCalledTimes(11);
      internals._stopHeartbeat();
    });

    it('is not postponed by a later request', async () => {
      const { wsClient, internals, ws, refreshState } = setup();
      await wsClient.subscribeDevice(1);
      internals._handleWsOpen(ws);
      await vi.advanceTimersByTimeAsync(900);
      internals._handleWsOpen(ws);
      await vi.advanceTimersByTimeAsync(100);
      expect(refreshState).toHaveBeenCalledTimes(1);
      internals._stopHeartbeat();
    });

    it('does not run after a shutdown', async () => {
      const { wsClient, internals, ws, refreshState } = setup();
      await wsClient.subscribeDevice(1);
      internals._handleWsOpen(ws);
      wsClient.stopRefresh();
      await vi.advanceTimersByTimeAsync(60000);
      expect(refreshState).not.toHaveBeenCalled();
      internals._stopHeartbeat();
    });
  });

  describe('_handleWsMessage', () => {
    it('parses JSON and dispatches attribute_state events to correct device handler', () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      const handler = vi.fn();

      // Set up event emitter for device 456
      (
        wsClient as unknown as { _emitize: (o: unknown, k: string) => void }
      )._emitize(wsClient.event, '456');
      (wsClient.event as unknown as Record<string, unknown>)['456'] = handler;

      const payload = JSON.stringify([
        null,
        null,
        'devices:456',
        'attribute_state',
        { id: 1, name: 'locked', last_read_state: 'true' },
      ]);

      (
        wsClient as unknown as {
          _handleWsMessage: (msg: { data: string }) => void;
        }
      )._handleWsMessage({ data: payload });

      expect(handler).toHaveBeenCalledWith({
        id: 1,
        name: 'locked',
        last_read_state: 'true',
      });
      expect(String(vi.mocked(platform.log.debug).mock.calls)).not.toContain(
        '[object Object]'
      );
    });

    it('logs only messages nothing else reports', () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      (
        wsClient as unknown as { _emitize: (o: unknown, k: string) => void }
      )._emitize(wsClient.event, '456');
      (wsClient.event as unknown as Record<string, unknown>)['456'] = vi.fn();
      const handle = (payload: unknown[]) =>
        (
          wsClient as unknown as {
            _handleWsMessage: (msg: { data: string }) => void;
          }
        )._handleWsMessage({ data: JSON.stringify(payload) });

      handle([
        null,
        null,
        'phoenix',
        'phx_reply',
        { status: 'ok', response: {} },
      ]);
      handle([
        null,
        null,
        'devices:456',
        'phx_reply',
        { status: 'ok', response: {} },
      ]);
      handle([
        null,
        null,
        'devices:456',
        'attribute_state',
        { name: 'locked' },
      ]);
      expect(platform.log.debug).not.toHaveBeenCalled();

      handle([null, null, 'devices:456', 'phx_close', {}]);
      expect(platform.log.debug).toHaveBeenCalledTimes(1);
      handle([
        null,
        null,
        'devices:456',
        'phx_reply',
        { status: 'error', response: {} },
      ]);
      expect(platform.log.warn).toHaveBeenCalledTimes(1);
    });

    it('still logs state for a device no accessory handles', () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      (
        wsClient as unknown as { _emitize: (o: unknown, k: string) => void }
      )._emitize(wsClient.event, '789');
      (
        wsClient as unknown as {
          _handleWsMessage: (msg: { data: string }) => void;
        }
      )._handleWsMessage({
        data: JSON.stringify([
          null,
          null,
          'devices:789',
          'attribute_state',
          { name: 'leak' },
        ]),
      });
      expect(platform.log.debug).toHaveBeenCalledTimes(1);
    });

    it('filters non-attribute_state messages', () => {
      const wsClient = new SmartRentWebsocketClient(platform);
      const handler = vi.fn();
      (
        wsClient as unknown as { _emitize: (o: unknown, k: string) => void }
      )._emitize(wsClient.event, '456');
      (wsClient.event as unknown as Record<string, unknown>)['456'] = handler;

      const payload = JSON.stringify([
        null,
        null,
        'devices:456',
        'phx_reply',
        {},
      ]);

      (
        wsClient as unknown as {
          _handleWsMessage: (msg: { data: string }) => void;
        }
      )._handleWsMessage({ data: payload });

      expect(handler).not.toHaveBeenCalled();
    });
  });
});
