export function createStorage(getStorage = () => window.localStorage) {
  const key = "shlokos:v1:preferences";
  return Object.freeze({
    read() {
      try {
        const value = JSON.parse(getStorage().getItem(key));
        return value && typeof value === "object" && !Array.isArray(value)
          ? value
          : {};
      } catch {
        return {};
      }
    },
    write(value) {
      try {
        getStorage().setItem(key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
  });
}
