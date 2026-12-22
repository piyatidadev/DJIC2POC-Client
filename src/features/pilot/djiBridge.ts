/**
 * Typed wrapper around `window.djiBridge`, the JSBridge that DJI Pilot 2
 * injects into an Open Platform (cloud service) H5 page.
 *
 * Most calls return a JSON string `{"code":0,"message":"ok","data":…}`; a few
 * older ones return the value itself. `call` accepts both and throws on a
 * non-zero code.
 *
 * Reference: DJI Cloud API → Pilot 2 → JSBridge.
 */

/** Methods of window.djiBridge that this page uses. */
export interface DjiBridge {
  platformVerifyLicense(appId: string, appKey: string, license: string): string;
  platformIsVerified(): string;
  platformGetRemoteControllerSN(): string;
  platformGetAircraftSN(): string;
  platformSetWorkspaceId(workspaceId: string): string;
  platformSetInformation(platformName: string, workspaceName: string, desc: string): string;
  platformLoadComponent(name: string, param: string): string;
  platformUnloadComponent(name: string): string;
  platformIsComponentLoaded(name: string): string;
  platformStopSelf(): string;
  thingGetConnectState(): string;
}

declare global {
  interface Window {
    djiBridge?: DjiBridge;
    /** Pilot 2 calls this (by name) when the thing component's MQTT connection changes. */
    c2ThingConnectCallback?: (connected: unknown) => void;
  }
}

export const THING_CALLBACK = "c2ThingConnectCallback";

export class BridgeError extends Error {
  constructor(
    public readonly method: string,
    public readonly code: number,
    message: string,
  ) {
    super(`${method}: ${message} (code ${code})`);
  }
}

/** Parses a JSBridge return value. Exported for tests. */
export function parseResult(method: string, raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  const s = raw.trim();
  if (!s.startsWith("{")) return s;
  let obj: { code?: number; message?: string; data?: unknown };
  try {
    obj = JSON.parse(s);
  } catch {
    return s;
  }
  if (typeof obj.code === "number") {
    if (obj.code !== 0) throw new BridgeError(method, obj.code, obj.message ?? "error");
    return obj.data;
  }
  return obj;
}

/** Truthy interpretation of a bridge boolean ("true", true, 1). */
export function asBool(v: unknown): boolean {
  return v === true || v === 1 || v === "true" || v === "1";
}

export class Pilot {
  constructor(private readonly b: DjiBridge) {}

  private call<K extends keyof DjiBridge>(method: K, ...args: Parameters<DjiBridge[K]>): unknown {
    const fn = this.b[method] as (...a: unknown[]) => unknown;
    return parseResult(method, fn.apply(this.b, args));
  }

  verifyLicense(appId: string, appKey: string, license: string): boolean {
    return asBool(this.call("platformVerifyLicense", appId, appKey, license));
  }

  isVerified(): boolean {
    return asBool(this.call("platformIsVerified"));
  }

  rcSN(): string {
    return String(this.call("platformGetRemoteControllerSN") ?? "").trim();
  }

  /** Empty while the aircraft is off or not linked. */
  aircraftSN(): string {
    try {
      return String(this.call("platformGetAircraftSN") ?? "").trim();
    } catch {
      return "";
    }
  }

  setWorkspace(workspaceId: string, platformName: string, workspaceName: string) {
    this.call("platformSetWorkspaceId", workspaceId);
    this.call("platformSetInformation", platformName, workspaceName, "DJI C2 POC");
  }

  /** api component: Pilot 2 sends X-Auth-Token on its own HTTP calls. */
  loadApi(host: string, token: string) {
    this.reload("api", { host, token });
  }

  /** thing component: Pilot 2 connects to MQTT and publishes osd/state. */
  loadThing(host: string, username: string, password: string) {
    this.reload("thing", { host, username, password, connectCallback: THING_CALLBACK });
  }

  private reload(name: string, param: object) {
    if (this.isLoaded(name)) this.call("platformUnloadComponent", name);
    this.call("platformLoadComponent", name, JSON.stringify(param));
  }

  isLoaded(name: string): boolean {
    try {
      return asBool(this.call("platformIsComponentLoaded", name));
    } catch {
      return false;
    }
  }

  thingConnected(): boolean {
    try {
      return asBool(this.call("thingGetConnectState"));
    } catch {
      return false;
    }
  }

  close() {
    this.call("platformStopSelf");
  }
}

/**
 * A stand-in bridge for opening the page in a desktop browser (?mock=1).
 * It records the calls and pretends the thing component connects after 1 s;
 * use cmd/c2-sim in the Api repo to simulate the MQTT side for real.
 */
export function mockBridge(rcSN: string, aircraftSN: string, log: (line: string) => void): DjiBridge {
  const loaded = new Set<string>();
  let connected = false;
  const ok = (data: unknown = true) => JSON.stringify({ code: 0, message: "ok", data });
  return {
    platformVerifyLicense: () => (log("platformVerifyLicense"), ok()),
    platformIsVerified: () => ok(),
    platformGetRemoteControllerSN: () => rcSN,
    platformGetAircraftSN: () => aircraftSN,
    platformSetWorkspaceId: (id) => (log(`platformSetWorkspaceId ${id}`), ok()),
    platformSetInformation: (p, w) => (log(`platformSetInformation ${p} / ${w}`), ok()),
    platformLoadComponent: (name, param) => {
      const p = JSON.parse(param) as Record<string, string>;
      if (p.password) p.password = "••••";
      if (p.token) p.token = p.token.slice(0, 6) + "…";
      log(`platformLoadComponent ${name} ${JSON.stringify(p)}`);
      loaded.add(name);
      if (name === "thing") {
        setTimeout(() => {
          connected = true;
          window[THING_CALLBACK]?.(true);
        }, 1000);
      }
      return ok();
    },
    platformUnloadComponent: (name) => (loaded.delete(name), ok()),
    platformIsComponentLoaded: (name) => ok(loaded.has(name)),
    platformStopSelf: () => (log("platformStopSelf"), ok()),
    thingGetConnectState: () => ok(connected),
  };
}
