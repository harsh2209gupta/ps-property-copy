const fs = require("fs");
const http = require("http");
const https = require("https");
const path = require("path");
const { URL } = require("url");

const PORT = Number(process.env.PORT || 3004);
const HOST = process.env.HOST || "0.0.0.0";
const ADMIN_ORIGIN = "https://admin.zomans.com";
const LOCAL_DOMAIN = "test.admin.zomans.com";
const STATIC_DIR = path.join(__dirname, "..", "public");

const state = {
  baseCookies: {},
  updatedAt: null,
};

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

/**
 * Master registry of Profile Store properties from menu-aggregator-service and menu-service.
 * Each entry specifies property name, entity type, context, feature, and what entity ID field is needed.
 * Migration variants are listed as separate entries so BOTH get set.
 *
 * entityIdField: "user_id" | "res_id" | "chain_id" | "compound"
 * entityIdSuffix: optional suffix appended to the base ID (for example "_v2")
 */
let PS_PROPERTIES = [
  { property: "o2_nrl_status_v2", entity_type: "user", context: "o2.experiments", feature: "", entityIdField: "user_id" },
  { property: "chain_dish_pref", entity_type: "user", context: "o2.experiments", feature: "", entityIdField: "user_id" },
  { property: "chain_attributes", entity_type: "user", context: "o2.experiments", feature: "", entityIdField: "user_id" },
  { property: "user_data_scramble_p1", entity_type: "user", context: "o2.segments", feature: "", entityIdField: "user_id" },
  { property: "promo_group_v2", entity_type: "user", context: "o2.segments", feature: "", entityIdField: "user_id" },
  { property: "promo_propensity_v2", entity_type: "user", context: "o2.segments", feature: "", entityIdField: "user_id" },
  { property: "affluence_cohort", entity_type: "user", context: "o2.consumer_cohorts", feature: "", entityIdField: "user_id" },
  { property: "promo_engine_feat", entity_type: "user", context: "o2.experiments", feature: "", entityIdField: "user_id", entityIdSuffix: "_v2" },
  { property: "ever_promo_group", entity_type: "user", context: "o2.experiments", feature: "", entityIdField: "user_id" },
  { property: "all_eternal_zomato_accounts", entity_type: "user", context: "o2.segments", feature: "", entityIdField: "user_id" },
  { property: "repeat_cust_price_sensitivity_segment", entity_type: "user", context: "o2.segments", feature: "", entityIdField: "user_id" },
  { property: "res_slug_features", entity_type: "restaurant", context: "o2.menu", feature: "ratings", entityIdField: "res_id" },
  { property: "healthy_score", entity_type: "restaurant", context: "o2.search", feature: "", entityIdField: "res_id" },
  { property: "similar_restaurants", entity_type: "restaurant", context: "o2.menu", feature: "", entityIdField: "res_id" },
  { property: "subx_dishes", entity_type: "restaurant", context: "o2.search", feature: "", entityIdField: "res_id" },
  { property: "hero_items_p1", entity_type: "restaurant", context: "o2.menu", feature: "", entityIdField: "res_id" },
  { property: "res_mapped_temple", entity_type: "restaurant", context: "o2.segments", feature: "", entityIdField: "res_id" },
  { property: "restaurant_cohorts", entity_type: "restaurant", context: "o2.segments", feature: "", entityIdField: "res_id" },
  { property: "restricted_reco_dishes", entity_type: "restaurant", context: "o2.search", feature: "", entityIdField: "chain_id" },
  { property: "res_attributes", entity_type: "restaurant", context: "o2.search", feature: "asv", entityIdField: "res_id" },
  { property: "carts_on_menu_p1", entity_type: "chain", context: "o2.menu", feature: "", entityIdField: "chain_id" },
  { property: "addon_details_p1", entity_type: "chain", context: "o2.menu", feature: "", entityIdField: "chain_id" },
  { property: "chain_features", entity_type: "chain", context: "o2.menu", feature: "", entityIdField: "chain_id" },
  { property: "menu_item_addon_p1", entity_type: "chain", context: "o2.menu", feature: "", entityIdField: "chain_id" },
  { property: "bundle_customisations_p1", entity_type: "chain_slug", context: "o2.menu", feature: "", entityIdField: "compound", compoundNote: "chain_slug" },
  { property: "fow_p1", entity_type: "dish", context: "o2.menu", feature: "", entityIdField: "compound", compoundNote: "dish entity" },
  { property: "res_dish_deboost_p1", entity_type: "res_dish", context: "o2.search", feature: "", entityIdField: "compound", compoundNote: "res_dish" },
  { property: "nfao_items", entity_type: "res_usersegment_mealtime", context: "o2.menu", feature: "priority", entityIdField: "compound", compoundNote: "res_usersegment_mealtime" },
  { property: "nfao_items_p1", entity_type: "restaurant", context: "o2.menu", feature: "", entityIdField: "res_id" },
  { property: "cfo_v2", entity_type: "eid_etype", context: "o2.search", feature: "", entityIdField: "chain_id", entityIdSuffix: "_chain" },
  { property: "hp_brand_rails", entity_type: "city_mealtime", context: "o2.user_recommendation", feature: "popular", entityIdField: "compound", compoundNote: "city_mealtime" },
  { property: "dish_category_mapping", entity_type: "dish", context: "o2.dish_taxonomy", feature: "", entityIdField: "compound", compoundNote: "dish entity - needs res_id + nameSlug" },
  { property: "res_slug_features", entity_type: "restaurant", context: "o2.menu", feature: "", entityIdField: "res_id" },
  { property: "res_dish_deboost", entity_type: "res_dish", context: "o2.search", feature: "callout_score", entityIdField: "compound", compoundNote: "res_dish" },
  { property: "fow", entity_type: "dish", context: "o2.menu", feature: "", entityIdField: "compound", compoundNote: "dish" },
  { property: "addon_details", entity_type: "chain", context: "o2.menu", feature: "", entityIdField: "chain_id" },
  { property: "menu_item_addon", entity_type: "res_hlsegment", context: "o2.menu", feature: "", entityIdField: "compound", compoundNote: "res_hlsegment" },
  { property: "cooking_instructions", entity_type: "user", context: "o2.menu", feature: "", entityIdField: "user_id" },
  { property: "carts_on_menu", entity_type: "chain", context: "o2.menu", feature: "", entityIdField: "chain_id" },
  { property: "bundle_customisations", entity_type: "chain_slug", context: "o2.menu", feature: "", entityIdField: "compound", compoundNote: "chain_slug" },
  { property: "res_menu_features", entity_type: "restaurant", context: "o2.menu", feature: "", entityIdField: "res_id" },
  { property: "hero_items", entity_type: "restaurant", context: "o2.menu", feature: "", entityIdField: "res_id" },
  { property: "brand_pack_cohorts", entity_type: "user", context: "o2.experiments", feature: "", entityIdField: "user_id" },
  { property: "user_data_scramble", entity_type: "user", context: "o2.segments", feature: "", entityIdField: "user_id" },
  { property: "veg_user_segmentation", entity_type: "user", context: "o2.experiments", feature: "", entityIdField: "user_id" },
  { property: "nfao_items", entity_type: "res_usersegment_mealtime", context: "o2.menu", feature: "", entityIdField: "compound", compoundNote: "res_usersegment_mealtime" },
  { property: "user_veg_score", entity_type: "user", context: "o2.collections", feature: "", entityIdField: "user_id" },
];

