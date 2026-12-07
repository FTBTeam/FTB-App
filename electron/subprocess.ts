import log from "electron-log/main";
import fs from "node:fs";
import path from "node:path";
import {screen} from "electron";
import {spawn} from "node:child_process";
import os from "node:os";
import {appHome} from "./main.ts";
import {AppData} from "./app";
import {jreHome, loadApplicationMetaData, parseArgs} from "../src/utils/nuturalHelpers.ts";

// Somewhat inline with how often the heartbeat will send back something from the startup flow.
const subprocessIdleTimeout = 30_000;
const subprocessMaxStartupTime = 5 * 60_000; // 5 minutes seems fair.

/**
 * Works out the java executable, arguments and environment for the backend from the app's metadata. Done here rather
 * than taken from the renderer, so the renderer can't choose what gets run.
 */
function subprocessCommand(): { javaPath: string, args: string[], env: string[] } | { runtimeOutdated: true } | { error: string } {
  const metaData = loadApplicationMetaData(process.resourcesPath, path.join, (file) => fs.readFileSync(file, "utf-8"));

  const javaVersionFile = path.join(appHome, "runtime", ".java-version");
  if (!fs.existsSync(javaVersionFile)) {
    return { error: "We've not been able to find the java version file. We can't recover from this." };
  }

  const javaVersion = fs.readFileSync(javaVersionFile, "utf-8");
  if (!javaVersion) {
    return { error: "We've not been able to read the java version file. We can't recover from this." };
  }

  if (javaVersion !== metaData.runtime.version) {
    return { runtimeOutdated: true };
  }

  const platform = os.platform();
  const javaPath = jreHome(appHome, path.join, platform === "win32", platform === "darwin");
  if (!fs.existsSync(javaPath)) {
    return { error: "We've not been able to find the java executable. We can't recover from this." };
  }

  return {
    javaPath,
    args: [
      ...parseArgs(metaData.runtime.jvmArgs, platform, os.arch()),
      "-jar",
      path.join(process.resourcesPath, metaData.runtime.jar)
    ],
    env: parseArgs(metaData.runtime.env, platform, os.arch())
  };
}

