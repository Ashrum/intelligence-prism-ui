import math from "./fixtures/foundations-math.json";

/** Only local, immutable output from compile-foundations-math.mjs. Never accepts HTML or user input. */
export function FoundationsMath({ name }: { name: keyof typeof math }) {
  return <span className="fd-math" data-temml={name} dangerouslySetInnerHTML={{ __html: math[name] }} />;
}
