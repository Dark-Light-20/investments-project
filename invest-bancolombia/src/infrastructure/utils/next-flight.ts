export const extractNextFlightPayload = (html: string): string => {
  let payload = "";
  const scriptPattern = /<script[^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptPattern.exec(html)) !== null) {
    const content = match[1];
    if (!content.includes("self.__next_f.push(")) continue;

    const argsStart = content.indexOf("(");
    const argsEnd = content.lastIndexOf(")");
    if (argsStart === -1 || argsEnd <= argsStart) continue;

    try {
      const args = JSON.parse(content.slice(argsStart + 1, argsEnd));
      if (Array.isArray(args) && typeof args[1] === "string") {
        payload += args[1];
      }
    } catch {
      // Ignore malformed chunks and keep scanning.
    }
  }

  return payload;
};

export const extractPropsContaining = (
  payload: string,
  marker: string
): unknown | null => {
  const markerIndex = payload.indexOf(marker);
  if (markerIndex === -1) return null;

  const propsIndex = payload.lastIndexOf('"props":', markerIndex);
  if (propsIndex === -1) return null;

  const start = payload.indexOf("{", propsIndex);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < payload.length; i++) {
    const char = payload[i];

    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }

    if (char === '"') {
      inString = true;
    } else if (char === "{") {
      depth++;
    } else if (char === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(payload.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }

  return null;
};
