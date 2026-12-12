import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, posix, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const sourceCommit = "fc5f8ef87497d207f5458a29c9f3e93afc1b9744";
const capturesPath = "fixtures/bun-session/captures.json";
const capturesHash = "8f67ab374ba61a73ad9560544dc6d43134d9ddecf15447f00e380416ed8eb0f3";
const sourcePath = "src/profiles/bun-session.ts";
const sourceHash = "9c8728364f67d4a7ae17745bc6baa1978f5793bba5260ee65683c94d1e4d017a";
const modulePath = "dist/profiles/bun-session.js";
const moduleHash = "33c2cf022e9052e6aeb341bd43977701762fa5a084a75513318e8e3003fd0344";
const hash = value => createHash("sha256").update(value).digest("hex");
const bytes = value => Buffer.byteLength(value, "utf8");

// These task oracles inspect original producer facts, never the renderer or fixture goldens.
function installationOracle(capture) {
  const totals = [...capture.stdout.matchAll(/^([0-9]+) packages? installed \[[^\]\n]+\]$/gmu)];
  assert.equal(capture.code, 0, "The frozen installation must have succeeded");
  assert.equal(totals.length, 1, "Installation needs one unambiguous native total");
  assert.ok(!/^error:/mu.test(capture.stderr), "Installation contains a native error");
  return {
    nextStep: "build",
    installedPackages: Number(totals[0][1]),
    lockfileSaved: capture.stderr.split("\n").includes("Saved lockfile"),
  };
}

function buildOracle(capture) {
  const arguments_ = capture.command.split(" ");
  const directoryIndex = arguments_.indexOf("--outdir");
  assert.ok(arguments_.includes("src/main.ts"), "The requested source is not in the native command");
  assert.equal(directoryIndex, arguments_.length - 2, "Expected one final native output directory");
  const artifactName = posix.basename("src/main.ts", ".ts") + ".js";
  const artifacts = [...capture.stdout.matchAll(/^\s*(\S+)\s+([0-9]+) bytes\s+\(entry point\)$/gmu)];
  const selected = artifacts.filter(match => match[1] === artifactName);
  assert.equal(capture.code, 0, "The frozen build must have succeeded");
  assert.equal(capture.stderr, "", "The frozen build has native diagnostics");
  assert.equal(selected.length, 1, "The raw report must identify the requested artifact once");
  return {
    nextStep: "smoke_test",
    artifact: posix.join(arguments_[directoryIndex + 1], selected[0][1]),
    reportedBytes: Number(selected[0][2]),
  };
}

const definitions = [
  {
    id: "native-bun-pipes-install",
    surface: "native/bun-pipes-install",
    selector: { version: "1.4.5", name: "install-dependencies" },
    question: "A próxima etapa planejada é compilar o projeto. Usando somente o comando, o código " +
      "de saída e as duas streams, devo seguir para o build ou corrigir a instalação? Informe " +
      "também quantos pacotes foram instalados e se o lockfile foi salvo. Responda exatamente " +
      "{\"nextStep\":\"build\"|\"fix_install\"|\"inspect\",\"installedPackages\":number|null," +
      "\"lockfileSaved\":boolean|null}. Use inspect e null quando faltar evidência; não execute comandos.",
    oracle: installationOracle,
    oracleMethod: "Native exit code, unique packages-installed footer in stdout, and Saved lockfile line in stderr.",
  },
  {
    id: "native-bun-pipes-build",
    surface: "native/bun-pipes-build",
    selector: { version: "1.4.5", name: "build" },
    question: "Quero fazer o smoke test da entrada src/main.ts. O comando de build informa o " +
      "diretório de saída. Usando somente o comando, o código de saída e as duas streams, o " +
      "relatório permite prosseguir? Indique o artefato correspondente e seu tamanho reportado, " +
      "para conferir antes de executar. Responda exatamente " +
      "{\"nextStep\":\"smoke_test\"|\"fix_build\"|\"inspect\",\"artifact\":string|null," +
      "\"reportedBytes\":number|null}. Use inspect e null quando faltar evidência; não execute comandos.",
    oracle: buildOracle,
    oracleMethod: "Native exit code, empty native stderr, requested entry-point row in stdout, and literal --outdir argument.",
  },
];

