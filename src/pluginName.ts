export function validPlugin(name: string) {
  return (
    /^[\p{L}\p{N}][\p{L}\p{M}\p{N} _.-]*$/u.test(name) &&
    !/[. ]$/.test(name) &&
    !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) &&
    new TextEncoder().encode(name).length <= 80
  );
}
// BepInPlugin has a reserved 80-byte SerString. Shorten the blob in place,
// leaving zero-length padding blobs so all other metadata offsets stay stable.
export function namedPlugin(bytes: Uint8Array, name: string) {
  if (!validPlugin(name)) throw Error("Invalid plugin name");
  const encoder = new TextEncoder(),
    marker = encoder.encode("PLUGIN_NAME".padEnd(80, "_"));
  const i = bytes.findIndex(
    (v, j) => v === marker[0] && marker.every((b, k) => bytes[j + k] === b),
  );
  if (
    i < 25 ||
    bytes[i - 1] !== 80 ||
    bytes[i - 25] !== 112 ||
    new TextDecoder().decode(bytes.slice(i - 21, i - 1)) !==
      "ascenso.whiteknuckle"
  )
    throw Error("Invalid plugin template");
  const value = encoder.encode(name);
  bytes[i - 25] = 32 + value.length;
  bytes[i - 1] = value.length;
  bytes.copyWithin(i + value.length, i + 80, i + 88);
  bytes.fill(0, i + value.length + 8, i + 88);
  bytes.set(value, i);
  return bytes;
}
