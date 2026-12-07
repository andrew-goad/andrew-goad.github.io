'use strict';
/* Resolve existing selected public records. No decisions/prices are calculated. */
window.CDSRecordedEvidence = (() => {
  const data = window.CDS_SELECTED_DECISION_DATA;
  const own = (object, key) => object != null && Object.hasOwn(object, key);
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const same = (left, right) => left === right;
  const clone = value => JSON.parse(JSON.stringify(value));
  const freeze = value => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.freeze(value);
      for (const child of Object.values(value)) freeze(child);
    }
    return value;
  };
  const sourceFields = ['product','band','score','income','dti','request','payment','pti','pd','lgd','requestEL'];
  const outcomeFields = ['outcome','approved','approvedEL','payment','pti','primary','secondary','tertiary','path','resolution'];
  const symbols = new Set(['product','band','outcome','primary','secondary','tertiary','path','resolution']);
  const health = (() => {
    if (!data) return 'The selected recorded-evidence asset has not loaded.';
    if (data.schema !== 1 || data.kind !== 'selected-recorded-decision-evidence' ||
        !Array.isArray(data.selectedIds) || data.selectedIds.length !== 205 ||
        new Set(data.selectedIds).size !== 205 ||
        JSON.stringify(data.sourceFields) !== JSON.stringify(sourceFields) ||
        JSON.stringify(data.outcomeFields) !== JSON.stringify(outcomeFields) ||
        !data.rows || !data.groups || Object.keys(data.groups).length !== 20 ||
        !Array.isArray(data.runs) || data.runs.length !== 39 ||
        !Array.isArray(data.sources) || data.sources.length !== 19 ||
        !Array.isArray(data.words) || !data.provenance?.manifest?.sha256) {
      return 'The selected recorded-evidence asset has an incompatible or incomplete structure.';
    }
    freeze(data);
    return '';
  })();

  function unavailable(code, message, key, id) {
    return freeze({available:false, code, message, key:typeof key === 'string' ? key : null,
      id:Number.isInteger(id) ? id : null});
  }
  function reject(code, message) {
    const error = new Error(message);error.evidenceCode = code;throw error;
  }
  function decode(fields, vector) {
    if (!Array.isArray(vector) || vector.length !== fields.length) {
      reject('RECORDED_DATA_INVALID', 'The archived record has an unexpected field layout.');
    }
    const result = {};
    fields.forEach((field, i) => {
      const value = vector[i];
      if (symbols.has(field) && value !== null) {
        if (!Number.isInteger(value) || !own(data.words, value) || typeof data.words[value] !== 'string') {
          reject('RECORDED_DATA_INVALID', 'The archived record contains an invalid text reference.');
        }
        result[field] = data.words[value];
      } else result[field] = value;
    });
    return result;
  }
  function validateDecoded(source, outcome) {
    if (!own(data.productNames, source.product) || typeof source.band !== 'string' ||
        sourceFields.slice(2).some(field => !finite(source[field])) ||
        !own(data.routeIds, outcome.outcome) ||
        ['approved','approvedEL','payment','pti'].some(field => outcome[field] !== null && !finite(outcome[field])) ||
        ['primary','path','resolution'].some(field => typeof outcome[field] !== 'string' || !outcome[field]) ||
        ['secondary','tertiary'].some(field => outcome[field] !== null && typeof outcome[field] !== 'string')) {
      reject('RECORDED_DATA_INVALID', 'The archived source or outcome has missing or invalid recorded values.');
    }
    if (outcome.outcome === 'MANUAL_REVIEW' &&
        ['approved','approvedEL','payment','pti'].some(field => outcome[field] !== null)) {
      reject('RECORDED_DATA_INVALID', 'An unresolved review has inconsistent recorded offer fields.');
    }
    if (outcome.outcome === 'DECLINE' &&
        ['approved','approvedEL','payment','pti'].some(field => outcome[field] !== 0)) {
      reject('RECORDED_DATA_INVALID', 'A recorded decline has inconsistent no-offer fields.');
    }
  }
  function validatePublicContext(key, group) {
    if (typeof D === 'undefined' || typeof E === 'undefined' || !D.g?.groups || !E.history) {
      reject('CONTEXT_UNAVAILABLE', 'The public comparison and recorded-history context has not loaded.');
    }
    const current = D.g.groups[key];
    if (!current || !Array.isArray(current.pair) || current.pair.length !== 2 ||
        current.pair.some((value, i) => value !== group.pair[i])) {
      reject('RUN_PAIR_MISMATCH', 'The selected comparison does not match the evidence policy-run pair.');
    }
    if (current.population !== group.population) {
      reject('POPULATION_MISMATCH', 'The selected comparison population does not match this recorded evidence.');
    }
    for (const index of group.pair) {
      const expected = data.runInfo[index], actual = D.g.runInfo?.[index];
      if (!actual || actual.id !== data.runs[index] || actual.id !== expected.id) {
        reject('RUN_CONTEXT_MISMATCH', 'A selected policy run does not match its archived evidence identity.');
      }
      if (actual.scenario !== expected.scenario || actual.scenario !== group.sourceRun ||
          data.sources[data.runSource[index]] !== group.sourceRun) {
        reject('SOURCE_RUN_MISMATCH', 'A policy run belongs to a different recorded source scenario.');
      }
      if (actual.population !== expected.population || actual.population !== group.population) {
        reject('POPULATION_MISMATCH', 'A policy run belongs to a different recorded source population.');
      }
      if (actual.name !== expected.name) {
        reject('RUN_CONTEXT_MISMATCH', 'A selected policy name no longer matches its archived run identity.');
      }
    }
  }

  function resolve(key, record) {
    const id = record?.id;
    if (health) return unavailable(data ? 'DATA_INVALID' : 'DATA_UNAVAILABLE', health, key, id);
    if (typeof key !== 'string' || !/^CG(?:0[1-9]|1[0-9]|20)$/.test(key) || !own(data.groups, key)) {
      return unavailable('INVALID_COMPARISON', 'Choose one of the existing recorded comparisons.', key, id);
    }
    if (!record || typeof record !== 'object' || !Number.isInteger(id) || id < 1 || id > 50000) {
      return unavailable('INVALID_APPLICATION', 'The selected application identity is invalid.', key, id);
    }
    if (!own(data.rows, id)) {
      return unavailable('APPLICATION_NOT_SELECTED', 'This application is outside the existing selected evidence set.', key, id);
    }
    try {
      const group = data.groups[key];
      validatePublicContext(key, group);
      for (const field of ['key', 'comparison']) {
        if (own(record, field) && record[field] !== key) {
          reject('RECORD_CONTEXT_MISMATCH', 'The selected application belongs to a different comparison view.');
        }
      }
      if (own(record, 'sourceRun') && record.sourceRun !== group.sourceRun) {
        reject('SOURCE_RUN_MISMATCH', 'The selected application belongs to a different recorded source scenario.');
      }
      if (own(record, 'population') && record.population !== group.population) {
        reject('POPULATION_MISMATCH', 'The selected application belongs to a different recorded population.');
      }
      if (typeof record.product !== 'string' || !finite(record.src?.request) ||
          !Array.isArray(record.sides) || record.sides.length !== 2) {
        reject('RECORD_CONTEXT_MISMATCH', 'The selected application summary is incomplete or stale.');
      }
      const [profiles, profileRefs, outcomes, outcomeRefs] = data.rows[id];
      if (!Array.isArray(profiles) || !Array.isArray(profileRefs) || profileRefs.length !== 19 ||
          !Array.isArray(outcomes) || !Array.isArray(outcomeRefs) || outcomeRefs.length !== 39) {
        reject('RECORDED_DATA_INVALID', 'The selected record has invalid source or outcome references.');
      }
      const sides = group.pair.map((index, side) => {
        const run = data.runs[index], sourceIndex = data.runSource[index];
        const source = decode(sourceFields, profiles[profileRefs[sourceIndex]]);
        const outcome = decode(outcomeFields, outcomes[outcomeRefs[index]]);
        validateDecoded(source, outcome);
        const expectedCompact = [data.productNames[source.product], source.request,
          data.routeIds[outcome.outcome], outcome.approved, outcome.approvedEL];
        const compact = E.history[id]?.[index];
        if (!Array.isArray(compact) || compact.length !== 5 ||
            compact.some((value, i) => !same(value, expectedCompact[i]))) {
          reject('COMPACT_HISTORY_MISMATCH', 'The retained summary and full recorded evidence do not agree for this policy run.');
        }
        const passed = record.sides[side];
        if (!passed || record.product !== expectedCompact[0] || record.src.request !== source.request ||
            passed.decision !== expectedCompact[2] || !same(passed.amount, outcome.approved) ||
            !same(passed.loss, outcome.approvedEL) ||
            (own(passed, 'reason') && passed.reason !== outcome.primary) ||
            (own(passed, 'payment') && !same(passed.payment, outcome.payment))) {
          reject('RECORD_CONTEXT_MISMATCH', 'The selected application summary does not match this exact recorded policy result.');
        }
        const bucket = data.thresholds[run];
        const thresholds = {...(bucket?.global || {}), ...(bucket?.products?.[source.product] || {})};
        const retained = Object.keys(thresholds);
        return {arm:side === 0 ? 'baseline' : 'challenger', run,
          policyName:data.runInfo[index].name, sourceRun:group.sourceRun,
          population:group.population, source, outcome, thresholds,
          thresholdAvailability:{retained,
            unavailable:data.thresholdFields.filter(f => !own(thresholds, f.field)).map(f => ({...f})),
            scope:'Existing public recorded cutoff observations and product bounds only; missing values are not presumed passed.'},
          productPolicy:clone(data.productPolicies[run]?.[source.product] || null),
          executionProvenance:clone(data.executionProvenance[run] || null)};
      });
      if (sides[0].sourceRun !== sides[1].sourceRun ||
          JSON.stringify(sides[0].source) !== JSON.stringify(sides[1].source)) {
        reject('SOURCE_RUN_MISMATCH', 'The policy pair does not share the same recorded requested profile.');
      }
      const shard = data.shards[data.rowShard[id]];
      if (!shard || id < shard.first || id > shard.last) {
        reject('RECORDED_DATA_INVALID', 'The selected application cannot be bound to its archived source shard.');
      }
      return freeze({available:true, key, id, applicationId:'APP-' + String(id).padStart(8, '0'),
        product:record.product, sourceRun:group.sourceRun, population:group.population,
        source:clone(sides[0].source), sides,
        hasDetailedReceipt:data.detailedIds[key].includes(id),
        provenance:{manifestSHA256:data.provenance.manifest.sha256,
          manifestFile:data.provenance.manifest.file, authorityCommit:data.provenance.authorityCommit,
          exportSelection:data.provenance.exportSelection, shardFile:shard.file,
          shardSHA256:shard.sha256, decodedShardSHA256:shard.uncompressedSha256,
          comparison:key, applicationId:'APP-' + String(id).padStart(8, '0'),
          sourceRun:group.sourceRun, population:group.population,
          scope:'Existing recorded public evidence; no new underwriting execution.'}});
    } catch (error) {
      return unavailable(error.evidenceCode || 'RECORDED_DATA_INVALID',
        error.evidenceCode ? error.message : 'The archived record could not be resolved safely; its evidence has not been substituted.', key, id);
    }
  }
  return Object.freeze({resolve, finite});
})();
