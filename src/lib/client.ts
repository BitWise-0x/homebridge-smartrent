import axios, {
  InternalAxiosRequestConfig,
  AxiosResponse,
  AxiosInstance,
  AxiosRequestHeaders,
} from 'axios';
import {
  API_URL,
  API_CLIENT_HEADERS,
  WS_API_URL,
  WS_VERSION,
} from './request.js';
import { SmartRentAuthClient } from './auth.js';
import { formatError, isStaleUnlock } from './utils.js';
import { SmartRentPlatform } from '../platform.js';
import { DeviceAttribute, DeviceDataUnion } from '../devices/index.js';
import WebSocket from 'ws';
import { Logger } from 'homebridge';

/** Lets the joins finish, and gathers several into one refresh. */
const REFRESH_DELAY_MS = 1000;
const REFRESH_INTERVAL_MS = 30 * 1000;
const MAX_REFRESH_RETRIES = 5;
/** How long fetched state may lag behind an event or a write. */
const SETTLE_MS = 30 * 1000;

export type WSDeviceList = `devices:${string}`;
export type WSEvent = {
  id: number;
  name:
    | 'leak'
    | 'fan_mode'
    | 'current_temp'
    | 'current_humidity'
    | 'heating_setpoint'
    | 'cooling_setpoint'
    | 'mode'
    | 'locked'
    | 'on'
    | 'notifications'
    | 'motion_binary'
    | 'operating_state'
    | 'level';
  remote_id: string;
  type: string;
  last_read_state: string;
  last_read_state_changed_at: string;
};
export type WSPayload = [null, null, WSDeviceList, string, WSEvent];

export class SmartRentApiClient {
  protected readonly authClient: SmartRentAuthClient;
  private readonly apiClient: AxiosInstance;
  protected readonly log: Logger | Console;

  constructor(readonly platform: SmartRentPlatform) {
    this.authClient = new SmartRentAuthClient(
      platform.api.user.storagePath(),
      platform.log
    );
    this.log = platform.log ?? console;
    this.apiClient = this._initializeApiClient();
  }

  /**
   * Initialize Axios instance for SmartRent API requests
   * @returns Axios instance
   */
  private _initializeApiClient() {
    const apiClient = axios.create({
      baseURL: API_URL,
      headers: API_CLIENT_HEADERS,
      timeout: 10000,
      transitional: { clarifyTimeoutError: true },
    });
    apiClient.interceptors.request.use(this._handleRequest.bind(this));
    apiClient.interceptors.response.use(
      this._handleResponse.bind(this),
      this._handleResponseError.bind(this)
    );
    return apiClient;
  }

  /**
   * Get the SmartRent API access token
   * @returns Oauth access token
   */
  public async getAccessToken() {
    return this.authClient.getAccessToken({
      email: this.platform.config.email,
      password: this.platform.config.password,
      tfaSecret: this.platform.config.tfaSecret,
    });
  }

  /**
   * Get the SmartRent API access token
   * @returns Oauth access token
   */
  public async getWebSocketToken() {
    return this.authClient.getWebSocketToken({
      email: this.platform.config.email,
      password: this.platform.config.password,
      tfaSecret: this.platform.config.tfaSecret,
    });
  }

  /**
   * Attach the access token to the SmartRent API request and log the request
   * @param config Axios request config
   * @returns Axios request config
   */
  private async _handleRequest(config: InternalAxiosRequestConfig) {
    const token = await this.getAccessToken();
    if (!token) {
      this.log.error('No access token available. Aborting API request.');
      throw new Error('Authentication failed: No access token');
    }
    config.headers = {
      ...config.headers,
      Authorization: `Bearer ${token}`,
    } as AxiosRequestHeaders;
    this.log.debug(
      `API Request: ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`
    );
    return config;
  }

  /**
   * Log the SmartRent API response
   * @param response Axios response
   * @returns SmartRent response data payload
   */
  private _handleResponse(response: AxiosResponse) {
    const dataSize =
      response.headers['content-length'] ??
      JSON.stringify(response.data).length;
    this.log.debug(
      `API Response: ${response.status} ${response.statusText} (${dataSize} bytes)`
    );
    return response;
  }