// --- Persist PS_PROPERTIES to disk ---
function persistPropertiesToDisk() {
  const serverFile = path.join(__dirname, "server.js");
  let src = fs.readFileSync(serverFile, "utf8");

  // Build the replacement array source
  const lines = ["let PS_PROPERTIES = ["];
  // Group by entityIdField for readability
  for (const p of PS_PROPERTIES) {
    const parts = [
      `property: ${JSON.stringify(p.property)}`,
      `entity_type: ${JSON.stringify(p.entity_type)}`,
      `context: ${JSON.stringify(p.context)}`,
      `feature: ${JSON.stringify(p.feature || "")}`,
      `entityIdField: ${JSON.stringify(p.entityIdField || "")}`,
    ];
    if (p.entityIdSuffix) parts.push(`entityIdSuffix: ${JSON.stringify(p.entityIdSuffix)}`);
    if (p.compoundNote) parts.push(`compoundNote: ${JSON.stringify(p.compoundNote)}`);
    lines.push(`  { ${parts.join(", ")} },`);
  }
  lines.push("];");
  const newBlock = lines.join("\n");

  // Replace from "let PS_PROPERTIES = [" to the closing "];"
  const startMarker = "let PS_PROPERTIES = [";
  const startIdx = src.indexOf(startMarker);
  if (startIdx === -1) throw new Error("Could not find PS_PROPERTIES in server.js");

  // Find the matching "];" — scan for it after the opening bracket
  let bracketDepth = 0;
  let endIdx = -1;
  for (let i = startIdx + startMarker.length - 1; i < src.length; i++) {
    if (src[i] === "[") bracketDepth++;
    else if (src[i] === "]") {
      bracketDepth--;
      if (bracketDepth === 0) {
        // Expect ";" after "]"
        endIdx = src[i + 1] === ";" ? i + 2 : i + 1;
        break;
      }
    }
  }
  if (endIdx === -1) throw new Error("Could not find end of PS_PROPERTIES array in server.js");

  src = src.slice(0, startIdx) + newBlock + src.slice(endIdx);
  fs.writeFileSync(serverFile, src, "utf8");
  console.log(`[SYNC] Persisted ${PS_PROPERTIES.length} properties to disk.`);
}

// --- Repo Scanner ---
const REPO_PATHS = [
  { name: "menu-aggregator-service", dir: path.resolve(__dirname, "../../../menu-aggregator-service/pkg/profilestore/properties") },
  { name: "menu-service", dir: path.resolve(__dirname, "../../../menu-service/pkg/profilestore/properties") },
];

const ENTITY_ID_OVERRIDES = {
  "promo_engine_feat|user|o2.experiments|": { entityIdField: "user_id", entityIdSuffix: "_v2" },
  "restricted_reco_dishes|restaurant|o2.search|": { entityIdField: "chain_id" },
  "cfo_v2|eid_etype|o2.search|": { entityIdField: "chain_id", entityIdSuffix: "_chain" },
};

function buildPropertyKey(prop) {
  return `${prop.property}|${prop.entity_type}|${prop.context}|${prop.feature || ""}`;
}

function inferEntityIdField(entityType) {
  if (entityType === "user") return "user_id";
  if (entityType === "restaurant") return "res_id";
  if (entityType === "chain") return "chain_id";
  return "compound";
}

function inferCompoundNote(entityType) {
  const simpleTypes = ["user", "restaurant", "chain"];
  return simpleTypes.includes(entityType) ? "" : entityType;
}

function extractRequestField(block, fieldName) {
  const line = String(block || "")
    .split("\n")
    .find((entry) => new RegExp(`^\\s*${fieldName}:`).test(entry));
  if (!line) return "";
  return line.slice(line.indexOf(":") + 1).trim().replace(/,$/, "").trim();
}

function extractEntityIdSuffix(entityIdExpr) {
  const formatString = String(entityIdExpr || "").match(/fmt\.Sprintf\(\s*"([^"]+)"/)?.[1];
  if (!formatString) return "";

  const placeholders = formatString.match(/%[a-z]/gi) || [];
  if (placeholders.length !== 1) return "";

  return formatString.replace(/%[a-z]/i, "");
}

function inferEntityIdFieldFromExpression(entityIdExpr) {
  const expr = String(entityIdExpr || "");
  if (!expr) return "";

  if (/\bdishId\b|\.dishId\b|\bnameSlug\b|\.nameSlug\b/i.test(expr)) {
    return "compound";
  }

  const matches = [];
  if (/\buserId\b|\.userId\b|\buser_id\b/i.test(expr)) matches.push("user_id");
  if (/\bresId\b|\.resId\b|\bres_id\b/i.test(expr)) matches.push("res_id");
  if (/\bchainId\b|\.chainId\b|\bchain_id\b|\.chain\b/i.test(expr)) matches.push("chain_id");

  if (matches.length > 1) return "compound";
  return matches[0] || "";
}

function inferEntityIdConfig(propertyMeta) {
  const override = ENTITY_ID_OVERRIDES[buildPropertyKey(propertyMeta)];
  if (override) {
    return {
      entityIdField: override.entityIdField,
      entityIdSuffix: override.entityIdSuffix || "",
      compoundNote: override.entityIdField === "compound"
        ? (override.compoundNote || inferCompoundNote(propertyMeta.entity_type || ""))
        : "",
    };
  }

  const entityIdField = inferEntityIdFieldFromExpression(propertyMeta.entityIdExpr)
    || inferEntityIdField(propertyMeta.entity_type || "");
  const entityIdSuffix = entityIdField === "compound" ? "" : extractEntityIdSuffix(propertyMeta.entityIdExpr);

  return {
    entityIdField,
    entityIdSuffix,
    compoundNote: entityIdField === "compound" ? inferCompoundNote(propertyMeta.entity_type || "") : "",
  };
}

function normalizePropertyEntry(propertyMeta) {
  const base = {
    property: propertyMeta.property || "",
    entity_type: propertyMeta.entity_type || "",
    context: propertyMeta.context || "",
    feature: propertyMeta.feature || "",
  };
  const inferred = inferEntityIdConfig({ ...base, entityIdExpr: propertyMeta.entityIdExpr || "" });
  const override = ENTITY_ID_OVERRIDES[buildPropertyKey(base)] || null;
  const entityIdField = (override && override.entityIdField) || propertyMeta.entityIdField || inferred.entityIdField;
  const entityIdSuffix = (override && override.entityIdSuffix !== undefined)
    ? override.entityIdSuffix
    : (propertyMeta.entityIdSuffix || inferred.entityIdSuffix || "");
  const normalized = {
    ...base,
    entityIdField,
    entityIdSuffix,
  };

  if (entityIdField === "compound") {
    normalized.compoundNote = (override && override.compoundNote)
      || propertyMeta.compoundNote
      || inferred.compoundNote
      || inferCompoundNote(base.entity_type);
  }

  if (propertyMeta.source) normalized.source = propertyMeta.source;
  if (propertyMeta.sourceFile) normalized.sourceFile = propertyMeta.sourceFile;
  return normalized;
}

function propertyMetadataDiffers(current, scanned) {
  return current.entityIdField !== scanned.entityIdField
    || (current.entityIdSuffix || "") !== (scanned.entityIdSuffix || "");
}

function resolveBulkEntityIds(prop, ids) {
  if (prop.entityIdField === "compound") {
    return { reason: `Compound entity (${prop.compoundNote})` };
  }

  let baseEntityIds = [];
  if (prop.entityIdField === "user_id") baseEntityIds = ids.userIds;
  else if (prop.entityIdField === "res_id") baseEntityIds = ids.resIds;
  else if (prop.entityIdField === "chain_id") baseEntityIds = ids.chainIds;

  if (!baseEntityIds || baseEntityIds.length === 0) {
    return { reason: `Missing ${prop.entityIdField}` };
  }

  return {
    entityIds: baseEntityIds.map((baseEntityId) => `${baseEntityId}${prop.entityIdSuffix || ""}`),
  };
}

PS_PROPERTIES = PS_PROPERTIES.map((property) => normalizePropertyEntry(property));

function collectGoFiles(dir) {
  const results = [];
  function walk(d) {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.name.endsWith(".go")) results.push(full);
    }
  }
  walk(dir);
  return results;
}

/**
 * Scan all Go files in a repo's properties directory.
 * Strategy:
 * 1. Collect ALL string constants from ALL files in the package (cross-file resolution)
 * 2. Find all RequestProfile struct literals and resolve their fields
 * 3. Also find P1 property constants and pair with entity_type/context from same/sibling constants
 */
