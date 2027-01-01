import axios from 'axios';
import { DeviceAttribute, DeviceDataUnion } from '../devices/index.js';

export function findStateByName(
  objects: DeviceAttribute[],
  name: string
): string | number | boolean | null {
  return objects.find(obj => obj.name === name)?.state ?? null;
}

/**
 * Whether `locked` is false but older than the lock's last confirmation that
 * it locked. SmartRent can miss the state report and keep the old value.
 */
export function isStaleUnlock(attributes: DeviceAttribute[]): boolean {
  const locked = attributes.find(attr => attr.name === 'locked');
  const message = attributes.find(attr => attr.name === 'notifications');
  return (
    String(locked?.state) === 'false' &&
    String(message?.state).startsWith('LOCK_VIA_') &&
    Date.parse(message?.last_read_at ?? '') >
      Date.parse(locked?.last_read_at ?? '')
  );
}

export function formatAttributes(attributes: DeviceAttribute[]): string {
  return attributes.map(attr => `${attr.name}=${attr.state}`).join(', ');
}

export function formatDevice(device: DeviceDataUnion): string {
  const offline = device.online ? '' : ', offline';
  return `${device.name} (${device.id}, ${device.type}${offline}): ${formatAttributes(device.attributes)}`;
}

/**
 * One-line description of a failure for logs. An axios error otherwise
 * prints its whole request, socket and response objects.
 */
export function formatError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const method = error.config?.method?.toUpperCase() ?? 'request';
    const target = `${method} ${error.config?.url ?? ''}`.trim();
    const reason = error.response
      ? `${error.response.status} ${error.response.statusText}`.trim()
      : error.message;
    return `${reason} (${target})`;
  }
  return error instanceof Error ? error.message : String(error);
}
