type PublicApi = typeof import("@ole/ui") & typeof import("@ole/ui/ai");
type OptionProp = "variant" | "size" | "focusMode" | "tone" | "pattern" | "appearance" | "submitVariant" | "state" | "align" | "mode";
type OptionValues<Props> = {
  [Prop in Extract<keyof Props, OptionProp>]?: readonly Extract<Props[Prop], string>[];
};

export type GalleryControlOptions = {
  component: string;
  family?: string;
  values: readonly string[];
};

// Each row describes one combination shown in the sample. Group values only when the demo shows the same other props for each value.
export function controlOptions<Name extends keyof PublicApi>(
  component: Name,
  props: PublicApi[Name] extends (props: infer Props) => unknown ? OptionValues<Props> : never,
  family?: keyof PublicApi,
): GalleryControlOptions {
  const values = Object.values(props).flat().filter((value) => typeof value === "string");
  return { component, family, values: [...new Set(values)] };
}
