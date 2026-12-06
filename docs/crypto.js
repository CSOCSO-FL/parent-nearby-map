"use strict";

const ParentMapCrypto = (() => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const iterations = 600000;
  const toText = (bytes) => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  const toBytes = (value) => Uint8Array.from(atob(value), (character) => character.charCodeAt(0));

  async function derive(password, salt, algorithm, usages) {
    const passwordKey = await crypto.subtle.importKey(
      "raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"],
    );
    return crypto.subtle.deriveKey(
      {name: "PBKDF2", hash: "SHA-256", salt, iterations}, passwordKey, algorithm, false, usages,
    );
  }

  async function encrypt(profiles, password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await derive(password, salt, {name: "AES-GCM", length: 256}, ["encrypt"]);
    const ciphertext = await crypto.subtle.encrypt(
      {name: "AES-GCM", iv}, key, encoder.encode(JSON.stringify(profiles)),
    );
    return {version: 1, salt: toText(salt), iv: toText(iv), data: toText(new Uint8Array(ciphertext))};
  }

  async function decrypt(snapshot, password) {
    if (snapshot.version !== 1) throw new Error("This map file version is unsupported.");
    const salt = toBytes(snapshot.salt);
    const iv = toBytes(snapshot.iv);
    if (salt.length !== 16 || iv.length !== 12) throw new Error("The map file is invalid.");
    const key = await derive(password, salt, {name: "AES-GCM", length: 256}, ["decrypt"]);
    const clear = await crypto.subtle.decrypt({name: "AES-GCM", iv}, key, toBytes(snapshot.data));
    return JSON.parse(decoder.decode(clear));
  }

  async function offsetKey(password) {
    return derive(password, encoder.encode("Parent Nearby map offset v1"),
      {name: "HMAC", hash: "SHA-256", length: 256}, ["sign"]);
  }

  async function shiftCenter(lat, lon, key) {
    // Keep the same address shifted consistently across monthly exports.
    const point = `${lat.toFixed(6)},${lon.toFixed(6)}`;
    const bytes = await crypto.subtle.sign("HMAC", key, encoder.encode(point));
    const random = new DataView(bytes);
    const angle = (random.getUint32(0) / 2 ** 32) * Math.PI * 2;
    const distance = (50 + (random.getUint32(4) / 2 ** 32) * 50) / 6371000;
    const radians = Math.PI / 180;
    const phi = lat * radians;
    const lambda = lon * radians;
    const shiftedPhi = Math.asin(Math.sin(phi) * Math.cos(distance)
      + Math.cos(phi) * Math.sin(distance) * Math.cos(angle));
    const shiftedLambda = lambda + Math.atan2(Math.sin(angle) * Math.sin(distance) * Math.cos(phi),
      Math.cos(distance) - Math.sin(phi) * Math.sin(shiftedPhi));
    return {
      lat: Number((shiftedPhi / radians).toFixed(5)),
      lon: Number((((shiftedLambda / radians + 180) % 360 + 360) % 360 - 180).toFixed(5)),
    };
  }

  return {encrypt, decrypt, offsetKey, shiftCenter};
})();