  /**
   * On 401, clear cached token, re-authenticate, and retry once.
   * Sanitize Authorization headers from errors to prevent token leakage in logs.
   */
  private async _handleResponseError(error: unknown) {
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 401) {
        await this.authClient.clearAccessToken();
        const config = error.config;
        if (
          config &&
          !(config as unknown as Record<string, unknown>).__retried
        ) {
          (config as unknown as Record<string, unknown>).__retried = true;
          try {
            const token = await this.getAccessToken();
            if (token) {
              config.headers.Authorization = `Bearer ${token}`;
              this.log.debug(
                'Token expired, re-authenticated and retrying request'
              );
              return this.apiClient.request(config);
            }
          } catch {
            // Re-auth failed, fall through to reject
          }
        }
      }
      // Strip auth headers to prevent token leakage in logs
      SmartRentApiClient._sanitizeAxiosError(error);
    }
    return Promise.reject(error);
  }

  /**
   * Remove Authorization headers from an AxiosError to prevent token leakage.
   *
   * A timed-out request is a follow-redirects Writable, which keeps its own copy
   * of the resolved options and nests the raw header string on _currentRequest.
   * Node prints the whole object graph on an unhandled rejection, so every copy
   * has to be scrubbed, not just the one on error.config.
   */
  private static readonly MAX_SCRUB_DEPTH = 8;
  private static readonly REDACTED = '[REDACTED]';
  // Any bearer token, wherever it appears: header strings, urls, query
  // strings. Matching on the value rather than the key name catches the
  // places a token turns up under a name other than Authorization.
  private static readonly BEARER_PATTERN =
    /Bearer(?:%20|\s)+[A-Za-z0-9._~+/=-]+/gi;

  /** Redact tokens inside a string, or return it unchanged. */
  private static _redactString(value: string): string {
    return value.replace(
      SmartRentApiClient.BEARER_PATTERN,
      `Bearer ${SmartRentApiClient.REDACTED}`
    );
  }

  /**
   * Best-effort write. Frozen and sealed objects throw on both delete and
   * assignment in strict mode, and this runs outside any try/catch in the
   * response interceptor — a throw here would replace the real network error
   * with a confusing TypeError and break the retry classifier.
   */
  private static _tryWrite(
    record: Record<PropertyKey, unknown>,
    key: PropertyKey,
    value: unknown
  ): void {
    try {
      record[key] = value;
    } catch {
      // Non-writable target; the value stays but nothing else breaks.
    }
  }

  private static _sanitizeAxiosError(error: import('axios').AxiosError) {
    // Records the depth an object was last walked at. Re-walking is allowed
    // when the object is reached again from a shallower root, otherwise a
    // deep first visit would permanently cut off children that a shallower
    // path could still have scrubbed.
    const seenAtDepth = new Map<object, number>();

    const scrub = (value: unknown, depth: number): void => {
      if (
        depth > SmartRentApiClient.MAX_SCRUB_DEPTH ||
        value === null ||
        typeof value !== 'object'
      ) {
        return;
      }
      const previous = seenAtDepth.get(value);
      if (previous !== undefined && previous <= depth) {
        return;
      }
      seenAtDepth.set(value, depth);

      // Buffers are index-keyed byte arrays: walking them costs one entry per
      // byte and yields nothing, but their contents can hold raw request
      // bytes, so redact them wholesale instead.
      if (Buffer.isBuffer(value)) {
        const text = value.toString('latin1');
        const redacted = SmartRentApiClient._redactString(text);
        if (redacted !== text) {
          value.write(redacted.padEnd(value.length, ' '), 0, 'latin1');
        }
        return;
      }

      if (value instanceof Map) {
        for (const [key, entry] of value) {
          if (typeof entry === 'string') {
            const redacted = SmartRentApiClient._redactString(entry);
            if (redacted !== entry) {
              try {
                value.set(key, redacted);
              } catch {
                // Frozen Map-likes; leave it.
              }
            }
          } else {
            scrub(entry, depth + 1);
          }
        }
        return;
      }

      if (value instanceof Set) {
        // Set members cannot be edited in place, so a offending string is
        // swapped for its redacted form.
        const replacements: [unknown, string][] = [];
        for (const entry of value) {
          if (typeof entry === 'string') {
            const redacted = SmartRentApiClient._redactString(entry);
            if (redacted !== entry) {
              replacements.push([entry, redacted]);
            }
          } else {
            scrub(entry, depth + 1);
          }
        }
        for (const [original, redacted] of replacements) {
          try {
            value.delete(original);
            value.add(redacted);
          } catch {
            // Frozen Set-likes; leave it.
          }
        }
        return;
      }

      const record = value as Record<PropertyKey, unknown>;
      // Symbol keys matter here: node stores the outgoing header map under
      // Symbol(kOutHeaders), which Object.keys cannot see.
      const keys: PropertyKey[] = [
        ...Object.keys(record),
        ...Object.getOwnPropertySymbols(record),
      ];
      for (const key of keys) {
        let child: unknown;
        try {
          child = record[key];
        } catch {
          continue; // getters on the socket can throw
        }
        if (
          typeof key === 'string' &&
          key.toLowerCase() === 'authorization' &&
          typeof child === 'string'
        ) {
          SmartRentApiClient._tryWrite(
            record,
            key,
            SmartRentApiClient.REDACTED
          );
        } else if (typeof child === 'string') {
          const redacted = SmartRentApiClient._redactString(child);
          if (redacted !== child) {
            SmartRentApiClient._tryWrite(record, key, redacted);
          }
        } else if (Array.isArray(child)) {
          // kOutHeaders entries are [originalName, value] pairs
          for (let i = 0; i < child.length; i++) {
            if (typeof child[i] === 'string') {
              const redacted = SmartRentApiClient._redactString(
                child[i] as string
              );
              if (redacted !== child[i]) {
                SmartRentApiClient._tryWrite(
                  child as unknown as Record<PropertyKey, unknown>,
                  i,
                  redacted
                );
              }
            }
          }
          scrub(child, depth + 1);
        } else {
          scrub(child, depth + 1);
        }
      }
    };

    scrub(error.config, 0);
    scrub(error.response?.config, 0);
    scrub(error.request, 0);
  }

  // API request methods

  public async get<T, D = unknown>(
    path: string,
    config?: InternalAxiosRequestConfig<D>
  ) {
    const response = await this.apiClient.get<T>(path, config);
    return response.data;
  }

  public async post<T, D = unknown>(
    path: string,
    data?: D,
    config?: InternalAxiosRequestConfig<D>
  ) {
    const response = await this.apiClient.post<T>(path, data, config);
    return response.data;
  }

  public async patch<T, D = unknown>(
    path: string,
    data?: D,
    config?: InternalAxiosRequestConfig<D>
  ) {
    const response = await this.apiClient.patch<T>(path, data, config);
    return response.data;
  }
}

