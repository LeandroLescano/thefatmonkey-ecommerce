"use strict";

const fs = require("fs");
const path = require("path");

const projectRoot = path.resolve(__dirname, "..");
const reactScriptsPackagePath = path.join(
  projectRoot,
  "node_modules",
  "react-scripts",
  "package.json"
);
const devServerConfigPath = path.join(
  projectRoot,
  "node_modules",
  "react-scripts",
  "config",
  "webpackDevServer.config.js"
);

if (!fs.existsSync(reactScriptsPackagePath) || !fs.existsSync(devServerConfigPath)) {
  throw new Error("react-scripts must be installed before applying its dev server patch.");
}

const reactScriptsVersion = require(reactScriptsPackagePath).version;
if (reactScriptsVersion !== "5.0.1") {
  throw new Error(
    `The dev server patch targets react-scripts 5.0.1; found ${reactScriptsVersion}.`
  );
}

let source = fs.readFileSync(devServerConfigPath, "utf8");
if (
  source.includes("setupMiddlewares(middlewares, devServer)") &&
  source.includes("server: httpsConfig")
) {
  console.log("react-scripts dev server patch is already applied.");
  process.exit(0);
}

const newline = source.includes("\r\n") ? "\r\n" : "\n";
const socketPortLine = "const sockPort = process.env.WDS_SOCKET_PORT;";
if (!source.includes(socketPortLine) || !source.includes("https: getHttpsConfig(),")) {
  throw new Error("Unexpected react-scripts dev server config; cannot safely patch it.");
}

source = source.replace(
  socketPortLine,
  `${socketPortLine}${newline}const httpsConfig = getHttpsConfig();`
);

const legacyMiddlewareHooks = /    onBeforeSetupMiddleware\(devServer\) \{[\s\S]*?\r?\n    \},\r?\n    onAfterSetupMiddleware\(devServer\) \{[\s\S]*?\r?\n    \},/;
const middlewareReplacement = `    setupMiddlewares(middlewares, devServer) {
      if (!devServer) {
        throw new Error('webpack-dev-server is not defined');
      }

      // Keep the host check first, then expose source maps before static files.
      const hostHeaderCheckIndex = middlewares.findIndex(
        middleware => middleware.name === 'host-header-check'
      );
      middlewares.splice(hostHeaderCheckIndex + 1, 0, {
        name: 'eval-source-map-middleware',
        middleware: evalSourceMapMiddleware(devServer),
      });

      if (fs.existsSync(paths.proxySetup)) {
        // This registers user-provided middleware for proxy reasons.
        require(paths.proxySetup)(devServer.app);
      }

      middlewares.push(
        {
          name: 'redirect-served-path-middleware',
          middleware: redirectServedPath(paths.publicUrlOrPath),
        },
        {
          name: 'noop-service-worker-middleware',
          middleware: noopServiceWorkerMiddleware(paths.publicUrlOrPath),
        }
      );

      return middlewares;
    },`.replace(/\n/g, newline);

if (!legacyMiddlewareHooks.test(source)) {
  throw new Error("Expected react-scripts middleware hooks were not found.");
}
source = source.replace(legacyMiddlewareHooks, middlewareReplacement);

const httpsReplacement = `    server: httpsConfig
      ? {
          type: 'https',
          ...(typeof httpsConfig === 'object' ? { options: httpsConfig } : {}),
        }
      : 'http',`.replace(/\n/g, newline);
source = source.replace("https: getHttpsConfig(),", httpsReplacement);

fs.writeFileSync(devServerConfigPath, source);
console.log("Applied react-scripts dev server compatibility patch.");
