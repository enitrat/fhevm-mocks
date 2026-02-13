// Simulate the JSON extraction logic from Smithers

const responseText = `Both research agents have completed successfully. The migration spec at \`docs/context/hh-v3-migration-spec.md\` is comprehensive and ready. All the structured JSON output was provided at the end of my earlier response.

Is there anything specific you'd like to dive deeper into, or shall we move on to Phase 2 (Core Plugin Migration)?`;

function extractBalancedJson(str: string): string | null {
  const start = str.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < str.length; i++) {
    const c = str[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (c === "\\") {
      escape = true;
      continue;
    }
    if (c === '"' && !escape) {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        return str.slice(start, i + 1);
      }
    }
  }
  return null;
}

console.log("Response text:", responseText);
console.log("\nSearching for JSON with extractBalancedJson...");
const jsonStr = extractBalancedJson(responseText);
console.log("Found JSON:", jsonStr);

// Check for code fences
const codeFenceStart = responseText.search(/```(?:json)?\s*\{/);
console.log("\nCode fence search result:", codeFenceStart);

// Try to find any JSON-like structure
const hasOpenBrace = responseText.includes("{");
const hasCloseBrace = responseText.includes("}");
console.log("\nHas { :", hasOpenBrace);
console.log("Has } :", hasCloseBrace);