export function startSubprocess(appData: AppData) {
  log.debug("Starting subprocess")
  if (!import.meta.env.PROD) {
    log.debug("Not starting subprocess in dev mode")
    return;
  }

  const command = subprocessCommand();
  if ("runtimeOutdated" in command || "error" in command) {
    if ("error" in command) log.error("Can't start subprocess", command.error);
    return command;
  }

  let userDefinedJvmArgs = [] as string[];
  try {
    if (fs.existsSync(path.join(appHome, ".subprocess-jvm-args"))) {
      const jvmArgsData = fs.readFileSync(path.join(appHome, ".subprocess-jvm-args"), 'utf-8');
      // Each line its own arg
      userDefinedJvmArgs = jvmArgsData.split("\n")
        .map(arg => arg.trim())
        .filter(arg => arg.length > 0);
      log.info("Found .subprocess-jvm-args file, forcing IPv4 for subprocess");
    }
  } catch (e) {
    log.error("Failed to read .subprocess-jvm-args file", e)
  }

  log.log("Starting subprocess")

  const javaPath = command.javaPath;
  const argsList = command.args;
  const env = command.env;

  if (appData.subprocess !== null && appData.state.ws === null) {
    // Check if the process is still running
    let pid = appData.subprocess.pid;
    appData.subprocess.unref();
    appData.subprocess = null;
    appData.state.ws = null;

    // Kill the subprocess
    if (pid) {
      try {
        process.kill(pid, 'SIGINT');
      } catch (e) {
        log.error("Failed to kill subprocess", e)
      }
    }

    log.debug("Subprocess is already running, killing it")
  }

  if (appData.subprocess && appData.state.ws !== null) {
    log.debug("Subprocess is already running, returning existing connection data", appData.state.ws)
    return {
      port: appData.state.ws.port,
      secret: appData.state.ws.token
    }
  }

  const correctedPath = javaPath.replace(/\\/g, "/");
  log.debug("Starting subprocess", correctedPath, argsList)

  const electronPid = process.pid;
  argsList.push(...["--pid", "" + electronPid, "--electron"])
  if (process.argv.includes("ignore-pid-checks")) {
    argsList.push("--ignore-pid-checks")
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  argsList.push(
    "--screenWidth", "" + width,
    "--screenHeight", "" + height
  )

  // Inject java args before the -jar argument
  if (userDefinedJvmArgs.length > 0) {
    const jarIndex = argsList.findIndex(arg => arg === '-jar');
    if (jarIndex !== -1) {
      argsList.splice(jarIndex, 0, ...userDefinedJvmArgs);
      log.debug("Injected user defined JVM args into subprocess args", userDefinedJvmArgs);
    }
  }

  // Spawn the process so it can run in the background and capture the output
  return new Promise((resolve, reject) => {
    // Sometimes the app starting can take a little while... To allow for this, the subproces will start firing off
    // heartbeats every few seconds to let us know it's still running. If this stops before the app has figured itself
    // out. We can assume it's failed and retry. We have a hard timout as well.
    const startedAt = Date.now();
    let settled = false;
    let idleTimeout: ReturnType<typeof setTimeout> | undefined;
    // Essentially a small buffer...
    let stdoutTail = "";

    const fail = (reason: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(idleTimeout);
      clearTimeout(hardTimeout);
      log.warn(reason);
      reject(reason);
    }

    const resetIdleTimeout = () => {
      if (settled) return;
      clearTimeout(idleTimeout);
      idleTimeout = setTimeout(() => {
        fail(`Subprocess timed out, no output for ${subprocessIdleTimeout / 1000}s (${Math.round((Date.now() - startedAt) / 1000)}s since start)`);
      }, subprocessIdleTimeout);
    }

    const hardTimeout = setTimeout(() => {
      fail(`Subprocess timed out, not ready after ${subprocessMaxStartupTime / 1000}s`);
    }, subprocessMaxStartupTime);

    resetIdleTimeout();

    const mappedEnv = env.reduce((curr, itt) => {
      const [key, value] = itt.split("=");
      curr[key] = value;
      return curr;
    }, {} as Record<string, string>)

    log.debug("Mapped env", mappedEnv)
    log.debug("Args list", argsList)

    appData.state.isSubprocessSetup = false;
    const subprocess = spawn(correctedPath, argsList, {
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'], // ignore stdin, pipe stdout and stderr
      env: {
        ...process.env,
        ...mappedEnv,
      },
      cwd: appHome
    });
    
    appData.subprocess = subprocess;

    subprocess.stderr?.on('data', (data) => {
      resetIdleTimeout();
      let outputData = data.toString();
      if (outputData.endsWith("\n")) {
        outputData = outputData.slice(0, -1);
      }
      log.debug("Subprocess stderr", outputData)
    });

    subprocess.stdout?.on('data', (data) => {
      resetIdleTimeout();
      let outputData = data.toString();
      if (outputData.endsWith("\n")) {
        outputData = outputData.slice(0, -1);
      }

      log.debug("Subprocess stdout", outputData.replace(/OneTimeToken=\S+/g, "OneTimeToken=<redacted>"))
      stdoutTail = (stdoutTail + data.toString()).slice(-16_384);
      if (!appData.state.isSubprocessSetup) {
        if (data.includes("Backend Ready! Port=")) {
          const port = parseInt(outputData.match(/Port=(\d+)/)![1]);
          const secret = outputData.match(/OneTimeToken=(\w+-\w+-\w+-\w+-\w+)/)![1];

          if (!(!port || !secret || isNaN(port))) {
            log.debug('Found port and secret', port);
            appData.state.isSubprocessSetup = true;
            settled = true;
            clearTimeout(idleTimeout);
            clearTimeout(hardTimeout);
            log.info(`Subprocess ready after ${Math.round((Date.now() - startedAt) / 1000)}s`);

            if (subprocess?.pid) {
              appData.state.ws = {
                pid: subprocess.pid,
                port: port,
                token: secret,
              }

              log.debug('Cached process data', appData.state.ws);
            }

            resolve({
              port,
              secret,
            });
          }
        }
      }
    });

    subprocess?.on('error', (err) => {
      log.error("Subprocess error", err)
    });

    subprocess.on('exit', (code, signal) => {
      log.debug("Subprocess exited", code, signal)

      // The subprocess found a problem it can't start with
      const failure = stdoutTail.match(/Backend Failed! Code=(\w+) Message=(.*)/);
      if (failure && !settled) {
        settled = true;
        clearTimeout(idleTimeout);
        clearTimeout(hardTimeout);
        log.error(`Subprocess failed to start: ${failure[1]}`);
        resolve({
          failure: {
            code: failure[1],
            message: failure[2].trim(),
          }
        });
        return;
      }

      // No point waiting out the timers for a process that's already gone.
      fail(`Subprocess exited before it was ready (code: ${code}, signal: ${signal})`);
    });

    subprocess?.on('close', (code) => {
      log.debug("Subprocess closed", code)
    });
  })
}