export class SmartRentWebsocketClient extends SmartRentApiClient {
  public wsClient: Promise<WebSocket | undefined>;
  public event: object;
  private readonly devices: number[];
  private _reconnecting = false;
  private _reconnectAttempts = 0;
  private _subscribeRetries: Record<number, number> = {};
  private _rejoins: Record<number, number> = {};
  // Devices joined on each socket; a second join makes the server close the
  // first channel.
  private _joined = new WeakMap<WebSocket, Set<number>>();
  private _heartbeatInterval: NodeJS.Timeout | null = null;
  private _refreshTimer?: NodeJS.Timeout;
  private _refreshDue = 0;
  private _refreshedAt = 0;
  private _refreshFailures = 0;
  // When fetched state counts again per `device:attribute` after an event or a
  // write, and the writes in progress.
  private readonly _settledAt = new Map<string, number>();
  private readonly _writing = new Map<string, number>();
  // Locks whose fetched unlocked state is being ignored as old.
  private readonly _staleUnlocks = new Set<string>();

  constructor(readonly platform: SmartRentPlatform) {
    super(platform);
    this.wsClient = Promise.resolve(undefined);
    this.event = {};
    this.devices = [];
  }

  /**
   * Connect the WebSocket client. Must be called after authentication is established.
   */
  public async connect(): Promise<void> {
    this.wsClient = this._initializeWsClient();
    await this.wsClient;
  }