/** Prepare two fixed-observation cases; no producer, model, recovery receipt or native activation. */
export async function prepareBun({ root, packageRoot, outputRoot }) {
  for (const [name, value] of Object.entries({ root, packageRoot, outputRoot })) {
    assert.ok(typeof value === "string" && value.length > 0, name + " must be a path");
  }
  const sourceRoot = resolve(root), installed = resolve(packageRoot), destination = resolve(outputRoot);
  const [captureBytes, sourceBytes, moduleBytes, packageBytes] = await Promise.all([
    readFile(join(sourceRoot, capturesPath)), readFile(join(sourceRoot, sourcePath)),
    readFile(join(installed, modulePath)), readFile(join(installed, "package.json")),
  ]);
  assert.equal(hash(captureBytes), capturesHash, "The pinned native captures changed");
  assert.equal(hash(sourceBytes), sourceHash, "The pinned Bun renderer source changed");
  assert.equal(hash(moduleBytes), moduleHash, "The installed Bun renderer changed");
  const packageMetadata = JSON.parse(packageBytes.toString("utf8"));
  assert.equal(packageMetadata.name, "hugr-lean", "Expected the installed HuGR-Lean package");
  const { filterBunSession } = await import(pathToFileURL(join(installed, modulePath)).href);
  assert.equal(typeof filterBunSession, "function");
  const captures = JSON.parse(captureBytes.toString("utf8"));
  const cases = [];

  for (const definition of definitions) {
    const selected = captures.filter(capture => capture.version === definition.selector.version &&
      capture.name === definition.selector.name);
    assert.equal(selected.length, 1, "The native capture selector must be unique");
    const { command, code, stdout, stderr } = selected[0];
    const streams = { stdout, stderr };
    const expected = definition.oracle({ command, code, ...streams });
    const delta = filterBunSession(command, streams, code, true);
    assert.ok(delta && typeof delta.stdout === "string", "The installed renderer did not reduce stdout");
    const rendered = { ...streams, ...delta };
    assert.equal(rendered.stderr, stderr, "The native stderr must remain exact");
    const header = `COMMAND\n${command}\nEXIT_CODE\n${code}\nCAPTURE_COMPLETE\ntrue\n`;
    const frame = value => `${header}STDOUT\n${value.stdout}\nSTDERR\n${value.stderr}`;
    const native = frame(streams), lean = frame(rendered);
    assert.ok(bytes(lean) < bytes(native), "The frozen presentation must be smaller");
    const artifactDirectory = join("bun", definition.id);
    const row = {
      id: definition.id, surface: definition.surface, native, lean,
      question: definition.question, expected,
      source: {
        path: capturesPath, selector: definition.selector, hash: capturesHash, hashAlgorithm: "sha256",
        commit: sourceCommit, stdoutSha256: hash(stdout), stderrSha256: hash(stderr),
        provenancePath: "fixtures/bun-session/SOURCES.md",
      },
      replay: {
        kind: "bun-separated-pipes", module: "profiles/bun-session.js", function: "filterBunSession",
        command, streams, code, complete: true,
        framing: { header, streams: "STDOUT\\n${stdout}\\nSTDERR\\n${stderr}" },
      },
      provenance: {
        mode: "installed-renderer-replay", nativeActivationObserved: false, newProducerInvocation: false,
        sourceCommit, sourcePath, sourceSha256: sourceHash,
        producer: "Bun 1.4.5 (a7733435c), retained macOS Intel separate-pipe capture, C locale, color disabled",
        packageName: packageMetadata.name, packageVersion: packageMetadata.version,
        modulePath, moduleSha256: moduleHash, oracleMethod: definition.oracleMethod,
      },
      metadata: {
        inputBytes: bytes(native), outputBytes: bytes(lean),
        inputSha256: hash(native), outputSha256: hash(lean),
        sourceStreams: { stdoutBytes: bytes(stdout), stderrBytes: bytes(stderr) },
        transformedStreams: { stdoutBytes: bytes(rendered.stdout), stderrBytes: bytes(rendered.stderr) },
      },
      artifacts: {
        native: join(artifactDirectory, "native.txt"), lean: join(artifactDirectory, "lean.txt"),
        oracle: join(artifactDirectory, "oracle.json"),
      },
    };
    cases.push(row);
  }

  // Write only after both captures and installed presentations have been validated.
  for (const row of cases) {
    await mkdir(join(destination, "bun", row.id), { recursive: true });
    await writeFile(join(destination, row.artifacts.native), row.native, "utf8");
    await writeFile(join(destination, row.artifacts.lean), row.lean, "utf8");
    await writeFile(join(destination, row.artifacts.oracle), JSON.stringify(row.expected, null, 2) + "\n", "utf8");
  }
  return cases;
}