function scanRepoDir(repoDir, repoName) {
  const goFiles = collectGoFiles(repoDir).filter(f => {
    const base = path.basename(f);
    return base !== "util.go" && base !== "common.go";
  });

  const results = [];

  // For each Go package directory, build a combined const map
  // Group files by parent dir (Go package)
  const packageDirs = new Map(); // dir -> [files]
  for (const f of goFiles) {
    const dir = path.dirname(f);
    if (!packageDirs.has(dir)) packageDirs.set(dir, []);
    packageDirs.get(dir).push(f);
  }

  for (const [pkgDir, files] of packageDirs) {
    // Build combined const map for the entire package
    const pkgConstMap = {};
    for (const f of files) {
      try {
        const content = fs.readFileSync(f, "utf8");
        const constRegex = /(\w+)\s*=\s*"([^"]*)"/g;
        let m;
        while ((m = constRegex.exec(content)) !== null) {
          pkgConstMap[m[1]] = m[2];
        }
      } catch (_) {}
    }

    // Now parse each file using the combined const map
    for (const f of files) {
      try {
        const content = fs.readFileSync(f, "utf8");
        const fileConsts = {};
        const constRegex = /(\w+)\s*=\s*"([^"]*)"/g;
        let m;
        while ((m = constRegex.exec(content)) !== null) {
          fileConsts[m[1]] = m[2];
        }

        // Find RequestProfile struct literals
        const requestBlocks = content.match(/RequestProfile\s*\{[^}]+\}/gs) || [];
        for (const block of requestBlocks) {
          const entry = resolveRequestBlock(block, pkgConstMap);
          if (entry && entry.property) {
            results.push({ ...entry, source: repoName, sourceFile: path.relative(repoDir, f) });
          }
        }

        // Find P1 property constants: any const whose value ends with _p1
        // e.g. HeroItemPropertyP1 = "hero_items_p1"
        for (const [constName, constVal] of Object.entries(fileConsts)) {
          if (!constVal.endsWith("_p1")) continue;
          // Check if this is already found via RequestProfile blocks
          if (results.some(r => r.property === constVal)) continue;

          // Try to find matching entity_type and context from the same file or package
          // The base property name (without _p1) usually has matching constants
          const baseProp = constVal.replace(/_p1$/, "");
          const baseEntry = results.find(r => r.property === baseProp);

          // Also check for P1-specific entity type constants (e.g. nfaoEntityTypeP1)
          let entityType = "";
          let context = "";
          for (const [k, v] of Object.entries(fileConsts)) {
            const kl = k.toLowerCase();
            if (kl.includes("entitytypep1") || kl.includes("entity_type_p1")) entityType = v;
            if (kl.includes("contextp1") || kl.includes("context_p1")) context = v;
          }

          // Fall back to base property's entity_type/context
          if (!entityType && baseEntry) entityType = baseEntry.entity_type;
          if (!context && baseEntry) context = baseEntry.context;

          // Fall back to any entity_type/context in the file
          if (!entityType) {
            for (const [k, v] of Object.entries(fileConsts)) {
              if (k.toLowerCase().includes("entitytype") && !k.toLowerCase().includes("p1")) { entityType = v; break; }
            }
          }
          if (!context) {
            for (const [k, v] of Object.entries(fileConsts)) {
              if (k.toLowerCase().includes("context") && !k.toLowerCase().includes("ctx") && !k.toLowerCase().includes("p1")) { context = v; break; }
            }
          }

          if (entityType || context) {
            results.push({ property: constVal, entity_type: entityType, context, feature: "", source: repoName, sourceFile: path.relative(repoDir, f) });
          }
        }

        // Find feature variants: constants ending in Feature that map to a known property
        // e.g. ItemRatingFeature = "ratings" paired with ResSlugFeaturesProperty
        for (const [constName, constVal] of Object.entries(fileConsts)) {
          if (!/[Ff]eature$/.test(constName)) continue;
          const featureRefRegex = new RegExp("Feature:\\s*" + constName + "\\b");
          for (const block of requestBlocks) {
            if (!featureRefRegex.test(block)) continue;
            const entry = resolveRequestBlock(block, pkgConstMap);
            if (entry && entry.property && entry.feature) {
              // Already added from the block parse above
            }
          }
        }

        // Strategy: detect property constants by naming convention and pair with entity_type/context.
        // Pattern: <prefix>Property = "prop_name", <prefix>EntityType = "entity_type", <prefix>Context = "context"
        // This catches migration files where RequestProfile uses variables instead of constants.
        const constEntries = Object.entries(fileConsts);
        for (const [constName, constVal] of constEntries) {
          // Match constants ending in "Property" (case-insensitive suffix match)
          // but NOT ending in "PropertyP1"
          if (!/[Pp]roperty$/.test(constName) || /P1$/.test(constName)) continue;
          // Skip if already found via RequestProfile blocks
          if (results.some(r => r.property === constVal && r.source === repoName)) continue;
          // Skip _p1 values (handled by P1 detection above)
          if (constVal.endsWith("_p1")) continue;

          // Extract prefix: everything before "Property" (case-insensitive)
          const prefixMatch = constName.match(/^(.+?)[Pp]roperty$/);
          if (!prefixMatch) continue;
          const prefix = prefixMatch[1];

          // Look for matching entityType and context constants with same prefix
          let entityType = "";
          let context = "";
          for (const [k, v] of constEntries) {
            const kLower = k.toLowerCase();
            const pLower = prefix.toLowerCase();
            if (kLower === pLower + "entitytype" || kLower === pLower + "entity_type") entityType = v;
            if (kLower === pLower + "context" && !kLower.includes("p1")) context = v;
          }

          // Also check package-level constants
          if (!entityType) {
            for (const [k, v] of Object.entries(pkgConstMap)) {
              const kLower = k.toLowerCase();
              const pLower = prefix.toLowerCase();
              if (kLower === pLower + "entitytype" || kLower === pLower + "entity_type") entityType = v;
            }
          }
          if (!context) {
            for (const [k, v] of Object.entries(pkgConstMap)) {
              const kLower = k.toLowerCase();
              const pLower = prefix.toLowerCase();
              if (kLower === pLower + "context" && !kLower.includes("p1")) context = v;
            }
          }

          if (entityType && context) {
            // Look for feature constant too
            let feature = "";
            for (const [k, v] of constEntries) {
              const kLower = k.toLowerCase();
              const pLower = prefix.toLowerCase();
              if (kLower === pLower + "feature" && !kLower.includes("p1")) feature = v;
            }
            results.push({ property: constVal, entity_type: entityType, context, feature, source: repoName, sourceFile: path.relative(repoDir, f) });
          }
        }

      } catch (err) {
        console.error(`[SYNC] Error parsing ${f}:`, err.message);
      }
    }
  }

  return results;
}

function resolveRequestBlock(block, constMap) {
  function resolveValue(raw) {
    if (!raw) return "";
    raw = raw.trim().replace(/,$/, "");
    if (raw.startsWith('"') && raw.endsWith('"')) return raw.slice(1, -1);
    if (constMap[raw]) return constMap[raw];
    return "";
  }
  const entityType = resolveValue(extractRequestField(block, "EntityType"));
  const context = resolveValue(extractRequestField(block, "Context"));
  const property = resolveValue(extractRequestField(block, "Property"));
  const feature = resolveValue(extractRequestField(block, "Feature"));
  const entityIdExpr = extractRequestField(block, "EntityId");
  if (!property) return null;
  return { property, entity_type: entityType, context, feature: feature || "", entityIdExpr };
}