  private _emitize(obj: object, eventName: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
    let _subscriptions = new Set<Function>();
    Object.defineProperty(obj, eventName, {
      set(func) {
        _subscriptions.add(func);
      },
      get() {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const emit = (...args: any[]) => {
          _subscriptions.forEach(f => f(...args));
        };

        Object.defineProperty(emit, 'size', {
          get: () => _subscriptions.size,
        });
        Object.defineProperty(emit, 'off', {
          set(func) {
            _subscriptions.delete(func);
          },
          get() {
            _subscriptions = new Set();
          },
        });

        return emit;
      },
    });
  }

  /**
   * Initialize WebSocket client for SmartRent API
   * @returns WebSocket client
   */
  private async _initializeWsClient(): Promise<WebSocket | undefined> {
    this.log.debug('WebSocket connection opening');
    const token = await this.getWebSocketToken();
    if (!token || token === 'undefined') {
      this.log.warn(
        'Authentication failed: No WebSocket token! SmartRent WebSocket features disabled.'
      );
      return undefined;
    }
    const wsClient = new WebSocket(
      WS_API_URL +
        '?' +
        new URLSearchParams({
          token: String(token),
          vsn: WS_VERSION,
        }).toString()
    );

    return new Promise<WebSocket>((resolve, reject) => {
      const connectionTimeout = setTimeout(() => {
        wsClient.close();
        reject(new Error('WebSocket connection timed out'));
      }, 30000);

      wsClient.onopen = () => {
        clearTimeout(connectionTimeout);
        this._handleWsOpen(wsClient);
        resolve(wsClient);
      };
      wsClient.onmessage = this._handleWsMessage.bind(this);
      wsClient.onerror = (error: WebSocket.ErrorEvent) => {
        clearTimeout(connectionTimeout);
        this._handleWsError(error);
        reject(new Error(`WebSocket connection failed: ${error.message}`));
      };
      wsClient.onclose = this._handleWsClose.bind(this);
    });
  }

  private _handleWsOpen(ws: WebSocket) {
    this.log.debug('WebSocket connection opened');
    this._reconnectAttempts = 0;
    this._subscribeRetries = {};
    this._startHeartbeat(ws);
    this.devices.forEach(device => this.subscribeDevice(device));
    if (this.devices.length) {
      this._scheduleRefresh(REFRESH_DELAY_MS);
    }
  }

  /** A join does not resend state, so fetch what changed without a channel. */
  private _scheduleRefresh(delay: number) {
    const due = Math.max(
      Date.now() + delay,
      this._refreshedAt + REFRESH_INTERVAL_MS
    );
    if (this._refreshTimer && this._refreshDue <= due) {
      return;
    }
    clearTimeout(this._refreshTimer);
    this._refreshDue = due;
    this._refreshTimer = setTimeout(async () => {
      this._refreshTimer = undefined;
      this._refreshedAt = Date.now();
      if (await this.platform.refreshState()) {
        this._refreshFailures = 0;
      } else if (++this._refreshFailures <= MAX_REFRESH_RETRIES) {
        this._scheduleRefresh(REFRESH_INTERVAL_MS);
      } else {
        this._refreshFailures = 0;
      }
    }, due - Date.now());
    this._refreshTimer.unref?.();
  }

  public stopRefresh() {
    clearTimeout(this._refreshTimer);
    this._refreshTimer = undefined;
  }

  private _holdFetched(key: string) {
    this._settledAt.set(key, Date.now() + SETTLE_MS);
  }

