export function createStorage(getStorage = () => window.localStorage) {
  let fallback = {};
  const key = "shlokos:v1:preferences";
  return Object.freeze({
    read() {
      try {
        const value = JSON.parse(getStorage().getItem(key));
        return value && typeof value === "object" && !Array.isArray(value)
          ? value
          : fallback;
      } catch {
        return fallback;
      }
    },
    write(value) {
      fallback = value;
      try {
        getStorage().setItem(key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
  });
}