async function scanRepoProperties() {
  const allScanned = [];

  for (const repo of REPO_PATHS) {
    try {
      const entries = scanRepoDir(repo.dir, repo.name);
      allScanned.push(...entries);
    } catch (err) {
      console.error(`[SYNC] Could not scan ${repo.name}:`, err.message);
    }
  }

  // Deduplicate by property|entity_type|context|feature
  const seen = new Set();
  const deduped = [];
  for (const s of allScanned) {
    const normalized = normalizePropertyEntry(s);
    const key = buildPropertyKey(normalized);
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(normalized);
    }
  }

  const current = PS_PROPERTIES.map((property) => normalizePropertyEntry(property));
  const currentByKey = new Map(current.map((property) => [buildPropertyKey(property), property]));
  const scannedByKey = new Map(deduped.map((property) => [buildPropertyKey(property), property]));
  const currentKeys = new Set(currentByKey.keys());
  const scannedKeys = new Set(scannedByKey.keys());

  const added = deduped.filter((property) => !currentKeys.has(buildPropertyKey(property)));
  const removed = current.filter((property) => !scannedKeys.has(buildPropertyKey(property)));
  const updated = deduped
    .filter((property) => currentByKey.has(buildPropertyKey(property)))
    .filter((property) => propertyMetadataDiffers(currentByKey.get(buildPropertyKey(property)), property))
    .map((property) => ({
      current: currentByKey.get(buildPropertyKey(property)),
      scanned: property,
    }));

  return {
    scanned: deduped,
    current,
    added,
    removed,
    updated,
    scannedCount: deduped.length,
    currentCount: current.length,
  };
}

function json(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
    "Content-Type": "application/json; charset=utf-8",
  });
  res.end(body);
}

function sendFile(res, filePath) {
  fs.readFile(filePath, (error, content) => {
    if (error) {
      json(res, 404, { error: "File not found." });
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Type": MIME_TYPES[extension] || "application/octet-stream",
    });
    res.end(content);
  });
}

function collectRequestBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";

    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error("Request body too large."));
        req.destroy();
      }
    });

    req.on("end", () => {
      if (!raw) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(new Error("Invalid JSON body."));
      }
    });

    req.on("error", reject);
  });
}

function nowUnix() {
  return Math.floor(Date.now() / 1000);
}

function sanitizeCookieInput(rawInput) {
  const lines = String(rawInput || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return "";
  }

  const cookieHeader = lines.find((line) => /^cookie\s*:/i.test(line));
  if (cookieHeader) {
    return cookieHeader.replace(/^cookie\s*:/i, "").trim();
  }

  return lines.join("; ");
}

function parseCookieString(cookieString) {
  const jar = {};

  for (const fragment of String(cookieString || "").split(";")) {
    const trimmed = fragment.trim();
    if (!trimmed) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const name = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();

    if (name) {
      jar[name] = value;
    }
  }

  return jar;
}

function serializeCookieJar(cookieJar) {
  return Object.entries(cookieJar)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}

function mergeSetCookies(targetJar, setCookieHeaders) {
  if (!Array.isArray(setCookieHeaders)) {
    return targetJar;
  }

  const nextJar = { ...targetJar };

  for (const header of setCookieHeaders) {
    const firstSegment = String(header).split(";")[0];
    const separatorIndex = firstSegment.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const name = firstSegment.slice(0, separatorIndex).trim();
    const value = firstSegment.slice(separatorIndex + 1).trim();

    if (!name) {
      continue;
    }

    if (value === "" || value.toLowerCase() === "deleted") {
      delete nextJar[name];
      continue;
    }

    nextJar[name] = value;
  }

  return nextJar;
}

function buildRequestCookieJar(baseCookies, forceserver) {
  const jar = { ...baseCookies };
  delete jar.forceserver;

  if (forceserver) {
    jar.forceserver = String(forceserver).trim();
  }

  return jar;
}

function encodeFormData(fields) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) {
      continue;
    }

    params.set(key, String(value));
  }

  return params.toString();
}

function requestAdmin({ pathName, method = "GET", formData, forceserver, redirectCount = 0 }) {
  return new Promise((resolve, reject) => {
    const cookieJar = buildRequestCookieJar(state.baseCookies, forceserver);
    const cookieHeader = serializeCookieJar(cookieJar);
    const requestBody = method === "POST" ? encodeFormData(formData || {}) : "";
    const adminUrl = new URL(pathName, ADMIN_ORIGIN);

    const headers = {
      Accept: method === "POST"
        ? "*/*"
        : "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Encoding": "identity",
      "Accept-Language": "en-US,en;q=0.9",
      Cookie: cookieHeader,
      Host: adminUrl.hostname,
      Referer: `${ADMIN_ORIGIN}/`,
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36",
      "sec-ch-ua": '"Google Chrome";v="147", "Not.A/Brand";v="8", "Chromium";v="147"',
      "sec-ch-ua-mobile": "?0",
      "sec-ch-ua-platform": '"macOS"',
    };

    if (method === "POST") {
      headers["Content-Type"] = "application/x-www-form-urlencoded; charset=UTF-8";
      headers["Content-Length"] = Buffer.byteLength(requestBody);
      headers["Origin"] = ADMIN_ORIGIN;
      headers["X-Requested-With"] = "XMLHttpRequest";
    }

    const req = https.request(
      {
        hostname: adminUrl.hostname,
        method,
        path: `${adminUrl.pathname}${adminUrl.search}`,
        headers,
      },
      (response) => {
        let raw = "";

        response.on("data", (chunk) => {
          raw += chunk;
        });

        response.on("end", () => {
          state.baseCookies = mergeSetCookies(state.baseCookies, response.headers["set-cookie"]);

          const location = response.headers.location;
          const statusCode = response.statusCode || 0;
          if (
            location &&
            [301, 302, 303, 307, 308].includes(statusCode) &&
            redirectCount < 5
          ) {
            requestAdmin({
              forceserver,
              method: statusCode === 303 ? "GET" : method,
              pathName: location,
              formData: statusCode === 303 ? undefined : formData,
              redirectCount: redirectCount + 1,
            })
              .then(resolve)
              .catch(reject);
            return;
          }

          resolve({
            body: raw,
            headers: response.headers,
            statusCode: response.statusCode || 0,
            url: adminUrl.toString(),
          });
        });
      }
    );

    req.on("error", reject);

    if (requestBody) {
      req.write(requestBody);
    }

    req.end();
  });
}

function tryParseJson(text) {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    return { ok: false };
  }
}

function looksLikeHtml(text) {
  return /<(?:!doctype|html|head|body|script|form)\b/i.test(text);
}

function stripWrappingQuotes(text) {
  if (
    (text.startsWith('"') && text.endsWith('"')) ||
    (text.startsWith("'") && text.endsWith("'"))
  ) {
    let inner = text.slice(1, -1);
    // Check for literal backslash characters in the string
    const hasBackslash = inner.indexOf('\\') !== -1;
    console.log("[stripWrappingQuotes] hasBackslash:", hasBackslash, "first 50 chars:", inner.slice(0, 50));
    if (hasBackslash) {
      // Unescape \" → " and \\ → \  (double-encoding from admin response)
      inner = inner.replace(/\\/g, '');  // remove ALL backslashes first — too aggressive?
    }
    // Actually, let's be more precise: unescape JSON-style sequences
    // \" → ", \\ → \, but leave other chars alone
    // Revert the above — use a smarter approach:
    // The value is a JSON-encoded string without outer quotes.
    // Try JSON.parse with wrapping quotes to properly unescape.
    try {
      const unescaped = JSON.parse('"' + text.slice(1, -1) + '"');
      console.log("[stripWrappingQuotes] JSON.parse succeeded, first 50 chars:", unescaped.slice(0, 50));
      return unescaped;
    } catch (_) {
      console.log("[stripWrappingQuotes] JSON.parse failed, returning inner as-is");
      return inner;
    }
  }

  return text;
}