  /**
   * Hold fetched state back during a write. Call the result when it ends, with
   * whether it succeeded: a failed write may still have reached the device.
   */
  public beginWrite(deviceId: string, attributes: DeviceAttribute[]) {
    const keys = attributes.map(({ name }) => `${deviceId}:${name}`);
    for (const key of keys) {
      this._writing.set(key, (this._writing.get(key) ?? 0) + 1);
    }
    return (succeeded: boolean) => {
      for (const key of keys) {
        this._writing.set(key, (this._writing.get(key) ?? 1) - 1);
        this._holdFetched(key);
      }
      if (!succeeded) {
        this._scheduleRefresh(SETTLE_MS + REFRESH_DELAY_MS);
      }
    };
  }

  /** Hand fetched state to the device handler, except where it may be stale. */
  public applyFetchedState(device: DeviceDataUnion, fetchStartedAt: number) {
    const handler = (this.event as Record<string, (event: WSEvent) => void>)[
      device.id
    ];
    if (!handler) {
      return;
    }
    for (const { name, state } of device.attributes) {
      if (state == null || state === '' || name === 'notifications') {
        continue;
      }
      if (name === 'locked' && this._skipStaleUnlock(device)) {
        continue;
      }
      const key = `${device.id}:${name}`;
      if (
        this._writing.get(key) ||
        (this._settledAt.get(key) ?? 0) > fetchStartedAt
      ) {
        this._scheduleRefresh(SETTLE_MS + REFRESH_DELAY_MS);
        continue;
      }
      handler({ name, last_read_state: String(state) } as WSEvent);
    }
  }

  /** Whether the lock's unlocked state is old. Logs it once per occurrence. */
  private _skipStaleUnlock(device: DeviceDataUnion): boolean {
    const id = String(device.id);
    if (!isStaleUnlock(device.attributes)) {
      this._staleUnlocks.delete(id);
      return false;
    }
    if (!this._staleUnlocks.has(id)) {
      this._staleUnlocks.add(id);
      this.log.info(
        `Ignoring old unlocked state of "${device.name}", it has locked since`
      );
    }
    return true;
  }

