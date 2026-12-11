import { DeviceAttribute, DeviceDataUnion } from '../devices/index.js';

export function findStateByName(
  objects: DeviceAttribute[],
  name: string
): string | number | boolean | null {
  return objects.find(obj => obj.name === name)?.state ?? null;
}

export function formatAttributes(attributes: DeviceAttribute[]): string {
  return attributes.map(attr => `${attr.name}=${attr.state}`).join(', ');
}

export function formatDevice(device: DeviceDataUnion): string {
  const offline = device.online ? '' : ', offline';
  return `${device.name} (${device.id}, ${device.type}${offline}): ${formatAttributes(device.attributes)}`;
}
