const scenesByVariant = {
  "p-card-1": "teaching",
  "p-card-2": "agent",
  "p-card-3": "agent",
  "p-card-4": "schedule",
  "p-card-5": "schedule",
  "p-card-6": "schedule",
  "p-card-7": "schedule",
  "p-card-8": "schedule",
  "p-card-9": "schedule",
  "p-card-10": "schedule",
  "p-card-11": "resources",
  "p-table-6": "records",
  "p-table-7": "records",
  "p-table-8": "records",
} as const;

export type CardVariant = keyof typeof scenesByVariant;
export type CardScene = (typeof scenesByVariant)[CardVariant];

export const cardSceneDefaults = {
  teaching: "p-card-1",
  resources: "p-card-11",
  schedule: "p-card-6",
  agent: "p-card-2",
  records: "p-table-7",
} as const satisfies Record<CardScene, CardVariant>;

export const cardSceneLabels = {
  teaching: "教学",
  resources: "教学资料",
  schedule: "学务排考",
  agent: "Agent",
  records: "作业清单",
} as const satisfies Record<CardScene, string>;

export function isCardScene(value: unknown): value is CardScene {
  return typeof value === "string" && Object.hasOwn(cardSceneDefaults, value);
}

export function readCardVariant(value: string | null): CardVariant | undefined {
  return value !== null && Object.hasOwn(scenesByVariant, value) ? value as CardVariant : undefined;
}

export function cardSceneForVariant(variant: CardVariant): CardScene {
  return scenesByVariant[variant];
}
