import basicImage from "./teacher-image-refraction-basic.svg?no-inline";
import enhancedImage from "./teacher-image-refraction-angles.svg?no-inline";

export type FigureVersion = "basic" | "enhanced";
export type ImageStage = "idle" | "accepted" | "generating" | "decoding" | "ready" | "applied" | "retained" | "failed";
type Failure = "physics" | "request" | "decode";
export type ImagePreset = "create" | "synthesizing" | "regenerate" | "upgrading" | "versions" | "anomaly" | "retry";

export const teachingFigures = {
  basic: {
    src: basicImage, version: "基础版",
    alt: "光从空气斜射入玻璃，折射光线向法线偏折。虚线法线与介质分界面垂直。",
    description: "比较入射光线和折射光线相对法线的方向。",
  },
  enhanced: {
    src: enhancedImage, version: "角度标注版",
    alt: "光从空气（折射率 1.00）斜射入玻璃（折射率 1.50）。入射角和反射角均为 45°，折射角约为 28.1°。",
    description: "对照法线读出入射角、反射角和折射角。",
  },
} as const;

type ImageState = {
  stage: ImageStage;
  progress: number;
  current: FigureVersion | null;
  candidate: FigureVersion | null;
  displayed: FigureVersion | null;
  target: FigureVersion;
  failure: Failure | null;
};

export type ImageWorkspaceProps = ImageState & {
  preset: string;
  versions: FigureVersion[];
  onGenerate: (version: FigureVersion) => void;
  onCancel: () => void;
  onChoose: (adopt: boolean) => void;
  onPreview: (version: FigureVersion) => void;
};

type Generation = ImageState & { attempt: number; adopted: FigureVersion[] };
type Action =
  | { type: "start"; target: FigureVersion }
  | { type: "generate" | "decode" | "ready" | "failed"; attempt: number }
  | { type: "progress"; attempt: number; value: number }
  | { type: "cancel" }
  | { type: "choose"; adopt: boolean }
  | { type: "preview"; version: FigureVersion };

export function imagePreset(value: string): ImagePreset {
  switch (value) {
    case "create": case "regenerate": case "upgrading": case "versions": case "anomaly": case "retry": return value;
    default: return "synthesizing";
  }
}

export function createGeneration(preset: ImagePreset): Generation {
  const hasBasic = preset === "regenerate" || preset === "upgrading" || preset === "versions" || preset === "retry";
  const current = hasBasic ? "basic" : null;
  const candidate = preset === "versions" ? "enhanced" : null;
  const failure = preset === "anomaly" ? "physics" : preset === "retry" ? "request" : null;
  const running = preset === "synthesizing" || preset === "upgrading";
  return {
    current, candidate, displayed: candidate ?? current, target: current ? "enhanced" : "basic", failure,
    stage: failure ? "failed" : running ? "generating" : candidate ? "ready" : "idle",
    progress: preset === "anomaly" ? 0.82 : candidate ? 1 : 0,
    adopted: current ? [current] : [], attempt: 0,
  };
}

export function visibleVersions(state: Generation): FigureVersion[] {
  const available = state.candidate ? [...state.adopted, state.candidate] : state.adopted;
  return (["basic", "enhanced"] as const).filter(version => available.includes(version));
}

export function changeGeneration(state: Generation, action: Action): Generation {
  if ("attempt" in action && action.attempt !== state.attempt) return state;
  switch (action.type) {
    case "start":
      if (state.stage === "accepted" || state.stage === "generating" || state.stage === "decoding") return state;
      return { ...state, stage: "accepted", target: action.target, attempt: state.attempt + 1,
        candidate: null, displayed: state.current, progress: 0, failure: null };
    case "generate":
      return state.stage === "accepted" ? { ...state, stage: "generating" } : state;
    case "progress":
      return state.stage === "generating" ? { ...state, progress: action.value } : state;
    case "decode":
      return state.stage === "generating" ? { ...state, stage: "decoding", progress: 0.99 } : state;
    case "ready":
      return state.stage === "decoding" ? { ...state, stage: "ready", candidate: state.target, displayed: state.target, progress: 1 } : state;
    case "failed":
      return state.stage === "decoding" ? { ...state, stage: "failed", failure: "decode", displayed: state.current } : state;
    case "cancel":
      return { ...state, stage: state.current ? "retained" : "idle", attempt: state.attempt + 1,
        failure: null, progress: 0, displayed: state.current, candidate: null };
    case "preview":
      return visibleVersions(state).includes(action.version) ? { ...state, displayed: action.version } : state;
    case "choose": {
      if (state.stage !== "ready" && state.stage !== "applied" && state.stage !== "retained" && state.stage !== "idle") return state;
      if (!action.adopt && !state.current) return state;
      const choice = action.adopt ? state.displayed : state.current;
      if (!choice || (action.adopt && state.candidate && choice !== state.candidate)) return state;
      const adopted = state.adopted.includes(choice) ? state.adopted : [...state.adopted, choice];
      return { ...state, stage: action.adopt ? "applied" : "retained", current: choice, displayed: choice,
        candidate: null, adopted, failure: null };
    }
  }
}