function findLikelyValue(input, depth = 0) {
  if (depth > 4 || input === null || input === undefined) {
    return null;
  }

  if (["string", "number", "boolean"].includes(typeof input)) {
    return String(input);
  }

  if (Array.isArray(input)) {
    // At depth 0, try to find a value key in array entries
    for (const entry of input) {
      const found = findLikelyValue(entry, depth + 1);
      if (found !== null) {
        return found;
      }
    }
    return null;
  }

  if (typeof input === "object") {
    // Keys that hold the actual property value — stringify if object/array
    const valueKeys = [
      "property_value",
      "property_value_string",
      "propertyValue",
      "value",
    ];
    // Keys that are containers — recurse into them to find the real value
    const containerKeys = [
      "data",
      "result",
      "response",
    ];

    // Collect ALL candidates from value keys, then pick the best one.
    // This avoids returning a boolean like "false" from "value" when
    // "property_value_string" has the actual JSON data.
    let bestCandidate = null;
    let bestScore = -1;

    for (const key of valueKeys) {
      if (!(key in input)) {
        continue;
      }

      const val = input[key];
      let candidate = null;
      let score = 0;

      if (val !== null && val !== undefined && typeof val === "object") {
        // Object/array value — JSON.stringify it (e.g. complex JSON property
        // that the admin handler returned as a parsed object)
        candidate = JSON.stringify(val);
        score = 100;
      } else if (typeof val === "string" && val.length > 0) {
        candidate = val;
        score = 10 + Math.min(val.length, 50); // longer strings score higher
      } else if (typeof val === "number") {
        candidate = String(val);
        score = 5;
      } else if (typeof val === "boolean") {
        candidate = String(val);
        score = 1; // booleans are likely status flags, not property values
      }

      if (candidate !== null && score > bestScore) {
        bestCandidate = candidate;
        bestScore = score;
      }
    }

    if (bestCandidate !== null) {
      return bestCandidate;
    }

    // Recurse into container keys (data, result, response) to find the value
    for (const key of containerKeys) {
      if (!(key in input)) {
        continue;
      }
      const found = findLikelyValue(input[key], depth + 1);
      if (found !== null) {
        return found;
      }
    }

    // Fallback: check non-preferred keys for primitives only (don't recurse into objects)
    const preferredKeys = valueKeys.concat(containerKeys);
    for (const [k, v] of Object.entries(input)) {
      if (preferredKeys.includes(k)) continue;
      if (["string", "number", "boolean"].includes(typeof v)) {
        return String(v);
      }
    }
  }

  return null;
}

function parsePropertyValue(rawBody) {
  const trimmed = String(rawBody || "").trim();

  if (!trimmed) {
    return {
      strategy: "empty",
      value: "",
    };
  }

  const jsonAttempt = tryParseJson(trimmed);
  if (jsonAttempt.ok) {
    const parsed = jsonAttempt.value;

    // Detect error responses from the admin handler
    // e.g. {"status": false, "message": "Error: received trailing metadata size exceeds limit", "data": []}
    if (
      typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) &&
      parsed.status === false && typeof parsed.message === "string"
    ) {
      return {
        parsedJson: parsed,
        strategy: "error",
        value: null,
        error: parsed.message,
      };
    }

    let parsedValue = findLikelyValue(parsed);
    // After JSON.parse + findLikelyValue, string values that were double-encoded
    // in the response (e.g. property_value_string: "\"{...}\"") end up with one
    // extra layer of wrapping quotes: "{...}". The admin SET handler expects the
    // value WITHOUT those outer quotes. Strip exactly one layer if present.
    if (typeof parsedValue === "string") {
      const before = parsedValue;
      parsedValue = stripWrappingQuotes(parsedValue);
      if (before !== parsedValue) {
        console.log("[parsePropertyValue] stripped wrapping quotes. Before first/last chars:", JSON.stringify(before.slice(0, 2)), JSON.stringify(before.slice(-2)));
      }
    }
    return {
      parsedJson: parsed,
      strategy: "json",
      value: parsedValue,
    };
  }

  const unquoted = stripWrappingQuotes(trimmed);
  if (!looksLikeHtml(unquoted)) {
    return {
      strategy: "text",
      value: unquoted,
    };
  }

  return {
    strategy: "unparsed",
    value: null,
  };
}

function pickCookieCsrfToken(cookieJar) {
  const candidates = ["csrf_token", "csrftoken", "__Host-csrft", "csrf", "XSRF-TOKEN", "_csrf"];

  for (const candidate of candidates) {
    if (cookieJar[candidate]) {
      return cookieJar[candidate];
    }
  }

  return null;
}

