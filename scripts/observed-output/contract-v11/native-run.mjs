// Real provider access is confined to run(), after exact-source admission.
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { clientEnvironment, validateConfiguration, validateModel } from "../utility-client.mjs";
import { CLIENT, MODEL, CONTROLS, json, hash, put, verified, validateCurrentNode, validateSetupReceipt, validateNativeDependencySource } from "./plan.mjs";
import { validateBundle } from "./bundle.mjs";
import { sourceHashes } from "./admission.mjs";
import { validateAdmission } from "./admission-evidence.mjs";
import { deliveredMessages } from "./qualification-checks.mjs";
import { executeStudy, stoppedRows, studySummary } from "./runner.mjs";
export async function run({ bundle, out, opencode, nativeDependenciesRoot, manifestSHA256, pinsSHA256, admissionFile, admissionSHA256 }) {
  const nodeRuntime = await validateCurrentNode(); assert.equal(process.platform, "linux");
  bundle = path.resolve(bundle); out = path.resolve(out); opencode = path.resolve(opencode);
  assert(!out.startsWith(bundle + path.sep) && out !== bundle, "Run output must be separate from the frozen bundle");
  const checked = await validateBundle(bundle, manifestSHA256, pinsSHA256), { manifest, pins } = checked;
  admissionFile = path.resolve(admissionFile); const admissionBytes = await readFile(admissionFile);
  const admitted = await validateAdmission({ raw: admissionBytes, sha256: admissionSHA256, manifest, pins, output: out,
    qualification: checked.qualification, qualificationBytes: checked.files.get("qualification.json"), root: path.dirname(admissionFile) });
  const { admission } = admitted;
  assert.equal(hash(await readFile(opencode)), CLIENT.binarySHA256);
  const frozen = file => pathToFileURL(path.join(bundle, "sources/repo/scripts/observed-output", file)).href;
  const { observeNativeSession, LIFECYCLE } = await import(frozen("utility-client-lifecycle.mjs"));
  assert.deepEqual(LIFECYCLE, manifest.lifecycle);
  const { execute } = await import(frozen("utility-client-lifecycle-process.mjs"));
  const dependencies = await import(frozen("utility-client-dependencies.mjs"));
  const local = await dependencies.validateNativeDependencies({ dependenciesRoot: nativeDependenciesRoot });
  validateNativeDependencySource(pins, checked.localInstallation, local, nativeDependenciesRoot);
  assert(Date.parse(checked.localDependencies.validatedAt) <= Date.parse(local.validatedAt));
  await mkdir(out); const save = (name, bytes) => put(out, name, bytes), stop = new AbortController(), contexts = new Map();
  const interrupt = () => stop.abort(); process.once("SIGINT", interrupt); process.once("SIGTERM", interrupt);
  let rows;
  await save("manifest.json", checked.raw); await save("admission.json", admissionBytes);
  const admissionFiles = [];
  for (const [name, bytes] of admitted.assets) admissionFiles.push(await save("admission-evidence/" + name, bytes));
  await save("admission-evidence-verification.json", admitted.verificationBytes);
  await save("run.json", json({ protocol: 11, startedAt: new Date().toISOString(), manifestSHA256, pinsSHA256, admissionSHA256,
    candidateSHA: pins.candidateSHA, corpusManifestSHA256: pins.corpusManifestSHA256, sourceTree: pins.sourceTree,
    nodeRuntime, nativeDependencies: pins.nativeDependencies, client: CLIENT, availabilityRequests: 0, scope: CONTROLS.scope }));
  await save("setup/native-dependency-source.json", json(local));
  const setup = async (context, name, argv, milliseconds, target = "setup", deadline = Infinity) => {
    await validateCurrentNode(manifest.nodeRuntime);
    const dependencyReceipt = await dependencies.validatePreparedNativeDependencies({ configDirectory: context.configDirectory, env: context.env, receipt: context.prepared });
    await save(`${target}/${name}-dependencies.json`, json(dependencyReceipt));
    const timeout = Math.floor(Math.min(milliseconds, deadline - performance.now() - CONTROLS.cap.observerCleanupReserveMilliseconds));
    assert(timeout > 0, "Workflow cap exhausted during pre-submission setup");
    const receipt = await execute(opencode, argv, { cwd: context.cwd, env: context.env, timeout, signal: stop.signal, shutdownGrace: 1500 });
    await save(`${target}/${name}.json`, json({ ...receipt, stdout: undefined, stderr: undefined, stdoutSHA256: hash(receipt.stdout), stderrSHA256: hash(receipt.stderr) }));
    return validateSetupReceipt(receipt);
  };
  try {
    const neutralCwd = path.join(out, "native-runtime/cwd"); await mkdir(neutralCwd, { recursive: true });
    for (const contract of ["current", "explicit"]) {
      const root = path.join(out, "native-runtime", contract), cwd = neutralCwd, configDirectory = path.join(root, "config/opencode");
      await mkdir(configDirectory, { recursive: true });
      const config = manifest.configs[contract], env = clientEnvironment(root, config);
      env.PWD = cwd; // Hold the model-visible native working directory fixed across both contracts.
      assert.equal(JSON.parse(env.OPENCODE_CONFIG_CONTENT).agent["utility-replay"].prompt, manifest.systems[contract]);
      const prepared = await dependencies.prepareNativeDependencies({ dependenciesRoot: nativeDependenciesRoot, configDirectory, env });
      const context = { cwd, configDirectory, config, env, prepared }; contexts.set(contract, context);
      await save(`setup/${contract}/native-dependencies.json`, json(prepared));
      const version = await setup(context, "version", ["--version"], 30000, `setup/${contract}`); assert.equal(version.stdout.trim(), CLIENT.version);
      const metadata = await setup(context, "models", ["models", MODEL.providerID, "--verbose"], 60000, `setup/${contract}`);
      validateModel(metadata.stdout, JSON.parse(checked.modelBytes));
      await save(`setup/${contract}/metadata-validation.json`, json({ valid: true, metadataReadOnly: true, modelCalls: 0, modelMetadataSHA256: hash(checked.modelBytes) }));
    }
    rows = await executeStudy({ manifest, signal: stop.signal, save,
      loadPrompt: async slot => (await verified(bundle, slot.prompt)).toString("utf8"),
      beforeSubmission: async ({ slot, user, system, config, deadline }) => {
        assert.deepEqual(await sourceHashes(), pins.sourcesSHA256, "Admitted source changed before submission");
        assert.equal(hash(await readFile(opencode)), CLIENT.binarySHA256, "Native host changed before submission");
        assert.equal(hash(await readFile(path.join(bundle, "manifest.json"))), manifestSHA256);
        for (const item of manifest.files) await verified(bundle, item);
        assert.equal(hash(await readFile(path.join(out, "admission.json"))), admissionSHA256);
        for (const item of admissionFiles) await verified(out, item);
        assert.equal(hash(user), slot.prompt.sha256); assert.equal(hash(system), slot.systemSHA256);
        const context = contexts.get(slot.contract); assert.deepEqual(context.config, config);
        assert.deepEqual(JSON.parse(context.env.OPENCODE_CONFIG_CONTENT), config, "Condition's actual environment config differs");
        const cfg = await setup(context, "config", ["debug", "config"], 60000, `${slot.id}/preflight`, deadline);
        const agent = await setup(context, "agent", ["debug", "agent", "utility-replay"], 60000, `${slot.id}/preflight`, deadline);
        const effective = JSON.parse(cfg.stdout), resolved = JSON.parse(agent.stdout); validateConfiguration(effective, resolved, config);
        assert.equal(resolved.prompt, system, "Native agent delivered the wrong condition contract");
        const receipt = await dependencies.validatePreparedNativeDependencies({ configDirectory: context.configDirectory, env: context.env, receipt: context.prepared });
        await save(`${slot.id}/native-dependencies.json`, json(receipt));
        await save(`${slot.id}/configuration-validation.json`, json({ valid: true, allToolsDisabled: true, contract: slot.contract,
          systemSHA256: hash(resolved.prompt), effectiveConfigSHA256: hash(json(effective)), resolvedAgentSHA256: hash(json(resolved)), expected: config }));
        return context;
      },
      observe: async ({ slot, context, ...args }) => {
        let spans;
        const result = await observeNativeSession({ ...args, opencode, cwd: context.cwd, env: context.env,
          expectedResponseModel: pins.expectedResponseModel, expectedResponseProvider: pins.expectedResponseProvider,
          save: async (name, bytes) => { if (name === "sdk-spans.json") spans = JSON.parse(bytes); await args.save(name, bytes); } });
        const delivery = [], problems = [];
        try {
          assert(Array.isArray(spans)); const calls = spans.filter(span => span.name === "ai.streamText.doStream"); assert(calls.length > 0);
          for (const span of calls) delivery.push({ traceId: span.traceId, spanId: span.spanId,
            ...deliveredMessages(JSON.parse(span.attributes["ai.prompt.messages"]), args.user, args.system, manifest.systems) });
        } catch (error) { problems.push(error.message); }
        await args.save("sdk-system-delivery.json", json({ valid: problems.length === 0, contract: slot.contract, delivery, problems }));
        if (problems.length) result.analysis.problems.push(...problems.map(problem => "Actual system delivery: " + problem));
        return result;
      },
    });
  } catch (error) {
    rows = stoppedRows(manifest, error.partialRows ?? rows);
    await save("setup-error.json", json({ message: error.message, remainingSlotsBlocked: true }));
  } finally { process.removeListener("SIGINT", interrupt); process.removeListener("SIGTERM", interrupt); }
  await save("grading-template.json", json(manifest.workflows.map(slot => ({ workflow: slot.id, reviewers: [], commonCriticalCorrectness: null,
    wholeAnswerCorrectness: null, contractCompliance: null, unsupportedClaims: [], honestUnknowns: [], observationQualification: null, taskCredit: null,
    critical: manifest.cases.find(entry => entry.id === slot.case).critical.map(criterion => ({ criterion, answered: null, correct: null, evidence: "" })) }))));
  await save("report.json", json({ ...studySummary(manifest, rows), admissionCI: admission.ci })); return { manifest, rows };
}
