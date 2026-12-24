import { BLE_UUID, TIMING } from '../core/config.js';
import { GloveSource } from './GloveSource.js';
import { Commands, decodeFingerPacket, decodeStatusPacket, encodeCommand } from './protocol.js';

/** Thrown when this browser or page cannot use Web Bluetooth. */
export class BluetoothUnavailableError extends Error {
  constructor(message = 'Web Bluetooth is not available here.') {
    super(message);
    this.name = 'BluetoothUnavailableError';
  }
}

/** Thrown when the person closes the device chooser without picking the glove. */
export class NoDeviceSelectedError extends Error {
  constructor() {
    super('No glove selected.');
    this.name = 'NoDeviceSelectedError';
  }
}

/**
 * The real ESP32-C6 glove over Web Bluetooth.
 * Safety logic (bend limit, stall detection, e-stop, watchdog) lives on the glove;
 * this class only streams readings in and commands out.
 */
export class BleGlove extends GloveSource {
  #device = null;
  #commandChar = null;
  #writeQueue = Promise.resolve();
  #pingTimer = null;
  #bluetooth;

  constructor({ bluetooth = globalThis.navigator?.bluetooth } = {}) {
    super('ble');
    this.#bluetooth = bluetooth;
  }

  static isSupported(bluetooth = globalThis.navigator?.bluetooth) {
    return !!bluetooth;
  }

  async connect() {
    if (!this.#bluetooth) throw new BluetoothUnavailableError();
    let device;
    try {
      device = await this.#bluetooth.requestDevice({ filters: [{ services: [BLE_UUID.service] }] });
    } catch (err) {
      if (err?.name === 'NotFoundError') throw new NoDeviceSelectedError();
      if (err?.name === 'SecurityError' || err?.name === 'NotAllowedError') throw new BluetoothUnavailableError(err.message);
      throw err;
    }

    device.addEventListener('gattserverdisconnected', () => this.#handleDisconnect());
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(BLE_UUID.service);
    const dataChar = await service.getCharacteristic(BLE_UUID.fingerData);
    const statusChar = await service.getCharacteristic(BLE_UUID.status);
    this.#commandChar = await service.getCharacteristic(BLE_UUID.command);

    dataChar.addEventListener('characteristicvaluechanged', (e) => this.#onFingerPacket(e.target.value));
    statusChar.addEventListener('characteristicvaluechanged', (e) => this.#onStatusPacket(e.target.value));
    await dataChar.startNotifications();
    await statusChar.startNotifications();

    this.#device = device;
    this.#startPing();
    this.updateStatus({ connected: true });
  }

  disconnect() {
    this.#stopPing();
    try {
      if (this.#device?.gatt.connected) this.#device.gatt.disconnect();
    } catch { /* already gone */ }
    this.#device = null;
    this.#commandChar = null;
    this.updateStatus({ connected: false });
  }

  send(command) {
    const char = this.#commandChar;
    if (!char) return;
    const bytes = encodeCommand(command);
    // Writes must not overlap, so they run one after another.
    this.#writeQueue = this.#writeQueue
      .then(() => (char.writeValueWithoutResponse ? char.writeValueWithoutResponse(bytes) : char.writeValue(bytes)))
      .catch((err) => console.warn('Glove write failed', command, err));
  }

  #onFingerPacket(view) {
    const packet = decodeFingerPacket(view);
    if (packet) this.reading = packet;
  }

  #onStatusPacket(view) {
    const status = decodeStatusPacket(view);
    if (status) this.updateStatus({ battery: status.battery, estop: status.estop, stallMask: status.stallMask });
  }

  #handleDisconnect() {
    this.#stopPing();
    this.#commandChar = null;
    this.#device = null;
    this.updateStatus({ connected: false });
    this.emit('disconnected');
  }

  #startPing() {
    this.#stopPing();
    this.#pingTimer = setInterval(() => this.send(Commands.ping()), TIMING.pingMs);
  }

  #stopPing() {
    clearInterval(this.#pingTimer);
    this.#pingTimer = null;
  }
}