  private _startHeartbeat(ws: WebSocket) {
    this._stopHeartbeat();
    this._heartbeatInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify([null, null, 'phoenix', 'heartbeat', {}]));
      }
    }, 30000);
  }

  private _stopHeartbeat() {
    if (this._heartbeatInterval) {
      clearInterval(this._heartbeatInterval);
      this._heartbeatInterval = null;
    }
  }

  private _handleWsMessage(message: WebSocket.MessageEvent) {
    try {
      const data: unknown = JSON.parse(String(message.data));
      if (!Array.isArray(data)) {
        this.log.debug(`WebSocket message received: Data: ${message.data}`);
        return;
      }
      const [, , topic, kind, payload] = data as WSPayload;
      const device = topic?.split(':')[1];
      // Heartbeat and join acknowledgements, and state the device handler
      // logs itself, are left out.
      if (
        kind === 'phx_reply' &&
        (payload as { status?: string })?.status === 'ok'
      ) {
        return;
      }
      if (kind?.includes('attribute_state') && device) {
        // State arriving shows the channel holds, so later closes retry from
        // the shortest delay again.
        delete this._rejoins[Number(device)];
        this._holdFetched(`${device}:${payload.name}`);
        const handler = this.event[device] as
          (((event: WSEvent) => void) & { size?: number }) | undefined;
        if (typeof handler === 'function') {
          handler(payload);
          if (handler.size) {
            return;
          }
        }
      }
      const channelEnded = ['phx_close', 'phx_error', 'phx_reply'].includes(
        kind
      );
      if (
        typeof topic === 'string' &&
        topic.startsWith('devices:') &&
        channelEnded
      ) {
        const socket = message.target as WebSocket | undefined;
        const wasJoined =
          socket && this._joined.get(socket)?.delete(Number(device));
        // A refused join waits for rediscovery instead of retrying here.
        if (
          wasJoined &&
          kind !== 'phx_reply' &&
          socket.readyState === WebSocket.OPEN
        ) {
          this._scheduleRejoin(Number(device));
        }
      }
      const failed = kind === 'phx_error' || kind === 'phx_reply';
      const line = `WebSocket message received: Data: ${message.data}`;
      if (failed) {
        this.log.warn(line);
      } else {
        this.log.debug(line);
      }
    } catch (error) {
      this.log.error(
        'Failed to process WebSocket message:',
        formatError(error)
      );
    }
  }

  private _scheduleRejoin(deviceId: number) {
    const attempt = (this._rejoins[deviceId] ?? 0) + 1;
    this._rejoins[deviceId] = attempt;
    // Past the limit, the next rediscovery joins the device again.
    if (attempt > 5) {
      return;
    }
    const delay = Math.min(5000 * Math.pow(2, attempt - 1), 60000);
    setTimeout(() => {
      this.subscribeDevice(deviceId);
      this._scheduleRefresh(REFRESH_DELAY_MS);
    }, delay);
  }

  private _scheduleReconnect() {
    if (this._reconnecting) return;
    this._reconnecting = true;
    this._reconnectAttempts++;
    const delay = Math.min(
      5000 * Math.pow(2, this._reconnectAttempts - 1),
      60000
    );
    this.log.warn(
      `WebSocket reconnecting in ${delay / 1000}s (attempt ${this._reconnectAttempts})`
    );
    setTimeout(() => {
      this._reconnecting = false;
      this.wsClient = this._initializeWsClient().catch(err => {
        this.log.error('WebSocket reconnection failed:', formatError(err));
        this._scheduleReconnect();
        return undefined;
      });
    }, delay);
  }

  private _handleWsError(error: WebSocket.ErrorEvent) {
    this.log.error(`WebSocket error: ${error.message}`);
    this._stopHeartbeat();
    this.wsClient.then(client => client?.close()).catch(() => {});
    if (error.message?.includes('403')) {
      this.authClient.clearWebSocketToken().catch(() => {});
    }
    this._scheduleReconnect();
  }

  private _handleWsClose(event: WebSocket.CloseEvent) {
    this.log.debug(
      `WebSocket connection closed: Code: ${event.code}, Reason: ${event.reason}`
    );
    this._stopHeartbeat();
    this._scheduleReconnect();
  }

  /**
   * Adds device to websocket client subsciption list and announces events to device handlers
   * @param deviceId Device ID
   */
  public async subscribeDevice(deviceId: number) {
    if (!this.devices.includes(deviceId)) {
      this.devices.push(deviceId);
      this._emitize(this.event, `${deviceId}`);
    }
    let joined: Set<number> | undefined;
    try {
      const wsClient = await this.wsClient;
      if (!wsClient) {
        this.log.warn(
          'WebSocket client not initialized. Device subscription skipped.'
        );
        return;
      }
      if (wsClient.readyState !== WebSocket.OPEN) {
        // the reconnect joins every known device once the socket opens
        this.log.debug(
          `WebSocket closed, device ${deviceId} joins on reconnect`
        );
        return;
      }
      joined = this._joined.get(wsClient) ?? new Set<number>();
      this._joined.set(wsClient, joined);
      if (joined.has(deviceId)) {
        return;
      }
      // Marked before the send so a concurrent call for the same device
      // does not join it twice.
      joined.add(deviceId);
      wsClient.send(
        JSON.stringify(<WSPayload>[
          null,
          null,
          `devices:${deviceId}`,
          'phx_join',
          {},
        ])
      );
      this._subscribeRetries[deviceId] = 0;
      this.log.debug(`Subscribed to device: ${deviceId}`);
    } catch (err) {
      joined?.delete(deviceId);
      const attempt = (this._subscribeRetries[deviceId] ?? 0) + 1;
      this._subscribeRetries[deviceId] = attempt;
      const MAX_RETRIES = 5;
      if (attempt > MAX_RETRIES) {
        this.log.warn(
          `Gave up subscribing to device ${deviceId} after ${MAX_RETRIES} attempts.`
        );
        return;
      }
      const delay = Math.min(1000 * Math.pow(2, attempt - 1), 30000);
      this.log.warn(String(err));
      this.log.warn(
        `Failed to subscribe device ${deviceId}, retrying in ${delay}ms (attempt ${attempt}/${MAX_RETRIES})`
      );
      setTimeout(() => this.subscribeDevice(deviceId), delay);
    }
  }
}
