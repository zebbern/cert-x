function inlineReferences(e) {
  let t = resolve(e, e, new Set());
  if (!containsReference(t, "$defs")) {
    delete t.$defs;
  }
  if (!containsReference(t, "definitions")) {
    delete t.definitions;
  }
  return t;
}
var compoundKeys = new Set(["$ref", "allOf", "anyOf", "else", "if", "not", "oneOf", "then"]);
var children = [
  {
    key: "$defs",
    kind: "map",
  },
  {
    key: "definitions",
    kind: "map",
  },
  {
    key: "dependencies",
    kind: "map",
    parentType: "object",
  },
  {
    key: "dependentSchemas",
    kind: "map",
    parentType: "object",
  },
  {
    key: "patternProperties",
    kind: "map",
    parentType: "object",
  },
  {
    key: "properties",
    kind: "map",
    parentType: "object",
  },
  {
    key: "additionalItems",
    kind: "single",
    parentType: "array",
  },
  {
    key: "additionalProperties",
    kind: "single",
    parentType: "object",
  },
  {
    key: "contains",
    kind: "single",
    parentType: "array",
  },
  {
    key: "contentSchema",
    kind: "single",
    parentType: "string",
  },
  {
    key: "else",
    kind: "single",
  },
  {
    key: "if",
    kind: "single",
  },
  {
    key: "not",
    kind: "single",
  },
  {
    key: "propertyNames",
    kind: "single",
    parentType: "object",
  },
  {
    key: "then",
    kind: "single",
  },
  {
    key: "unevaluatedItems",
    kind: "single",
    parentType: "array",
  },
  {
    key: "unevaluatedProperties",
    kind: "single",
    parentType: "object",
  },
  {
    key: "allOf",
    kind: "array",
  },
  {
    key: "anyOf",
    kind: "array",
  },
  {
    key: "oneOf",
    kind: "array",
  },
  {
    key: "prefixItems",
    kind: "array",
    parentType: "array",
  },
  {
    key: "items",
    kind: "schema-or-array",
    parentType: "array",
  },
];
var objectKeys = new Set([
  ...keysForType("object"),
  "dependentRequired",
  "maxProperties",
  "minProperties",
  "required",
]);
var arrayKeys = new Set([
  ...keysForType("array"),
  "maxContains",
  "maxItems",
  "minContains",
  "minItems",
  "uniqueItems",
]);
var stringKeys = new Set([
  ...keysForType("string"),
  "contentEncoding",
  "contentMediaType",
  "format",
  "maxLength",
  "minLength",
  "pattern",
]);
var numberKeys = new Set(["exclusiveMaximum", "exclusiveMinimum", "maximum", "minimum", "multipleOf"]);
function modelSchema(schema) {
  return normalize(inlineReferences(schema));
}
function normalize(schema) {
  let t = clone(schema);
  if (!isObject(t)) throw Error("JSON Schema root must normalize to an object.");
  normalizeChildren(t);
  return t;
}
function containsReference(e, t) {
  if (Array.isArray(e)) return e.some((e) => containsReference(e, t));
  if (typeof e == "object" && e) {
    let n = e;
    let r = n.$ref;
    if (typeof r == "string" && r.startsWith(`#/${t}/`)) return true;
    for (let [e, r] of Object.entries(n)) if (e !== t && containsReference(r, t)) return true;
    return false;
  }
  return false;
}
function resolve(value, schema, visiting) {
  if (Array.isArray(value)) return value.map((e) => resolve(e, schema, visiting));
  if (typeof value == "object" && value) {
    let r = value;
    if (typeof r.$ref == "string") {
      let e = r.$ref;
      if (isPointer(e)) {
        if (visiting.has(e)) return r;
        let i = lookup(schema, e);
        if (i.found) {
          visiting.add(e);
          let a = resolve(i.value, schema, visiting);
          visiting.delete(e);
          if (typeof a == `object` && a && !Array.isArray(a)) {
            let e = {
              ...a,
            };
            for (let [i, a] of Object.entries(r)) i !== `$ref` && (e[i] = resolve(a, schema, visiting));
            return e;
          }
          return a;
        }
      }
      return r;
    }
    let i = {};
    for (let [e, a] of Object.entries(r)) i[e] = resolve(a, schema, visiting);
    return i;
  }
  return value;
}
function isPointer(e) {
  return e === "#" || e.startsWith("#/");
}
function lookup(schema, pointer) {
  if (pointer === "#")
    return {
      found: true,
      value: schema,
    };
  let n = schema;
  for (let e of pointer.slice(2).split("/")) {
    let t = decodeSegment(e);
    if (isObject(n)) {
      if (!hasOwn(n, t))
        return {
          found: false,
        };
      n = n[t];
    } else if (Array.isArray(n)) {
      let e = isArrayIndex(t);
      if (e === null || e >= n.length)
        return {
          found: false,
        };
      n = n[e];
    } else
      return {
        found: false,
      };
  }
  return {
    found: true,
    value: n,
  };
}
function decodeSegment(e) {
  return e.replaceAll("~1", "/").replaceAll("~0", "~");
}
function isArrayIndex(e) {
  return /^(0|[1-9]\d*)$/.test(e) ? Number(e) : null;
}
function normalizeChildren(e) {
  if (isObject(e)) {
    visitChildren(e, normalizeNode);
  }
}
function visitChildren(schema, visit) {
  for (let { key: n, kind: r } of children) {
    let i = schema[n];
    if (r === "single") {
      if (isObject(i)) {
        visit(i);
      }
    } else if (r === "array") {
      if (Array.isArray(i)) for (let e of i) visit(e);
    } else if (r === "map") {
      if (isObject(i)) for (let e of Object.values(i)) visit(e);
    } else if (r === "schema-or-array") {
      if (isObject(i)) visit(i);
      else if (Array.isArray(i)) for (let e of i) visit(e);
    }
  }
}
function keysForType(kind) {
  return children.flatMap((t) => (!("parentType" in t) || t.parentType !== kind ? [] : [t.key]));
}
function normalizeNode(e) {
  if (isObject(e)) {
    if (!hasOwn(e, "type") && !hasAny(e, compoundKeys)) {
      let t = e.enum;
      if (Array.isArray(t) && t.length > 0) {
        e.type = enumType(t);
      } else {
        if (hasOwn(e, "const")) {
          e.type = enumType([e.const]);
        } else {
          e.type = inferType(e);
        }
      }
    }
    normalizeChildren(e);
  }
}
function inferType(schema) {
  return hasAny(schema, objectKeys)
    ? "object"
    : hasAny(schema, arrayKeys)
      ? "array"
      : hasAny(schema, stringKeys)
        ? "string"
        : hasAny(schema, numberKeys)
          ? "number"
          : "string";
}
function enumType(e) {
  let t = new Set();
  for (let n of e) {
    let e = valueType(n);
    if (e === undefined) throw Error("Cannot infer JSON Schema type from non-JSON enum or const value.");
    t.add(e);
  }
  let n = commonType(t);
  if (n.length === 1) {
    let e = n[0];
    if (e === undefined) throw Error("Cannot infer JSON Schema type from an empty enum.");
    return e;
  }
  throw Error("Mixed JSON Schema enum or const types are not supported by model tool schemas.");
}
function valueType(e) {
  if (e === null) return "null";
  if (Array.isArray(e)) return "array";
  switch (typeof e) {
    case "string":
      return "string";
    case "number":
      return Number.isInteger(e) ? "integer" : "number";
    case "boolean":
      return "boolean";
    case "object":
      return "object";
    case "bigint":
    case "function":
    case "symbol":
    case "undefined":
      return;
  }
}
function commonType(e) {
  let t = new Set(e);
  if (t.has("number")) {
    t.delete("integer");
  }
  return ["string", "number", "integer", "boolean", "object", "array", "null"].filter((e) => t.has(e));
}
function hasAny(schema, keys) {
  for (let n of keys) if (hasOwn(schema, n)) return true;
  return false;
}
function clone(e) {
  if (Array.isArray(e)) return e.map((e) => clone(e));
  if (isObject(e)) {
    let t = {};
    for (let [n, r] of Object.entries(e)) t[n] = clone(r);
    return t;
  }
  return e;
}
function isObject(e) {
  return typeof e == "object" && !!e && !Array.isArray(e);
}
function hasOwn(e, t) {
  return Object.prototype.hasOwnProperty.call(e, t);
}

export { modelSchema };