function extractCsrfTokenFromHtml(html) {
  const patterns = [
    /zomato\.csrft\s*=\s*["']([^"']+)["']/i,
    /name=["']csrf_token["'][^>]*value=["']([^"']+)["']/i,
    /["']csrf_token["']\s*[:=]\s*["']([^"']+)["']/i,
    /csrf_token\s*=\s*["']([^"']+)["']/i,
    /csrfToken\s*[:=]\s*["']([^"']+)["']/i,
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(html);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
}

// CSRF token cache: keyed by forceserver value, expires after 5 minutes
const csrfCache = { tokens: {}, maxAge: 5 * 60 * 1000 };
const ADMIN_RETRY_DELAYS_MS = [1000, 2500];

function getCachedCsrf(forceserver) {
  const key = forceserver || "__prod__";
  const entry = csrfCache.tokens[key];
  if (entry && Date.now() - entry.ts < csrfCache.maxAge) return entry;
  return null;
}

function setCachedCsrf(forceserver, token, tokenSource) {
  const key = forceserver || "__prod__";
  csrfCache.tokens[key] = { token, tokenSource, ts: Date.now() };
}

function clearCachedCsrf(forceserver) {
  const key = forceserver || "__prod__";
  delete csrfCache.tokens[key];
}

async function resolveCsrfToken({ forceserver, manualToken }) {
  if (manualToken) {
    return {
      token: manualToken,
      tokenSource: "manual",
    };
  }

  // Check cache first
  const cached = getCachedCsrf(forceserver);
  if (cached) {
    return { token: cached.token, tokenSource: cached.tokenSource + " (cached)" };
  }

  const pageResponse = await requestAdmin({
    forceserver,
    method: "GET",
    pathName: "/admin/profile-panda/property_dashboard.php",
  });

  console.log("[CSRF] page fetch status:", pageResponse.statusCode, "body length:", pageResponse.body.length);

  const tokenFromHtml = extractCsrfTokenFromHtml(pageResponse.body);
  if (tokenFromHtml) {
    setCachedCsrf(forceserver, tokenFromHtml, "page");
    return {
      token: tokenFromHtml,
      tokenSource: "page",
    };
  }

  const tokenFromCookie = pickCookieCsrfToken(state.baseCookies);
  if (tokenFromCookie) {
    setCachedCsrf(forceserver, tokenFromCookie, "cookie");
    return {
      token: tokenFromCookie,
      tokenSource: "cookie",
    };
  }

  throw new Error(
    `Could not find a csrf_token for ${forceserver ? `forceserver=${forceserver}` : "prod/default"}.\n` +
      "Open the admin page in your browser, confirm you are logged in, or paste a manual CSRF token."
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isPermanentAdminError(error) {
  const message = String(error && error.message ? error.message : error || "");
  return message.includes("No admin session loaded")
    || message.startsWith("Missing required field:");
}

function getRetryDelayMs(attempt) {
  return ADMIN_RETRY_DELAYS_MS[Math.min(attempt, ADMIN_RETRY_DELAYS_MS.length - 1)] || 0;
}

function getSourceRetryDecision(result, attempt) {
  const statusCode = Number(result && result.response ? result.response.statusCode : 0);

  if (statusCode === 429 || statusCode >= 500) {
    return {
      delayMs: getRetryDelayMs(attempt),
      message: `source GET returned HTTP ${statusCode}`,
    };
  }

  if (result && result.parsed && result.parsed.strategy === "error") {
    return {
      delayMs: getRetryDelayMs(attempt),
      message: result.parsed.error || "source GET returned an admin error",
    };
  }

  if (result && result.parsed && result.parsed.strategy === "unparsed") {
    return {
      delayMs: getRetryDelayMs(attempt),
      message: "source GET returned an unparsed response",
    };
  }

  if (
    result &&
    result.parsed &&
    (result.parsed.value === null || result.parsed.value === undefined) &&
    attempt === 0
  ) {
    return {
      delayMs: 300,
      message: "source GET returned no parsed value",
    };
  }

  return null;
}

function getTargetRetryDecision(result, attempt) {
  if (result && result.success) {
    return null;
  }

  const statusCode = Number(result && result.response ? result.response.statusCode : 0);
  const bodyJson = tryParseJson(result && result.response ? result.response.body : "");
  const message = bodyJson.ok && bodyJson.value && bodyJson.value.message
    ? bodyJson.value.message
    : `target SET did not confirm success${statusCode ? ` (HTTP ${statusCode})` : ""}`;

  return {
    delayMs: getRetryDelayMs(attempt),
    message,
  };
}

async function withAdminRetries({ label, property, forceserver, manualToken, operation, getRetryDecision }) {
  const maxAttempts = ADMIN_RETRY_DELAYS_MS.length + 1;
  let lastError = null;
  let lastResult = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let retryDecision = null;

    try {
      const result = await operation();
      lastResult = result;
      retryDecision = getRetryDecision ? getRetryDecision(result, attempt) : null;

      if (!retryDecision || attempt === maxAttempts - 1) {
        return result;
      }

      console.warn(
        `[RETRY] ${label} for ${property} attempt ${attempt + 1}/${maxAttempts} failed: ${retryDecision.message}. Retrying in ${retryDecision.delayMs}ms.`
      );
    } catch (error) {
      lastError = error;
      const message = String(error && error.message ? error.message : error || "");

      if (attempt === maxAttempts - 1 || isPermanentAdminError(error)) {
        throw error;
      }

      retryDecision = {
        delayMs: getRetryDelayMs(attempt),
        message,
      };

      console.warn(
        `[RETRY] ${label} for ${property} attempt ${attempt + 1}/${maxAttempts} errored: ${message}. Retrying in ${retryDecision.delayMs}ms.`
      );
    }

    if (!manualToken) {
      clearCachedCsrf(forceserver);
    }

    if (retryDecision.delayMs > 0) {
      await sleep(retryDecision.delayMs);
    }
  }

  if (lastError) {
    throw lastError;
  }

  return lastResult;
}

function assertSessionPresent() {
  if (Object.keys(state.baseCookies).length === 0) {
    throw new Error(
      "No admin session loaded. Log into admin.zomans.com in your browser, copy the Cookie header from an authenticated request, and paste it into the app."
    );
  }
}

function assertRequiredFields(payload, requiredFields) {
  for (const field of requiredFields) {
    if (payload[field] === undefined || payload[field] === null || payload[field] === "") {
      throw new Error(`Missing required field: ${field}`);
    }
  }
}

function normalizeSharedFields(payload) {
  return {
    context: String(payload.context || "").trim(),
    entity_id: String(payload.entity_id || payload.entityId || "").trim(),
    entity_type: String(payload.entity_type || payload.entityType || "").trim(),
    feature: String(payload.feature || "").trim(),
    property: String(payload.property || "").trim(),
  };
}

function parseEntityIdList(rawValue) {
  const normalizedInput = String(rawValue || "")
    .replace(/\u00a0/g, " ")
    .replace(/\uff0c/g, ",");
  const unique = new Set();
  const entityIds = [];

  for (const fragment of normalizedInput.split(/[,\n]/)) {
    const trimmed = fragment.replace(/\s+/g, " ").trim();
    if (!trimmed || unique.has(trimmed)) continue;
    unique.add(trimmed);
    entityIds.push(trimmed);
  }

  return entityIds;
}

function withEntityId(payload, entityId) {
  return {
    ...payload,
    entity_id: entityId,
    entityId,
  };
}

async function fetchSourceProperty(payload) {
  assertSessionPresent();

  const sharedFields = normalizeSharedFields(payload);
  assertRequiredFields(sharedFields, ["entity_type", "entity_id", "context", "property"]);

  const tokenResult = await resolveCsrfToken({
    forceserver: payload.sourceForceServer || "",
    manualToken: String(payload.sourceCsrfToken || "").trim(),
  });

  const formData = {
    action: "get_property_value",
    ...sharedFields,
    csrf_token: tokenResult.token,
  };

  // Try the handler endpoint first
  let response = await requestAdmin({
    forceserver: payload.sourceForceServer || "",
    method: "POST",
    pathName: "/php/profile_panda/profile_panda_handler.php",
    formData,
  });

  console.log("[GET] handler status:", response.statusCode, "body:", response.body.slice(0, 500));

  let parsed = parsePropertyValue(response.body);

  // If handler returned an error (e.g. "metadata size exceeds limit"), try dashboard endpoint
  if (parsed.strategy === "error") {
    console.log("[GET] handler returned error, trying dashboard endpoint as fallback...");
    const dashResponse = await requestAdmin({
      forceserver: payload.sourceForceServer || "",
      method: "POST",
      pathName: "/admin/profile-panda/property_dashboard.php",
      formData,
    });
    console.log("[GET] dashboard status:", dashResponse.statusCode, "body:", dashResponse.body.slice(0, 500));
    const dashParsed = parsePropertyValue(dashResponse.body);
    if (dashParsed.strategy !== "error" && dashParsed.value !== null) {
      response = dashResponse;
      parsed = dashParsed;
    }
  }

  const bodyJson = tryParseJson(response.body);
  if (bodyJson.ok && typeof bodyJson.value === "object" && bodyJson.value !== null) {
    const keys = Object.keys(bodyJson.value);
    const summary = {};
    for (const k of keys) {
      const v = bodyJson.value[k];
      summary[k] = typeof v === "string" ? `string(${v.length}):"${v.slice(0, 80)}..."` : `${typeof v}:${JSON.stringify(v).slice(0, 80)}`;
    }
    console.log("[GET] response keys/types:", JSON.stringify(summary));
  }
  console.log("[GET] parsed:", JSON.stringify(parsed).slice(0, 500));

  return {
    csrfTokenSource: tokenResult.tokenSource,
    parsed,
    request: {
      action: "get_property_value",
      ...sharedFields,
      csrf_token: tokenResult.token,
      forceserver: payload.sourceForceServer || "",
    },
    response,
  };
}

async function fetchSourcePropertyWithRetry(payload) {
  return withAdminRetries({
    label: "Source GET",
    property: payload.property || "(unknown property)",
    forceserver: payload.sourceForceServer || "",
    manualToken: String(payload.sourceCsrfToken || "").trim(),
    operation: () => fetchSourceProperty(payload),
    getRetryDecision: getSourceRetryDecision,
  });
}

async function setTargetProperty(payload, valueToSet) {
  assertSessionPresent();

  const sharedFields = normalizeSharedFields(payload);
  assertRequiredFields(sharedFields, ["entity_type", "entity_id", "context", "property"]);

  const tokenResult = await resolveCsrfToken({
    forceserver: payload.targetForceServer || "aa110",
    manualToken: String(payload.targetCsrfToken || "").trim(),
  });

  const now = String(nowUnix());
  const farFuture = String(nowUnix() + 2000000000); // ~63 years from now
  const startTime = String(payload.startTime || "").trim() || now;
  const endTime = String(payload.endTime || "").trim() || farFuture;
  const requestPayload = {
    action: "set_property_value",
    ...sharedFields,
    csrf_token: tokenResult.token,
    endTime,
    startTime,
    ttl: String(payload.ttl ?? "0").trim() || "0",
    value: valueToSet,
    valueDtype: String(payload.valueDtype || "val_string").trim() || "val_string",
  };

  console.log("[SET] full value being sent to admin:");
  console.log(valueToSet);
  console.log("[SET] --- end of value ---");
  console.log("[SET] payload (without value):", JSON.stringify({ ...requestPayload, value: `<${String(valueToSet).length} chars>` }));

  const response = await requestAdmin({
    forceserver: payload.targetForceServer || "aa110",
    method: "POST",
    pathName: "/php/profile_panda/profile_panda_handler.php",
    formData: requestPayload,
  });

  console.log("[SET] status:", response.statusCode, "body:", response.body.slice(0, 500));

  // Only "Received Data Successfully" means the SET actually worked
  const setSuccess = response.body.includes("Received Data Successfully");

  return {
    csrfTokenSource: tokenResult.tokenSource,
    request: {
      ...requestPayload,
      forceserver: payload.targetForceServer || "aa110",
    },
    response,
    success: setSuccess,
  };
}

async function setTargetPropertyWithRetry(payload, valueToSet) {
  return withAdminRetries({
    label: "Target SET",
    property: payload.property || "(unknown property)",
    forceserver: payload.targetForceServer || "aa110",
    manualToken: String(payload.targetCsrfToken || "").trim(),
    operation: () => setTargetProperty(payload, valueToSet),
    getRetryDecision: getTargetRetryDecision,
  });
}

function maskCookieNames(cookieJar) {
  return Object.keys(cookieJar).sort();
}

async function routeApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/session") {
    json(res, 200, {
      cookieNames: maskCookieNames(state.baseCookies),
      hasSession: Object.keys(state.baseCookies).length > 0,
      updatedAt: state.updatedAt,
    });
    return;
  }

  if (req.method === "DELETE" && url.pathname === "/api/session") {
    state.baseCookies = {};
    state.updatedAt = null;
    json(res, 200, {
      cleared: true,
      hasSession: false,
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/session") {
    const payload = await collectRequestBody(req);
    const cookieString = sanitizeCookieInput(payload.cookieString);
    const cookieJar = parseCookieString(cookieString);

    if (Object.keys(cookieJar).length === 0) {
      json(res, 400, {
        error:
          "No cookies were detected. Paste the Cookie header from an authenticated admin.zomans.com request.",
      });
      return;
    }

    state.baseCookies = {
      ...cookieJar,
    };
    delete state.baseCookies.forceserver;
    state.updatedAt = new Date().toISOString();

    json(res, 200, {
      cookieNames: maskCookieNames(state.baseCookies),
      hasSession: true,
      updatedAt: state.updatedAt,
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/get-property") {
    try {
      const payload = await collectRequestBody(req);
      const entityIds = parseEntityIdList(payload.entity_id || payload.entityId);

      if (entityIds.length <= 1) {
        const singlePayload = entityIds.length === 1 ? withEntityId(payload, entityIds[0]) : payload;
        const result = await fetchSourcePropertyWithRetry(singlePayload);

        json(res, 200, {
          parsedValue: result.parsed.value,
          parseStrategy: result.parsed.strategy,
          rawResponse: result.response.body,
          requestPreview: result.request,
          sourceStatusCode: result.response.statusCode,
          sourceTokenSource: result.csrfTokenSource,
        });
        return;
      }

      const results = [];
      for (const entityId of entityIds) {
        try {
          const result = await fetchSourcePropertyWithRetry(withEntityId(payload, entityId));
          results.push({
            entityId,
            parsedValue: result.parsed.value,
            parseStrategy: result.parsed.strategy,
            rawResponse: result.response.body,
            requestPreview: result.request,
            sourceStatusCode: result.response.statusCode,
            sourceTokenSource: result.csrfTokenSource,
          });
        } catch (error) {
          results.push({
            entityId,
            error: error.message,
          });
        }
      }

      const fetchedCount = results.filter((result) => !result.error).length;

      json(res, 200, {
        multiEntity: true,
        results,
        summary: {
          total: results.length,
          fetched: fetchedCount,
          errors: results.length - fetchedCount,
        },
      });
    } catch (error) {
      json(res, 400, {
        error: error.message,
      });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/copy-property") {
    try {
      const payload = await collectRequestBody(req);
      const manualValue = payload.manualValue === undefined ? "" : String(payload.manualValue);
      const entityIds = parseEntityIdList(payload.entity_id || payload.entityId);

      if (entityIds.length > 1) {
        const results = [];

        for (const entityId of entityIds) {
          const entityPayload = withEntityId(payload, entityId);
          let sourceResult = null;
          let valueToSet = manualValue;

          try {
            if (!valueToSet) {
              sourceResult = await fetchSourcePropertyWithRetry(entityPayload);

              if (sourceResult.parsed.strategy === "error") {
                throw new Error("Source GET failed: " + (sourceResult.parsed.error || "Unknown admin error"));
              }

              valueToSet = sourceResult.parsed.value;
            }

            if (valueToSet === null || valueToSet === undefined) {
              throw new Error(
                "Could not parse the source value automatically. Read the source first, inspect the raw response, or provide a manual override value."
              );
            }

            const targetResult = await setTargetPropertyWithRetry(entityPayload, valueToSet);

            if (!targetResult.success) {
              const bodyJson = tryParseJson(targetResult.response.body);
              const errMsg = (bodyJson.ok && bodyJson.value.message) ? bodyJson.value.message : targetResult.response.body.slice(0, 300);
              results.push({
                entityId,
                copiedValue: valueToSet,
                success: false,
                error: "SET failed: " + errMsg,
                source: sourceResult
                  ? {
                      parseStrategy: sourceResult.parsed.strategy,
                      rawResponse: sourceResult.response.body,
                      requestPreview: sourceResult.request,
                      statusCode: sourceResult.response.statusCode,
                      tokenSource: sourceResult.csrfTokenSource,
                    }
                  : null,
                target: {
                  rawResponse: targetResult.response.body,
                  requestPreview: targetResult.request,
                  statusCode: targetResult.response.statusCode,
                  tokenSource: targetResult.csrfTokenSource,
                },
              });
              continue;
            }

            results.push({
              entityId,
              copiedValue: valueToSet,
              success: true,
              source: sourceResult
                ? {
                    parseStrategy: sourceResult.parsed.strategy,
                    rawResponse: sourceResult.response.body,
                    requestPreview: sourceResult.request,
                    statusCode: sourceResult.response.statusCode,
                    tokenSource: sourceResult.csrfTokenSource,
                  }
                : null,
              target: {
                rawResponse: targetResult.response.body,
                requestPreview: targetResult.request,
                statusCode: targetResult.response.statusCode,
                tokenSource: targetResult.csrfTokenSource,
              },
            });
          } catch (error) {
            results.push({
              entityId,
              copiedValue: valueToSet,
              success: false,
              error: error.message,
              source: sourceResult
                ? {
                    parseStrategy: sourceResult.parsed.strategy,
                    rawResponse: sourceResult.response.body,
                    requestPreview: sourceResult.request,
                    statusCode: sourceResult.response.statusCode,
                    tokenSource: sourceResult.csrfTokenSource,
                  }
                : null,
            });
          }
        }

        const successCount = results.filter((result) => result.success).length;
        json(res, 200, {
          multiEntity: true,
          success: successCount === results.length,
          usedManualValue: Boolean(manualValue),
          results,
          summary: {
            total: results.length,
            success: successCount,
            errors: results.length - successCount,
          },
        });
        return;
      }

      const singlePayload = entityIds.length === 1 ? withEntityId(payload, entityIds[0]) : payload;

      let sourceResult = null;
      let valueToSet = manualValue;

      if (!valueToSet) {
        sourceResult = await fetchSourcePropertyWithRetry(singlePayload);

        // Check if the admin handler returned an error (e.g. value too large)
        if (sourceResult.parsed.strategy === "error") {
          throw new Error("Source GET failed: " + (sourceResult.parsed.error || "Unknown admin error"));
        }

        valueToSet = sourceResult.parsed.value;
      }

      if (valueToSet === null || valueToSet === undefined) {
        throw new Error(
          "Could not parse the source value automatically. Read the source first, inspect the raw response, or provide a manual override value."
        );
      }

      const targetResult = await setTargetPropertyWithRetry(singlePayload, valueToSet);

      if (!targetResult.success) {
        // Parse error message from response if possible
        const bodyJson = tryParseJson(targetResult.response.body);
        const errMsg = (bodyJson.ok && bodyJson.value.message) ? bodyJson.value.message : targetResult.response.body.slice(0, 300);
        json(res, 200, {
          copiedValue: valueToSet,
          success: false,
          error: "SET failed: " + errMsg,
          source: sourceResult
            ? {
                parseStrategy: sourceResult.parsed.strategy,
                rawResponse: sourceResult.response.body,
                requestPreview: sourceResult.request,
                statusCode: sourceResult.response.statusCode,
                tokenSource: sourceResult.csrfTokenSource,
              }
            : null,
          target: {
            rawResponse: targetResult.response.body,
            requestPreview: targetResult.request,
            statusCode: targetResult.response.statusCode,
            tokenSource: targetResult.csrfTokenSource,
          },
          usedManualValue: Boolean(manualValue),
        });
        return;
      }

      json(res, 200, {
        copiedValue: valueToSet,
        success: true,
        source: sourceResult
          ? {
              parseStrategy: sourceResult.parsed.strategy,
              rawResponse: sourceResult.response.body,
              requestPreview: sourceResult.request,
              statusCode: sourceResult.response.statusCode,
              tokenSource: sourceResult.csrfTokenSource,
            }
          : null,
        target: {
          rawResponse: targetResult.response.body,
          requestPreview: targetResult.request,
          statusCode: targetResult.response.statusCode,
          tokenSource: targetResult.csrfTokenSource,
        },
        usedManualValue: Boolean(manualValue),
      });
    } catch (error) {
      json(res, 400, {
        error: error.message,
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/properties") {
    json(res, 200, { properties: PS_PROPERTIES });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/bulk-copy-stream") {
    console.log("[BULK] SSE stream requested:", url.search);
    // SSE streaming bulk copy
    const userIds = parseEntityIdList(url.searchParams.get("user_id") || "");
    const resIds = parseEntityIdList(url.searchParams.get("res_id") || "");
    const chainIds = parseEntityIdList(url.searchParams.get("chain_id") || "");
    const targetServer = url.searchParams.get("target_server") || "aa110";
    const bulkStartTime = url.searchParams.get("start_time") || "";
    const bulkEndTime = url.searchParams.get("end_time") || "";
    const bulkTtl = url.searchParams.get("ttl") || "0";
    const bulkItems = [];

    for (const prop of PS_PROPERTIES) {
      const entityResolution = resolveBulkEntityIds(prop, { userIds, resIds, chainIds });
      if (!entityResolution.entityIds) {
        bulkItems.push({ prop, reason: entityResolution.reason });
        continue;
      }

      for (const entityId of entityResolution.entityIds) {
        bulkItems.push({ prop, entityId });
      }
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    let clientDisconnected = false;
    req.on("close", () => { clientDisconnected = true; });

    function sendSSE(event, data) {
      if (clientDisconnected) return;
      try {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      } catch (_) { clientDisconnected = true; }
    }

    try {
      assertSessionPresent();
    } catch (err) {
      sendSSE("error_msg", { error: err.message });
      res.end();
      return;
    }

    // Pre-warm CSRF tokens for both prod and staging (2 fetches instead of ~100)
    try {
      sendSSE("progress", { message: "Resolving CSRF tokens...", current: 0, total: bulkItems.length });
      console.log("[BULK] Resolving prod CSRF token...");
      await resolveCsrfToken({ forceserver: "" });
      console.log("[BULK] Resolving staging CSRF token...");
      await resolveCsrfToken({ forceserver: targetServer });
      console.log("[BULK] CSRF tokens ready, starting property loop...");
    } catch (err) {
      console.error("[BULK] CSRF resolution failed:", err.message);
      sendSSE("error_msg", { error: "CSRF token resolution failed: " + err.message });
      res.end();
      return;
    }

    const results = [];
    let processed = 0;
    const total = bulkItems.length;

    for (const item of bulkItems) {
      if (clientDisconnected) break;
      const prop = item.prop;

      if (!item.entityId) {
        const r = { property: prop.property, entity_type: prop.entity_type, entity_id: "", status: "skipped", reason: item.reason };
        results.push(r);
        processed++;
        sendSSE("result", { ...r, current: processed, total });
        continue;
      }

      try {
        const propPayload = {
          property: prop.property,
          entity_type: prop.entity_type,
          entity_id: item.entityId,
          context: prop.context,
          feature: prop.feature,
          sourceForceServer: "",
          targetForceServer: targetServer,
          startTime: bulkStartTime,
          endTime: bulkEndTime,
          ttl: bulkTtl,
        };

        const sourceResult = await fetchSourcePropertyWithRetry(propPayload);

        if (sourceResult.parsed.strategy === "error") {
          const r = { property: prop.property, entity_type: prop.entity_type, entity_id: item.entityId, status: "error", reason: "Source GET failed: " + (sourceResult.parsed.error || "Unknown admin error") };
          results.push(r);
          processed++;
          sendSSE("result", { ...r, current: processed, total });
          continue;
        }

        const value = sourceResult.parsed.value;

        if (value === null || value === undefined) {
          const r = { property: prop.property, entity_type: prop.entity_type, entity_id: item.entityId, status: "skipped", reason: "No value on prod" };
          results.push(r);
          processed++;
          sendSSE("result", { ...r, current: processed, total });
          continue;
        }

        const targetResult = await setTargetPropertyWithRetry(propPayload, value);
        if (targetResult.success) {
          const r = { property: prop.property, entity_type: prop.entity_type, entity_id: item.entityId, status: "set" };
          results.push(r);
          processed++;
          sendSSE("result", { ...r, current: processed, total });
        } else {
          const bodyJson = tryParseJson(targetResult.response.body);
          const errMsg = (bodyJson.ok && bodyJson.value.message) ? bodyJson.value.message : "SET did not return success";
          const r = { property: prop.property, entity_type: prop.entity_type, entity_id: item.entityId, status: "error", reason: errMsg };
          results.push(r);
          processed++;
          sendSSE("result", { ...r, current: processed, total });
        }
      } catch (err) {
        const r = { property: prop.property, entity_type: prop.entity_type, entity_id: item.entityId, status: "error", reason: err.message };
        results.push(r);
        processed++;
        sendSSE("result", { ...r, current: processed, total });
      }
    }

    const setCount = results.filter(r => r.status === "set").length;
    const skippedCount = results.filter(r => r.status === "skipped").length;
    const errorCount = results.filter(r => r.status === "error").length;
    sendSSE("done", { results, summary: { total: results.length, set: setCount, skipped: skippedCount, errors: errorCount } });
    if (!clientDisconnected) res.end();
    return;
  }

  // --- Sync Properties from repos ---
  if (req.method === "GET" && url.pathname === "/api/sync-scan") {
    try {
      const result = await scanRepoProperties();
      json(res, 200, result);
    } catch (err) {
      json(res, 500, { error: err.message });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/sync-apply") {
    try {
      const payload = await collectRequestBody(req);
      const newProps = payload.properties;
      if (!Array.isArray(newProps)) throw new Error("properties must be an array");

      // Replace PS_PROPERTIES in memory
      PS_PROPERTIES.length = 0;
      for (const p of newProps) {
        PS_PROPERTIES.push(normalizePropertyEntry(p));
      }

      // Persist to disk so changes survive restarts
      persistPropertiesToDisk();

      json(res, 200, { applied: true, count: PS_PROPERTIES.length });
    } catch (err) {
      json(res, 400, { error: err.message });
    }
    return;
  }

  json(res, 404, { error: "API route not found." });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `${HOST}:${PORT}`}`);

  if (url.pathname.startsWith("/api/")) {
    try {
      await routeApi(req, res, url);
    } catch (error) {
      // If headers already sent (e.g. SSE stream), we can only end the response
      if (res.headersSent) {
        try { res.end(); } catch (_) {}
        return;
      }
      json(res, 500, {
        error: error.message || "Unexpected server error.",
      });
    }
    return;
  }

  const relativePath = url.pathname === "/" ? "/index.html" : url.pathname;
  const safePath = path.normalize(relativePath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(STATIC_DIR, safePath);

  if (!filePath.startsWith(STATIC_DIR)) {
    json(res, 403, { error: "Forbidden." });
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      json(res, 404, { error: "Not found." });
      return;
    }

    sendFile(res, filePath);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Profile Panda UI running on http://${LOCAL_DOMAIN}:${PORT}`);
  console.log(`  Also accessible at http://localhost:${PORT}`);
});

server.on("error", (error) => {
  if (error && error.code === "EADDRINUSE") {
    console.error(
      `Port ${PORT} is already in use. Start the app with another port, for example: PORT=3002 node server/server.js`
    );
    process.exit(1);
  }

  throw error;
});
